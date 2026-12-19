import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {mediaPlayers,mediaPlayer,mediaAction} from "../custom_components/tiny_liveboard/frontend/media-center.js";

const id="media_player.stue";
const all=1|4|1024|2048|16384;
function fixture(state="playing",flags=all){
  const attributes={friendly_name:"Stue",media_title:"Titel",media_artist:"Kunstner",
    source:"Radio",source_list:["Radio","TV",null,"TV"," "],supported_features:flags,
    volume_level:0.35,entity_picture:"/api/media_player_proxy/stue?token=example"};
  const calls=[];
  const hass={states:{[id]:{entity_id:id,state,attributes}},connection:{connected:true},
    callService:async(...args)=>{calls.push(args);}};
  return {hass,calls,attributes};
}

test("only HA media players visible to the current session are listed",()=>{
  const {hass,calls}=fixture();
  hass.states["switch.a"]={state:"on"};
  hass.states["media_player.a"]={state:"idle",attributes:{friendly_name:"Bad"}};
  hass.states["media_player.wrong"]=hass.states[id];
  assert.deepEqual(mediaPlayers(hass).map(p=>p.name),["Bad","Stue"]);
  assert.deepEqual(mediaPlayers({}),[]);
  assert.deepEqual(calls,[]);
});

test("current title, artist, selected input and local HA art",()=>{
  const {hass,attributes}=fixture();
  const p=mediaPlayer(hass,id);
  assert.deepEqual([p.status,p.title,p.artist,p.source,p.volume],["Afspiller nu","Titel","Kunstner","Radio",35]);
  assert.deepEqual(p.sources,["Radio","TV"]);
  assert.equal(p.cover,attributes.entity_picture);
  for(const url of ["https://example.test/x","//example.test/x","/\\example.test/x","javascript:alert(1)",null]){
    attributes.entity_picture=url;
    assert.equal(mediaPlayer(hass,id).cover,"");
  }
  attributes.entity_picture_local="/local/poster.jpg";
  assert.equal(mediaPlayer(hass,id).cover,"/local/poster.jpg");
});

for(const state of ["off","unavailable","standby","unknown"])test(state+" clears stale details and controls",async()=>{
  const {hass,calls}=fixture(state);
  const p=mediaPlayer(hass,id);
  assert.ok(!p.available&&!p.title&&!p.artist&&!p.source&&!p.cover&&!p.play&&!p.pause&&!p.stepVolume&&!p.setVolume);
  assert.equal(p.volume,null);
  assert.deepEqual(p.sources,[]);
  await assert.rejects(mediaAction(hass,id,"media_play"));
  assert.deepEqual(calls,[]);
});

test("commands respect play vs pause and use the exact HA service payload",async()=>{
  const {hass,calls}=fixture();
  await mediaAction(hass,id,"media_pause");
  await assert.rejects(mediaAction(hass,id,"media_play"));
  hass.states[id].state="paused";
  await mediaAction(hass,id,"media_play");
  await assert.rejects(mediaAction(hass,id,"media_pause"));
  for(const value of [0,42,100])await mediaAction(hass,id,"volume_set",value);
  for(const action of ["volume_up","volume_down"])await mediaAction(hass,id,action);
  await mediaAction(hass,id,"select_source","TV");
  const call=(name,data={})=>["media_player",name,{entity_id:id,...data}];
  assert.deepEqual(calls,[call("media_pause"),call("media_play"),call("volume_set",{volume_level:0}),
    call("volume_set",{volume_level:0.42}),call("volume_set",{volume_level:1}),call("volume_up"),
    call("volume_down"),call("select_source",{source:"TV"})]);
});

test("missing and partial features do not imply other services",async()=>{
  const {hass,attributes,calls}=fixture("paused",1024);
  const p=mediaPlayer(hass,id);
  assert.ok(p.stepVolume&&!p.setVolume&&!p.play&&!p.pause&&!p.sources.length);
  for(const flags of [0,-1,"16384",undefined]){
    attributes.supported_features=flags;
    for(const action of ["media_play","volume_set","volume_up","select_source","turn_on"])
      await assert.rejects(mediaAction(hass,id,action,action==="select_source"?"TV":75));
  }
  assert.deepEqual(calls,[]);
});

test("rejects stale access, stale source, unsupported actions and invalid levels before send",async()=>{
  const {hass,attributes,calls}=fixture();
  for(const value of [-1,101,null,NaN,0.3,"50"])await assert.rejects(mediaAction(hass,id,"volume_set",value));
  attributes.source_list=["Radio"];
  await assert.rejects(mediaAction(hass,id,"select_source","TV"));
  await assert.rejects(mediaAction(hass,id,"play_media","url"));
  hass.connection.connected=false;
  await assert.rejects(mediaAction(hass,id,"media_pause"));
  hass.connection.connected=true;
  delete hass.states[id];
  await assert.rejects(mediaAction(hass,id,"media_pause"));
  assert.deepEqual(calls,[]);
});

test("HA denial propagates once without a local state change",async()=>{
  const {hass}=fixture();
  let attempts=0;
  hass.callService=async()=>{attempts++;throw Error("unauthorized");};
  await assert.rejects(mediaAction(hass,id,"media_pause"),/unauthorized/);
  assert.equal(attempts,1);
  assert.equal(mediaPlayer(hass,id).status,"Afspiller nu");
});

test("isolated view opens silently, blocks duplicates and clears a removed player",{
  skip:!process.env.TLB_CHROMIUM && "Set TLB_CHROMIUM to exercise the media view"
},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(4000);
  const js=await readFile(new URL("../custom_components/tiny_liveboard/frontend/media-center.js",import.meta.url));
  await page.route("**/*",route=>route.fulfill(route.request().url().endsWith(".js")?
    {contentType:"text/javascript",body:js}:{contentType:"text/html",body:"<!doctype html><body></body>"}));
  await page.goto("https://media.test/");
  await page.evaluate(async()=>{
    const {mediaCenter}=await import("/media-center.js");
    window.calls=[];
    window.hass={states:{},callService:async(...args)=>{
      calls.push(args);
      await new Promise(resolve=>{window.done=resolve;});
    }};
    window.view=mediaCenter(()=>hass);
    document.body.append(view.dialog);
    view.dialog.showModal();
  });
  assert.match(await page.locator("dialog").innerText(),/Ingen tilgængelige/);
  await page.evaluate(states=>{hass.states=states;view.refresh();},fixture().hass.states);
  await page.getByLabel("Afspiller",{exact:true}).selectOption(id);
  assert.equal(await page.evaluate(()=>calls.length),0);
  await page.getByText("Pause",{exact:true}).tap();
  await page.getByText("Pause",{exact:true}).dispatchEvent("click");
  assert.equal(await page.evaluate(()=>calls.length),1);
  await page.evaluate(()=>{hass.states={};view.refresh();window.done();});
  assert.doesNotMatch(await page.locator("dialog").innerText(),/Titel|Kunstner|Sendt/);
  assert.equal(await page.locator("img").count(),0);
  assert.equal(await page.getByRole("button").count(),1);
});
