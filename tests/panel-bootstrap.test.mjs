import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {execFile} from "node:child_process";
import {fileURLToPath} from "node:url";
import {promisify} from "node:util";

const root=new URL("../custom_components/tiny_liveboard/",import.meta.url);
const {version}=JSON.parse(await readFile(new URL("manifest.json",root)));
const panelTag="tiny-liveboard-panel-"+version.split(".").at(-1).padStart(3,"0");

const legacyRevision="a2fb98216ba52435ebdd4383ec1b25fdd2d84055";
const run=promisify(execFile);
const cwd=fileURLToPath(new URL("../",import.meta.url));
const git=async (...args)=>(await run("git",args,{cwd,maxBuffer:4*1024*1024})).stdout;

test("the published HA bootstrap and manual dashboard card can coexist in either order",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const orders=["cachedBeforePanel","manualBeforePanel","panelBeforeManual"].map(order=>({order}));
  const historical=[
    ["TLB_LEGACY_078",legacyRevision,"0.1.78","tiny-liveboard-board-047"],
    ["TLB_LEGACY_080","v0.1.80","0.1.80","tiny-liveboard-board-080"],
  ];
  for(const [flag,revision,oldVersion,oldBoard] of historical){
    if(process.env[flag]!=="1")continue;
    const manifest=await git("show",revision+":custom_components/tiny_liveboard/manifest.json");
    assert.equal(JSON.parse(manifest).version,oldVersion);
    for(const order of ["oldBeforePanel","panelBeforeOld"])orders.push({order,revision,oldVersion,oldBoard});
  }
  for(const {order,revision,oldVersion,oldBoard} of orders){
    const context=await browser.newContext();
    const page=await context.newPage();
    const oldFiles=new Set();
    await page.route("https://board.test/**",async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
      const old=/^\/cached-legacy\/([\w-]+\.js)$/.exec(path);
      if(revision&&old){
        const body=await git("show",revision+":custom_components/tiny_liveboard/frontend/"+old[1]);
        oldFiles.add(old[1]);
        return route.fulfill({contentType:"text/javascript",body});
      }
      if(!/^\/tiny_liveboard\/[\w-]+\.js$/.test(path))return route.abort();
      return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("frontend/"+path.split("/").at(-1),root))});
    });
    await page.goto("https://board.test/tiny-liveboard-studio");
    const result=await page.evaluate(async({order,panelTag,version,oldVersion})=>{
      // HA's scoped registry reports duplicate registration as a normal Error.
      const native=customElements.define.bind(customElements);
      const defs=[];
      customElements.define=(name,element)=>{
        if(customElements.get(name))throw new Error("Name already used with this registry: "+name);
        defs.push(name);return native(name,element);
      };
      const manual=()=>import("/tiny_liveboard/display.js?v="+version);
      const alias=()=>import("/tiny_liveboard/display.js?resource-alias=1");
      const old=()=>import("/cached-legacy/display.js?v="+oldVersion);
      const panel=()=>import("/tiny_liveboard/bootstrap.js?v="+version);
      if(order==="cachedBeforePanel"){
        native("tiny-liveboard-board-047",class extends HTMLElement {});
      }
      let aliasError=null;
      try{
        if(order==="oldBeforePanel")await old();
        if(order==="manualBeforePanel")await manual();
        await panel();
        await manual();
        await alias();
        if(order==="panelBeforeOld")await old();
      }catch(error){aliasError=String(error);}
      const structure=document.createElement(panelTag);
      document.body.append(structure);
      const card=document.createElement("tiny-liveboard-card");
      card.setConfig?.({height:500,profile:"morning"});
      document.body.append(card);
      return {ready:structure.contains(structure.board)&&typeof structure.board?.start==="function",
        fallback:structure.textContent.includes("kunne ikke indlæse frontend"),
        boardTag:structure.board?.localName,cardTag:card.board?.localName,
        cardReady:card.contains(card.board)&&typeof card.board?.start==="function",
        cardHeight:card.board?.style.height,cardProfile:card.board?.profileOverride,
        cardEntries:window.customCards?.filter(item=>item.type==="tiny-liveboard-card").length,aliasError,defs};
    },{order,panelTag,version,oldVersion});
    await context.close();
    assert.equal(result.fallback,false,JSON.stringify(result));
    assert.equal(result.ready,true,JSON.stringify(result));
    assert.equal(result.boardTag,panelTag.replace("-panel-","-board-"));
    assert.equal(result.cardTag,order==="oldBeforePanel"?oldBoard:result.boardTag);
    assert.equal(result.cardReady,true);
    assert.equal(result.cardHeight,"500px");
    assert.equal(result.cardProfile,"morning");
    assert.equal(result.cardEntries,1);
    if(order==="oldBeforePanel"||order==="panelBeforeOld"){
      assert.ok(oldFiles.has("display.js")&&oldFiles.size>3,"historical dependency graph was loaded");
    }
    assert.equal(result.aliasError,null);
    assert.equal(result.defs.filter(tag=>tag===panelTag).length,1);
  }
});

test("failed frontend import provides a scrubbed testlog only with debug enabled",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  for(const debug of [false,true]){
    const context=await browser.newContext();
    try{
      const page=await context.newPage();
      await page.route("https://board.test/**",async route=>{
        const path=new URL(route.request().url()).pathname;
        if(path==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
        if(path==="/tiny_liveboard/display.js")return route.fulfill({
          contentType:"text/javascript",body:'throw new Error("test-only private sentinel")'});
        if(!/^\/tiny_liveboard\/[\w-]+\.js$/.test(path))return route.abort();
        return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("frontend/"+path.split("/").at(-1),root))});
      });
      await page.goto("https://board.test/tiny-liveboard-studio"+(debug?"?debug=1":""));
      const message=await page.evaluate(async({panelTag,version})=>{
        await import("/tiny_liveboard/bootstrap.js?v="+version);
        const panel=document.createElement(panelTag);
        document.body.append(panel);
        return panel.textContent;
      },{panelTag,version});
      assert.ok(message.includes("Tiny LiveBoard "+version+" kunne ikke indlæse frontend (Error)."));
      assert.ok(!message.includes("private sentinel"));
      assert.equal(await page.getByText("Testlog",{exact:true}).count(),Number(debug));
      if(!debug)continue;
      await page.getByText("Testlog",{exact:true}).click();
      await page.getByRole("button",{name:"Vis log til kopiering"}).click();
      const raw=await page.getByRole("textbox",{name:"Testlog som tekst"}).inputValue();
      assert.ok(!raw.includes("private sentinel")&&!raw.includes("board.test"));
      const report=JSON.parse(raw);
      assert.equal(report.version,version);
      assert.equal(report.format,"tiny-liveboard-testlog-v1");
      assert.deepEqual(report.entries.map(({surface,event,result})=>({surface,event,result})),
        [{surface:"client",event:"frontend_import",result:"failed"}]);
    }finally{await context.close();}
  }
});
