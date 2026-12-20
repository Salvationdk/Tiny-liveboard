import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

const root=new URL("../custom_components/tiny_liveboard/",import.meta.url);
const {version}=JSON.parse(await readFile(new URL("manifest.json",root)));
const panelTag="tiny-liveboard-panel-"+version.split(".").at(-1).padStart(3,"0");

test("the published HA bootstrap and manual dashboard card can coexist in either order",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  for(const order of ["cachedBeforePanel","manualBeforePanel","panelBeforeManual"]){
    const context=await browser.newContext();
    const page=await context.newPage();
    await page.route("https://board.test/**",async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
      if(!/^\/tiny_liveboard\/[\w-]+\.js$/.test(path))return route.abort();
      return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("frontend/"+path.split("/").at(-1),root))});
    });
    await page.goto("https://board.test/tiny-liveboard-studio");
    const result=await page.evaluate(async({order,panelTag,version})=>{
      // HA's scoped registry reports duplicate registration as a normal Error.
      const native=customElements.define.bind(customElements);
      const defs=[];
      customElements.define=(name,element)=>{
        if(customElements.get(name))throw new Error("Name already used with this registry: "+name);
        defs.push(name);return native(name,element);
      };
      const manual=()=>import("/tiny_liveboard/display.js?v="+version);
      const oldUrl=()=>import("/tiny_liveboard/display.js?v=0.1.78");
      const panel=()=>import("/tiny_liveboard/bootstrap.js?v="+version);
      if(order==="cachedBeforePanel"){
        native("tiny-liveboard-board-047",class extends HTMLElement {});
      }
      let aliasError=null;
      try{
        if(order==="manualBeforePanel"){await manual();await panel();await oldUrl();}
        else{await panel();await manual();await oldUrl();}
      }catch(error){aliasError=String(error);}
      const structure=document.createElement(panelTag);
      document.body.append(structure);
      return {ready:!!structure.board, fallback:structure.textContent.includes("kunne ikke indlæse frontend"), text:structure.textContent,
        boardTag:structure.board?.localName,card:!!customElements.get("tiny-liveboard-card"),aliasError,defs};
    },{order,panelTag,version});
    await context.close();
    assert.equal(result.fallback,false,JSON.stringify(result));
    assert.equal(result.ready,true,JSON.stringify(result));
    assert.equal(result.boardTag,panelTag.replace("-panel-","-board-"));
    assert.equal(result.card,true);
    assert.equal(result.aliasError,null);
    assert.equal(result.defs.filter(tag=>tag===panelTag).length,1);
  }
});
