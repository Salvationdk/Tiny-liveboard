import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

const frontend=new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);
const executablePath=process.env.TLB_CHROMIUM;
const options={skip:!executablePath && "Set TLB_CHROMIUM to exercise the media center in Tiny LiveBoard"};

async function panel(t,width,studio=false){
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const mobile=width<600,height=mobile?844:600;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(6000);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="https://media.test")return route.abort();
    if(url.pathname==="/album.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="30" fill="#1481ae"/></svg>'});
    if(url.pathname.startsWith("/tiny-liveboard"))return route.fulfill({contentType:"text/html",
      body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>'});
    if(/^\/[\w-]+\.js$/.test(url.pathname))return route.fulfill({
      contentType:"text/javascript",body:await readFile(new URL(url.pathname.slice(1),frontend))});
    return route.fulfill({status:404,body:""});
  });
  await page.goto("https://media.test/tiny-liveboard"+(studio?"-studio":""));
  await page.evaluate(async admin=>{
    await import("/display.js");
    window.commands=[];
    window.draftCards=[];
    window.layoutWrites=[];
    window.loadCardHelpers=async()=>({createCardElement(config){
      const element=document.createElement("div");
      if(config.type==="media-control"){
        element.className="test-media-card";
        element.textContent=config.entity;
        draftCards.push(config.entity);
      }
      return element;
    }});
    const viewport={width:1024,height:600};
    const connection=new EventTarget();
    connection.subscribeMessage=async (listener,msg)=>{
      if(msg.type==="tiny_liveboard/remote_begin")
        listener({type:"begin",viewport,profile:"A",layout:{},keys:[],token:"token"});
      return ()=>{};
    };
    window.remote=[];
    window.panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    window.session={connection:admin?connection:undefined,user:{id:"local",is_admin:admin},states:{
      "media_player.tv":{state:"playing",attributes:{friendly_name:"TV",supported_features:1|4|2048|16384,
        entity_picture:"/missing.jpg",volume_level:.4,media_title:"Nyheder",source:"TV",source_list:["TV","HDMI"]}},
      "media_player.radio":{state:"idle",attributes:{friendly_name:"Z Radio",supported_features:0}},
      "media_player.away":{state:"unavailable",attributes:{friendly_name:"Z Sofa",supported_features:16384}},
      "sensor.outside":{state:"9",attributes:{}}
    },config:{time_zone:"Europe/Copenhagen"},
    callService:async(...args)=>{commands.push(args);if(window.deny)throw {code:"unauthorized",message:"internal details"};},
    callWS:async msg=>{
      if(/\/(?:save|local_save|remote_save)$/.test(msg.type))layoutWrites.push(msg.type);
      if(msg.type==="tiny_liveboard/get")return {profiles:{},news:"Test"};
      if(msg.type==="tiny_liveboard/local_layout")return null;
      if(msg.type==="tiny_liveboard/client_list")return [{device:"panel",name:"Køkken",profile:"A",
        online:true,primary:true,metrics:{viewport,screen:viewport}}];
      if(msg.type.startsWith("tiny_liveboard/remote_"))remote.push(msg.type);
      if(msg.type==="tiny_liveboard/news")return {items:[]};
      return [];
    }};
    panel.hass=session;
  },studio);
  if(studio&&width<=660)await page.getByRole("button",{name:"Redigér layout",exact:true}).click();
  const open=page.getByRole("button",{name:"Mediecenter",exact:true});
  const dialog=page.getByRole("dialog",{name:"Mediecenter"});
  await open.waitFor();
  await page.evaluate(()=>{window.original=panel.board.shadowRoot.querySelector(".board");});
  return {page,open,dialog,height,errors};
}

