import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

const frontend=new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);
globalThis.location=new URL("https://studio.test/");
const {buildCard}=await import(new URL("widgets.js",frontend));
let factory;
globalThis.window={loadCardHelpers:async()=>{

  return {createCardElement:config=>factory(config)};
}};
globalThis.customElements={get:name=>name==="sample-card"?class {}:undefined};

test("a failed HA loader can retry, and native cards use a copy and the supplied user",async()=>{
  const config={type:"entities",entities:[{entity:"sensor.room"}]};
  const hass={user:{id:"viewer"},states:{}};
  factory=copy=>{
    copy.entities[0].entity="changed";
    return {localName:"hui-entities-card"};
  };
  const loader=window.loadCardHelpers;
  window.loadCardHelpers=async()=>{throw Error("loader not ready");};
  await assert.rejects(buildCard(hass,config),/loader not ready/);
  window.loadCardHelpers=loader;
  const card=await buildCard(hass,config);
  assert.equal(card.hass,hass);
  assert.equal(config.entities[0].entity,"sensor.room");
});

test("registered custom cards do not require a Lovelace resource listing",async()=>{
  const calls=[];
  const hass={callWS:async msg=>{calls.push(msg);throw {code:"unauthorized"};}};
  factory=()=>({localName:"sample-card"});
  const card=await buildCard(hass,{type:"custom:sample-card"});
  assert.equal(card.hass,hass);
  assert.deepEqual(calls,[]);
});

test("HA error cards, invalid types and recursive configurations are rejected",async()=>{
  let created=0;
  factory=()=>{created++;return {localName:"hui-error-card"};};
  await assert.rejects(buildCard({}, {type:"unknown"}),/unavailable/);
  for(const config of [{},{type:42},{type:"  "},{type:"custom:tiny-liveboard-card"},
    {type:"custom:tiny-liveboard-panel"},{type:"custom:tiny-liveboard-board-047"},
    {type:"conditional",card:{type:"custom:tiny-liveboard-card"}}]){
    await assert.rejects(buildCard({},config));
  }
  assert.equal(created,1);
});

test("malformed and non-HTTP resource entries are ignored",async()=>{
  let requested=0;
  const hass={callWS:async({type})=>{
    assert.equal(type,"lovelace/resources");
    requested++;
    return [null,{type:"module",url:42},{type:"js",url:"javascript:void(0)"}];
  }};
  factory=()=>({localName:"test-card"});
  await buildCard(hass,{type:"custom:test-card"});
  assert.equal(requested,1);
});

test("stalled resource reads are bounded, shared per connection and retried",async t=>{
  t.mock.timers.enable({apis:["setTimeout"]});
  let calls=0;
  const hass={connection:{},callWS:()=>++calls===1?new Promise(()=>{}):Promise.resolve([])};
  const config={type:"custom:test-card"};
  factory=()=>({localName:"test-card"});
  const pending=Promise.all([buildCard(hass,config),buildCard({...hass},config)]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);
  await buildCard({...hass,connection:{}},config);
  assert.equal(calls,2);
  t.mock.timers.tick(6000);
  await pending;
  await buildCard(hass,config);
  assert.equal(calls,3);
});

const executablePath=process.env.TLB_CHROMIUM;
async function studio(t,width){
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const mobile=width<600;
  const page=await browser.newPage({viewport:{width,height:mobile?844:600},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="https://studio.test")return route.abort();
    if(url.pathname==="/tiny-liveboard-studio")return route.fulfill({contentType:"text/html",
      body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>'});
    if(/^\/[\w-]+\.js$/.test(url.pathname))return route.fulfill({
      contentType:"text/javascript",body:await readFile(new URL(url.pathname.slice(1),frontend))});
    return route.abort();
  });
  await page.goto("https://studio.test/tiny-liveboard-studio");
  await page.evaluate(async()=>{
    // Exercise the JSON fallback with the same modules used by Studio.
    window.structuredClone=undefined;
    await import("/display.js");
    const views=[{title:"Hjem",cards:[
      {type:"tile",entity:"sensor.room",name:"Rum"},
      {type:"broken"},
      {type:"custom:sample-card",entity:"sensor.private",name:"Eksempel"}
    ],sections:[{cards:[{type:"entities",entities:["sensor.room"],title:"Målinger"}]}]}];
    window.source=views;
    window.calls=[];
    class Sample extends HTMLElement {
      setConfig(config){this.config=config;}
      set hass(hass){
        this.textContent=hass.states[this.config.entity]?.state || "Ingen adgang";
        this.dataset.user=hass.user.id;
      }
    }
    customElements.define("sample-card",Sample);
    window.loadCardHelpers=async()=>({createCardElement(config){
      if(config.type==="vertical-stack"){
        const stack=document.createElement("hui-vertical-stack-card");
        const children=config.cards.map(child=>this.createCardElement(child));
        stack.append(...children);
        Object.defineProperty(stack,"hass",{set(value){for(const child of children)child.hass=value;}});
        return stack;
      }
      if(config.type==="broken"&&!window.recovered)throw Error("private setup error");
      if(config.type.startsWith("custom:") && customElements.get(config.type.slice(7))){
        const card=document.createElement(config.type.slice(7));
        card.setConfig(config);
        return card;
      }
      if(!["tile","entities","broken"].includes(config.type))return document.createElement("hui-error-card");
      const card=document.createElement("hui-"+config.type+"-card");
      Object.defineProperty(card,"hass",{set(hass){
        if(config.type==="tile"&&hass.failTile)throw Error("private update error");
        const id=config.entity||config.entities?.[0];
        card.textContent=id?hass.states[id]?.state||"Ingen adgang":"OK";
      }});
      return card;
    }});
    window.panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    window.session={user:{id:"editor",is_admin:true},config:{time_zone:"Europe/Copenhagen"},
      states:{"sensor.room":{state:"21"},"sensor.private":{state:"redaktør"}},
      callWS:async msg=>{
        calls.push(msg);
        switch(msg.type){
          case "tiny_liveboard/get":return {profiles:{}};
          case "tiny_liveboard/local_layout":return null;
          case "lovelace/config":
            if(msg.url_path==="locked")throw {code:"unauthorized",message:"private data"};
            return {views};
          case "lovelace/dashboards/list":return [{url_path:"locked",title:"Begrænset"}];
          default:return [];
        }
      }};
    panel.hass=session;
  });
  if(mobile){
    await page.getByRole("button",{name:"Redigér layout",exact:true}).click();
    await page.getByRole("button",{name:"Forhåndsvisning",exact:true}).click();
  }
  await page.getByText("Vælg og træk Home Assistant-kort",{exact:true}).click();
  const picker=page.locator(".studio-canvas .studio-card-picker");
  await picker.getByRole("button",{name:"Tilføj Rum",exact:true}).waitFor();
  return {page,picker,preview:page.locator(".studio-preview-window"),errors};
}

const options={skip:!executablePath && "Set TLB_CHROMIUM to exercise Studio"};
for(const width of [320,390,1024])test("Studio picker, copy and isolated Lovelace updates at "+width+"px",options,async t=>{
  const {page,picker,preview,errors}=await studio(t,width);
  const copy=picker.getByRole("button",{name:"Tilføj visning som kortstak"});
  const sizes=await picker.locator("button:visible,select:visible,input:visible").evaluateAll(controls=>
    controls.map(el=>{const {x,width,height}=el.getBoundingClientRect();return [x,width,height];}));
  assert.ok(sizes.length>=9);
  for(const [x,w,h] of sizes)assert.ok(x>=0&&x+w<=width+1&&h>=44&&w>=44,JSON.stringify([x,w,h]));
  if(width<600)await copy.tap();
  else {await copy.focus();await page.keyboard.press("Enter");}
  const tile=preview.locator("hui-tile-card"), custom=preview.locator("sample-card");
  const entities=preview.locator("hui-entities-card");
  await custom.waitFor({state:"attached"});
  assert.equal(await tile.textContent(),"21");
  assert.equal(await entities.textContent(),"21");
  assert.equal(await custom.textContent(),"redaktør");
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.type==="lovelace/resources").length),0);
  await page.getByRole("button",{name:"Afprøv kort",exact:true}).click();
  const stack=preview.locator(".ha-widget[data-kind=lovelace] .widget-content");
  assert.doesNotMatch(await stack.textContent(),/private setup error/);
  assert.equal(await stack.getByRole("button",{name:"Prøv igen"}).count(),1);
  await page.evaluate(()=>{window.recovered=true;source[0].cards[0].entity="sensor.changed";});
  const retry=stack.getByRole("button",{name:"Prøv igen"});
  if(width<600)await retry.tap();
  else await retry.click();
  await preview.locator("hui-broken-card").waitFor({state:"attached"});
  await page.evaluate(()=>{panel.hass={...session,states:{"sensor.room":{state:"22"}}};});
  assert.equal(await tile.textContent(),"22");
  assert.equal(await custom.textContent(),"Ingen adgang");
  await page.evaluate(()=>{panel.hass={...session,failTile:true,states:{"sensor.room":{state:"23"}}};});
  assert.equal(await tile.count(),0);
  assert.equal(await entities.textContent(),"23");
  assert.equal(await custom.textContent(),"Ingen adgang");
  assert.doesNotMatch(await stack.textContent(),/private update error|redaktør/);
  assert.equal(await stack.getByRole("button",{name:"Prøv igen"}).count(),1);
  await page.evaluate(()=>{panel.hass={...session,states:{"sensor.room":{state:"25"}}};});
  await retry.press("Enter");
  await tile.waitFor({state:"attached"});
  assert.equal(await tile.textContent(),"25");
  const index=await preview.locator(".ha-widget[data-kind=lovelace]").getAttribute("data-widget-index");
  const layer=page.locator('.layout-element[data-element="w'+index+'"]');
  assert.ok(await layer.isHidden());
  await page.getByRole("button",{name:"Redigér placering",exact:true}).click();
  await page.locator('.layout-element[data-element="w0"]').click();
  assert.equal(await layer.getAttribute("data-selected"),"false");
  await layer.scrollIntoViewIfNeeded();
  const before=await layer.boundingBox();
  await page.mouse.move(before.x+8,before.y+8);
  await page.mouse.down();
  await page.mouse.move(before.x+40,before.y+16,{steps:5});
  await page.mouse.up();
  assert.equal(await layer.getAttribute("data-selected"),"true");
  assert.ok((await layer.boundingBox()).x>before.x+5);
  assert.equal(await preview.locator(".board").getAttribute("aria-hidden"),"true");
  assert.equal(await preview.locator("sample-card").count(),1);
  assert.deepEqual(errors,[]);
});