for(const width of [320,390,1024])test("panel media navigation and actions at "+width+"px",options,async t=>{
  const {page,open,dialog,height,errors}=await panel(t,width);
  const mobile=width<600;
  if(mobile)await open.tap();else await open.press("Enter");
  await dialog.waitFor();
  const box=await dialog.boundingBox();
  assert.ok(Math.abs(box.width-width)<2&&Math.abs(box.height-height)<2,JSON.stringify(box));
  assert.equal(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
  await dialog.getByText("Intet cover").waitFor();
  assert.equal(await dialog.locator("h3").textContent(),"Nyheder");
  const player=dialog.getByLabel("Afspiller",{exact:true});
  assert.equal(await player.locator("option").count(),4);
  assert.deepEqual(await page.evaluate(()=>commands),[]);
  const pause=dialog.getByRole("button",{name:"Pause"});
  if(mobile)await pause.tap();else await pause.press("Enter");
  assert.deepEqual(await page.evaluate(()=>commands),[["media_player","media_pause",{entity_id:"media_player.tv"}]]);
  // HA acceptance alone must not invent a state change.
  assert.equal(await dialog.locator(".mc-status").textContent(),"Afspiller nu");
  await page.evaluate(()=>{
    session.states["media_player.tv"].state="paused";
    session.states["media_player.tv"].attributes.entity_picture="/album.svg";
    panel.hass={...session};
    window.deny=true;
  });
  await dialog.locator("img").evaluate(img=>img.decode());
  await dialog.getByRole("button",{name:"Afspil",exact:true}).press("Enter");
  await dialog.getByRole("status").filter({hasText:"kunne ikke"}).waitFor();
  assert.doesNotMatch(await dialog.innerText(),/internal details/);
  assert.equal(await dialog.locator(".mc-status").textContent(),"På pause");
  await page.evaluate(()=>{window.deny=false;});
  await dialog.getByLabel("Lydstyrke",{exact:true}).press("ArrowRight");
  await dialog.getByLabel("Kilde",{exact:true}).selectOption("HDMI");
  await dialog.getByRole("button",{name:"Vælg kilde"}).click();
  assert.deepEqual(await page.evaluate(()=>commands.slice(1)),[
    ["media_player","media_play",{entity_id:"media_player.tv"}],
    ["media_player","volume_set",{entity_id:"media_player.tv",volume_level:.41}],
    ["media_player","select_source",{entity_id:"media_player.tv",source:"HDMI"}]
  ]);
  await player.selectOption("media_player.radio");
  assert.equal(await dialog.getByRole("button").count(),1);
  assert.equal(await dialog.getByRole("slider").count(),0);
  await player.selectOption("media_player.away");
  assert.match(await dialog.innerText(),/Offline/);
  assert.equal(await dialog.getByRole("button").count(),1);
  await page.evaluate(()=>{panel.hass={...session,states:{}};});
  assert.match(await dialog.innerText(),/Ingen tilgængelige/);
  const back=dialog.getByRole("button",{name:/Tilbage/});
  if(mobile)await back.tap();else await back.press("Enter");
  await dialog.waitFor({state:"detached"});
  await page.waitForFunction(()=>!panel.board.mediaView);
  assert.ok(await open.evaluate(el=>el.matches(":focus")));
  assert.ok(await page.evaluate(()=>original===panel.board.shadowRoot.querySelector(".board")));
  assert.equal(await page.evaluate(()=>commands.length),4);
  assert.deepEqual(errors,[]);
});

test("Studio retains its draft across media center and Escape",options,async t=>{
  const {page,open,dialog,errors}=await panel(t,390,true);
  const draft=page.getByPlaceholder("Tekst når der ingen nyheder er");
  await draft.evaluate(el=>{el.value="Min kladde";el.dispatchEvent(new Event("input",{bubbles:true}));});
  await page.evaluate(()=>{window.editor=panel.board.shadowRoot.querySelector(".editor");});
  await open.tap();
  await dialog.waitFor();
  await page.keyboard.press("Escape");
  await dialog.waitFor({state:"detached"});
  assert.equal(await draft.inputValue(),"Min kladde");
  assert.ok(await page.evaluate(()=>editor===panel.board.shadowRoot.querySelector(".editor")));
  await open.tap();
  await dialog.waitFor();
  await page.evaluate(()=>{panel.hass={...session,user:{id:"local",is_admin:false}};});
  await dialog.waitFor({state:"detached"});
  assert.equal(await page.locator(".editor").count(),0);
  assert.deepEqual(await page.evaluate(()=>commands),[]);
  assert.deepEqual(errors,[]);
});

test("returning to Live Remote neither saves nor cancels and leaves the same editor active",options,async t=>{
  const {page,open,dialog,errors}=await panel(t,1024,true);
  await page.getByRole("button",{name:"Start live-redigering"}).click();
  const cancel=page.getByRole("button",{name:"Annullér live"});
  await cancel.waitFor();
  await open.press("Enter");
  await dialog.waitFor();
  assert.ok(await dialog.getByRole("button",{name:"Tilføj afspiller som kort i udkast"}).isDisabled());
  await dialog.getByRole("button",{name:/Tilbage/}).press("Enter");
  await dialog.waitFor({state:"detached"});
  assert.ok(await cancel.isVisible());
  assert.deepEqual(await page.evaluate(()=>remote.filter(t=>/cancel|save/.test(t))),[]);
  await cancel.click();
  assert.ok(await page.evaluate(()=>remote.includes("tiny_liveboard/remote_cancel")));
  assert.deepEqual(await page.evaluate(()=>commands),[]);
  assert.deepEqual(errors,[]);
});

test("Studio inserts a selected player as an undoable draft card without saving or playback",options,async t=>{
  const {page,open,dialog,errors}=await panel(t,390,true);
  await open.tap();
  await dialog.waitFor();
  const choice=dialog.getByLabel("Afspiller",{exact:true});
  const add=dialog.getByRole("button",{name:"Tilføj afspiller som kort i udkast"});
  await choice.selectOption("media_player.away");
  assert.ok(await add.isDisabled());
  await choice.selectOption("media_player.radio");
  assert.ok(await add.isEnabled());
  await add.tap();
  await dialog.waitFor({state:"detached"});
  const card=page.locator(".studio-preview-window .test-media-card");
  await card.waitFor({state:"attached"});
  assert.equal(await card.textContent(),"media_player.radio");
  assert.ok(await page.evaluate(()=>draftCards.every(entity=>entity==="media_player.radio")));
  await page.getByRole("button",{name:"Fortryd",exact:true}).click();
  await card.waitFor({state:"detached"});
  assert.deepEqual(await page.evaluate(()=>[commands,layoutWrites]),[[],[]]);
  assert.deepEqual(errors,[]);
});