test("revoked admin access closes the interactive preview and blocks reopening",options,async t=>{
  const {page,picker,preview,errors}=await studio(t,390);
  await picker.getByRole("button",{name:"Tilføj Rum",exact:true}).tap();
  await preview.locator("hui-tile-card").waitFor({state:"attached"});
  await page.getByRole("button",{name:"Afprøv kort",exact:true}).tap();
  await page.evaluate(()=>{
    panel.hass={...session,user:{id:"editor",is_admin:false},states:{}};
    panel.board.openStudio();
  });
  assert.equal(await page.locator(".editor").count(),0);
  assert.equal(await preview.count(),0);
  assert.ok(await page.locator("#edit").isHidden());
  assert.deepEqual(errors,[]);
});

test("denied dashboard clears copies and a malformed section does not hide valid cards",options,async t=>{
  const {page,picker,errors}=await studio(t,390);
  await page.evaluate(()=>source[0].sections.unshift(null,{cards:{}}, {cards:[false,null,{type:" "}]}));
  await picker.getByText("Genindlæs kort",{exact:true}).click();
  await picker.getByText("4 kort",{exact:true}).waitFor();
  const dashboard=picker.getByLabel("Home Assistant-betjeningspanel");
  await dashboard.selectOption("locked");
  await picker.getByRole("status").filter({hasText:"adgang"}).waitFor();
  assert.equal(await picker.locator(".studio-card-option").count(),0);
  assert.ok(await picker.getByText("Tilføj visning som kortstak").isHidden());
  assert.doesNotMatch(await picker.textContent(),/private data|Målinger|Hjem/);
  assert.deepEqual(errors,[]);
});

test("viewer panel accepts touch retry without inheriting the editor's entities",options,async t=>{
  const {page,errors}=await studio(t,390);
  await page.evaluate(()=>{
    panel.remove();
    history.replaceState(null,"","/tiny-liveboard");
    const card={type:"vertical-stack",cards:[
      {type:"broken"},{type:"custom:sample-card",entity:"sensor.private"},
      {type:"tile",entity:"sensor.room"},{type:"custom:tiny-liveboard-card"}
    ]};
    const widgets=[card,{type:"broken"},{type:"entities",entities:["sensor.room"]}]
      .map((card,i)=>({kind:"lovelace",card,x:2,y:2+31*i,w:96,h:30,z:20+i}));
    window.panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    panel.hass={...session,user:{id:"viewer",is_admin:false},states:{"sensor.room":{state:"19"}},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type==="tiny_liveboard/get")return {profiles:{},widgets};
        return [];
      }};
  });
  const stack=page.getByRole("group",{name:"Kortstak"});
  const sample=stack.locator("sample-card");
  assert.equal(await sample.textContent(),"Ingen adgang");
  assert.equal(await sample.getAttribute("data-user"),"viewer");
  assert.equal(await stack.locator("hui-tile-card").textContent(),"19");
  assert.equal(await page.locator("hui-entities-card").textContent(),"19");
  assert.equal(await page.locator("tiny-liveboard-panel").count(),1);
  const retry=stack.getByRole("button",{name:"Prøv igen"});
  assert.equal(await retry.count(),2);
  assert.equal(await page.getByRole("button",{name:"Prøv igen"}).count(),3);
  await page.evaluate(()=>{window.recovered=true;});
  await retry.first().tap();
  assert.equal(await stack.locator("hui-broken-card").textContent(),"OK");
  assert.equal(await retry.count(),1);
  assert.equal(await page.locator("hui-entities-card").textContent(),"19");
  assert.deepEqual(errors,[]);
});

test("HA-listed module registers once and a slow child receives the latest session",options,async t=>{
  const {page,errors}=await studio(t,390);
  let downloads=0;
  await page.route("https://studio.test/local/example.js",route=>{
    downloads++;
    return route.fulfill({contentType:"text/javascript",body:
      'customElements.define("module-sample",class extends HTMLElement {setConfig(c){this.id=c.name;} set hass(h){this.textContent+=h.user.id;}});'});
  });
  await page.evaluate(async()=>{
    const {buildCard}=await import("/widgets.js");
    const hass={...session,callWS:async msg=>{
      if(msg.type!=="lovelace/resources")throw Error("unexpected command");
      return new Promise(resolve=>{window.finish=()=>resolve([null,{type:"module",url:"/local/example.js"}]);});
    }};
    const stack=await buildCard(hass,{type:"vertical-stack",cards:[
      {type:"custom:module-sample",name:"first"},{type:"tile",entity:"sensor.room"},
      {type:"custom:module-sample",name:"second"}
    ]});
    stack.id="async-stack";
    document.body.append(stack);
    stack.hass={...hass,user:{id:"viewer"},states:{"sensor.room":{state:"24"}}};
  });
  const stack=page.locator("#async-stack");
  assert.equal(await stack.locator("hui-tile-card").textContent(),"24");
  await page.evaluate(()=>window.finish());
  await stack.locator("module-sample").nth(1).waitFor({state:"attached"});
  assert.deepEqual(await stack.locator("module-sample").allTextContents(),["viewer","viewer"]);
  assert.equal(downloads,1);
  assert.deepEqual(errors,[]);
});
