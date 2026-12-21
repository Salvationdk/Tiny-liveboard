import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {controlCenterStudio} from "../custom_components/tiny_liveboard/frontend/control-center-studio.js";

const frontend = new URL("../custom_components/tiny_liveboard/frontend/",import.meta.url);
const browserTest = {skip:!process.env.TLB_CHROMIUM && "Set TLB_CHROMIUM to run Studio in Chromium"};

for (const mobile of [false,true]) test("Studio panel with " + (mobile ? "touch" : "keyboard"),browserTest,async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT || "playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const width=mobile ? 390 : 1280;
  const page=await browser.newPage({viewport:{width,height:844},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(5000);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url());
    if (url.pathname==="/tiny-liveboard-studio") return route.fulfill({contentType:"text/html",
      body:'<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0"></body>'});
    if (/^\/[\w-]+\.js$/.test(url.pathname)) return route.fulfill({
      contentType:"text/javascript",body:await readFile(new URL(url.pathname.slice(1),frontend))});
    return route.abort();
  });
  await page.goto("https://studio.test/tiny-liveboard-studio");
  await page.evaluate(async()=>{
    await import("/display.js");
    const viewport={width:1024,height:600};
    const row={device:"panel",name:"Køkken",profile:"A",online:true,locked:false,primary:true,
      metrics:{viewport,screen:viewport},allowedBoardIds:["b".repeat(32)]};
    const rows=[row,{...row,device:"off",name:"Stue",online:false,primary:false},
      {...row,device:"live",name:"Kontor",locked:true,primary:false}];
    window.calls=[];
    let groups={revision:0,groups:[]};
    const extra={...row, device:"d".repeat(32), name:"Testskærm",online:false,primary:false};
    const ready={...row,device:"f".repeat(32),name:"Klar skærm",profile:"",primary:false};
    const broken={...ready,device:"c".repeat(32),name:"Langsom skærm"};
    window.switchFixture=()=>{
      groups={revision:3,groups:[{id:"e".repeat(32),name:"Aftenhold",members:[ready.device,broken.device,extra.device]}]};
      window.groupDispatchTest=true;
    };
    const connection=new EventTarget();
    connection.subscribeMessage=async (listener,msg)=>{
      if(msg.type==="tiny_liveboard/remote_begin"){
        listener({type:"begin",viewport,profile:"A",layout:{},keys:[],token:"token"});
      }
      return ()=>{};
    };
    const panel=document.createElement("tiny-liveboard-panel");
    document.body.append(panel);
    panel.hass={connection,user:{is_admin:true,id:"admin"},states:{},config:{time_zone:"Europe/Copenhagen"},
      callWS:async msg=>{
        calls.push(msg);
        const ack={device:"panel",request_id:"req"};
        switch(msg.type.split("/").pop()){
          case "get":return {profiles:{A:{},B:{}},_liveboard_ids:{A:"a".repeat(32),B:"b".repeat(32)},
            _liveboard_titles:{["b".repeat(32)]:"Aften"}};
          case "local_layout":return null;
          case "client_list":return structuredClone(rows);
          case "control_snapshot":return structuredClone(window.groupDispatchTest ? rows.concat(extra,ready,broken) : window.groupTest ? rows.concat(extra) : rows);
          case "control_groups":return structuredClone(groups);
          case "control_group_save":{
            if(msg.revision!==groups.revision)throw Error("conflict");
            groups={revision:1,groups:[{id:"e".repeat(32),name:msg.name,members:msg.members}]};
            return structuredClone(groups);
          }
          case "control_group_remove":{
            if(msg.revision!==groups.revision || msg.group_id!==groups.groups[0].id)throw Error("conflict");
            groups={revision:2,groups:[]};
            return structuredClone(groups);
          }
          case "control_group_switch":return {
            group_id:msg.group_id,revision:msg.revision,board_id:msg.board_id,
            results:[{device:ready.device,status:"requested",request_id:"group-one"},
              {device:broken.device,status:"requested",request_id:"group-two"},
              {device:extra.device,status:"blocked",reason:"not_previewed"}]};
          case "control_switch":return {...ack,status:"requested"};
          case "control_status":
            if(msg.request_id==="group-one")return {device:ready.device,request_id:msg.request_id,status:"applied"};
            if(msg.request_id==="group-two")return {device:broken.device,request_id:msg.request_id,status:"timeout"};
            if(window.hold)return new Promise(resolve=>{window.release=()=>resolve({...ack,status:"applied"});});
            if(calls.filter(c=>c.type===msg.type).length===1)return {...ack,status:"requested"};
            row.profile="B";
            return {...ack,status:"applied"};
          default:return [];
        }
      }};
  });
  const tab="Skærme og tidsplan";
  const open=()=>mobile ? page.locator(".studio-nav-select").selectOption(tab) :
    page.getByRole("button",{name:tab,exact:true}).click();
  if(mobile){
    await page.locator(".studio-screen-quick").waitFor();
    assert.ok(await page.locator(".studio-preview-controls").isHidden());
    assert.ok(await page.locator(".studio-actions").isHidden());
    assert.ok(await page.locator(".studio-canvas").isHidden());
    assert.ok(await page.locator(".studio-dock").isHidden());
    assert.ok(await page.locator(".studio-screen-quick").evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1));
    if(process.env.TLB_CAPTURE_DIR){
      await page.getByRole("combobox",{name:"Skærm",exact:true}).selectOption("panel");
      await page.screenshot({path:process.env.TLB_CAPTURE_DIR+"/studio-mobile-home.png"});
    }
    assert.equal(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/control_switch")||m.type.endsWith("/save")).length),0);
    await page.getByRole("button",{name:"Se tidsplan",exact:true}).tap();
    await page.getByText("Ingen tidsplan endnu.",{exact:false}).waitFor();
    await page.getByRole("button",{name:"Redigér layout",exact:true}).tap();
    await page.locator(".studio-canvas").waitFor();
    assert.ok(await page.locator(".studio-preview-controls").isVisible());
  }
  await open();
  const region=page.getByRole("region",{name:"Fjernskift"});
  const screen=region.getByRole("combobox",{name:"Skærm",exact:true});
  const board=region.getByRole("combobox",{name:"Gemt layout",exact:true});
  const send=region.getByRole("button",{name:"Skift LiveBoard"});
  const status=region.getByRole("status");
  const overview=page.getByRole("region",{name:"Skærmoversigt"});
  assert.match(await overview.innerText(),/2 online · 1 offline/);
  for(const [device,reason] of [["off",/offline/],["live",/Live Remote/]]){
    await screen.selectOption(device);
    assert.ok(await send.isDisabled() && await board.isDisabled());
    assert.match(await region.innerText(),reason);
  }
  await screen.selectOption("panel");
  assert.deepEqual(await board.locator("option").allTextContents(),["Vælg layout","Aften"]);
  if(mobile){
    await board.selectOption("b".repeat(32));
    for(const element of [screen,board,send]){
      const box=await element.boundingBox();
      assert.ok(box.height>=44 && box.x>=0 && box.x+box.width<=width,JSON.stringify(box));
    }
    await send.tap();
  }else{
    await board.focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    assert.ok(await send.evaluate(el=>el.matches(":focus")));
    await page.keyboard.press("Enter");
  }
  await status.filter({hasText:"Sendt"}).waitFor();
  await send.dispatchEvent("click");
  await status.filter({hasText:"Skift bekræftet"}).waitFor();
  await overview.getByText("Aktivt LiveBoard: Aften",{exact:true}).waitFor();
  assert.equal(await board.inputValue(),"");
  const commands=await page.evaluate(()=>calls.filter(m=>m.type.startsWith("tiny_liveboard/control_")));
  assert.deepEqual(commands.filter(c=>c.type.endsWith("_switch")),[{
    type:"tiny_liveboard/control_switch",device:"panel",expected_profile:"A",board_id:"b".repeat(32)}]);
  assert.deepEqual(commands.filter(c=>c.type.endsWith("_status")).map(c=>c.request_id),["req","req"]);
  assert.equal(commands.at(-1).type,"tiny_liveboard/control_snapshot");
  if(!mobile){
    await page.getByRole("button",{name:"Start live-redigering"}).click();
    assert.ok(await region.isHidden());
    await page.locator(".studio-live-indicator").waitFor();
    await page.getByRole("button",{name:"Annullér live"}).click();
    await page.locator(".studio-live-indicator").waitFor({state:"hidden"});
    await open();
    await page.evaluate(()=>{window.hold=true;});
    await screen.selectOption("panel");
    await board.selectOption("b".repeat(32));
    await send.click();
    await page.waitForFunction(()=>!!window.release);
    await page.getByTitle("Luk Studio").click();
    await page.locator("#edit").click();
    await open();
    await page.evaluate(()=>window.release());
    await screen.selectOption("panel");
    assert.equal(await status.textContent(),"");
    assert.equal(await board.inputValue(),"");
    assert.equal(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/control_switch")).length),2);
  }
  await page.evaluate(()=>{window.groupTest=true;});
  await page.getByText("Skærmgrupper og fælles skift",{exact:true}).click();
  const groupArea=page.getByRole("region",{name:"Skærmgrupper",exact:true});
  await groupArea.getByRole("button",{name:"Skærmgrupper",exact:true})[mobile ? "tap" : "click"]();
  await groupArea.getByRole("textbox",{name:"Gruppenavn"}).fill("Aftenhold");
  await groupArea.getByRole("checkbox",{name:/Testskærm · Offline/}).check();
  await groupArea.getByRole("button",{name:"Gem gruppe"})[mobile ? "tap" : "click"]();
  await groupArea.getByRole("status").filter({hasText:"Gruppen er gemt"}).waitFor();
  await groupArea.getByRole("button",{name:"Slet gruppe"}).click();
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/control_group_remove")).length),0);
  await groupArea.getByRole("button",{name:"Bekræft sletning"}).click();
  await groupArea.getByRole("status").filter({hasText:"Gruppen er fjernet"}).waitFor();
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/control_group_switch")).length),0);
  await page.evaluate(()=>window.switchFixture());
  const dispatch=page.getByRole("region",{name:"Fælles skærmskift"});
  await dispatch.getByRole("button",{name:"Skift skærmgruppe",exact:true})[mobile ? "tap" : "click"]();
  await dispatch.getByRole("combobox",{name:"Skærmgruppe",exact:true}).selectOption("e".repeat(32));
  await dispatch.getByRole("combobox",{name:"Gruppens LiveBoard"}).selectOption("b".repeat(32));
  const sendGroup=dispatch.getByRole("button",{name:"Skift gruppens LiveBoard"});
  assert.ok(await sendGroup.isDisabled());
  await dispatch.getByRole("button",{name:"Forhåndskontrollér"})[mobile ? "tap" : "click"]();
  await dispatch.getByText("Klar skærm · Klar til skift",{exact:true}).waitFor();
  await dispatch.getByText("Testskærm · Offline",{exact:true}).waitFor();
  await sendGroup[mobile ? "tap" : "click"]();
  await dispatch.getByText("Klar skærm · Skift bekræftet",{exact:true}).waitFor();
  await dispatch.getByText("Langsom skærm · Skift ikke bekræftet",{exact:true}).waitFor();
  const sentGroup=await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/control_group_switch")));
  assert.deepEqual(sentGroup,[{type:"tiny_liveboard/control_group_switch",group_id:"e".repeat(32),
    revision:3,board_id:"b".repeat(32),expected_profiles:{["f".repeat(32)]:"",["c".repeat(32)]:""}}]);
  assert.deepEqual(errors,[]);
});

// Exercise the same handlers without Chromium, with a deterministic monotonic clock.
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const ack={device:"kitchen",request_id:"one"};
const never=()=>new Promise(()=>{});
async function setup(t, overrides={}){
  t.mock.timers.enable({apis:["setTimeout"]});
  let time=0;
  const tick=async ms=>{time+=ms;t.mock.timers.tick(ms);await flush();};
  const calls=[], snapshots=[];
  const row={device:"kitchen",name:"Køkken",profile:"A",allowedBoardIds:["b"],online:true,locked:false};
  const handlers={
    control_snapshot:()=>[structuredClone(row)],
    control_switch:()=>({...ack,status:"requested"}),
    control_status:()=>({...ack,status:"applied"}),
    ...overrides
  };
  const doc={createElement:tag=>({
    tag,children:[],style:{},value:"",setAttribute(){},
    append(...items){this.children.push(...items);},
    replaceChildren(...items){this.children=items;this.value=items[0]?.value || "";}
  })};
  const widget=controlCenterStudio({doc,active:()=>true,now:()=>time,
    boards:()=>[{id:"b",title:"Aften"},{id:"x",title:"Privat"}],
    onSnapshot:rows=>snapshots.push(rows),
    callWS:message=>{calls.push(message);return handlers[message.type.split("/").pop()](message);}
  });
  t.after(()=>widget.dispose());
  const [,,screenLabel,boardLabel,hint,buttons,status]=widget.root.children;
  const [send,refresh]=buttons.children;
  const [screen]=screenLabel.children,[board]=boardLabel.children;
  await widget.refresh();
  screen.value=row.device;
  screen.onchange();
  board.value="b";
  board.onchange();
  assert.equal(send.disabled,false);
  const count=name=>calls.filter(m=>m.type.endsWith("/control_"+name)).length;
  return {widget,screen,board,send,refresh,status,hint,tick,row,count,snapshots,handlers};
}

test("fresh snapshot prevents a send after a profile, access, lock or connection change",async t=>{
  const ui=await setup(t);
  for(const [changes,reason] of [[{profile:"X"},/profil/],[{allowedBoardIds:[]},/adgang/],
    [{locked:true},/optaget/],[{online:false},/offline/]]){
    const original={...ui.row};
    Object.assign(ui.row,changes);
    await ui.send.onclick();
    assert.match(ui.status.textContent,reason);
    assert.equal(ui.count("switch"),0);
    assert.equal(ui.send.disabled,true);
    Object.assign(ui.row,original);
    await ui.widget.refresh();
    ui.board.value="b";
    ui.board.onchange();
  }
  ui.board.value="x";
  await ui.send.onclick();
  assert.equal(ui.count("switch"),0);
});

test("rejection after preflight is final and requires a new selection",async t=>{
  const ui=await setup(t,{control_switch:()=>Promise.reject({code:"conflict"})});
  await ui.send.onclick();
  assert.match(ui.status.textContent,/afvist.*profil/);
  assert.equal(ui.count("status"),0);
  assert.equal(ui.snapshots.length,2);
  assert.equal(ui.board.value,"");
  await ui.send.onclick();
  assert.equal(ui.count("switch"),1);
});

test("double click and a transient status failure retry only the same request",async t=>{
  const ids=[];
  const ui=await setup(t,{control_status:msg=>{
    ids.push(msg.request_id);
    if(ids.length===1)throw Error("disconnected");
    return {...ack,status:ids.length===2?"requested":"applied"};
  }});
  const done=ui.send.onclick();
  await ui.send.onclick();
  await ui.widget.refresh();
  await flush();
  assert.match(ui.status.textContent,/Sendt/);
  await ui.tick(500);
  await ui.tick(500);
  assert.match(ui.status.textContent,/Sendt/);
  ui.row.profile="B";
  await ui.tick(500);
  await done;
  assert.equal(ui.status.textContent,"Skift bekræftet");
  assert.deepEqual(ids,["one","one","one"]);
  assert.equal(ui.count("switch"),1);
  assert.equal(ui.snapshots.at(-1)[0].profile,"B");
});

for(const [name,reply] of [["server timeout",{...ack,status:"timeout"}],
  ["stale acknowledgement",{...ack,status:"applied",request_id:"old"}],
  ["wrong screen",{...ack,status:"applied",device:"other"}]]){
  test(name+" is unconfirmed even if the snapshot already shows the selected board",async t=>{
    const ui=await setup(t,{control_status:()=>reply});
    const done=ui.send.onclick();
    await flush();
    ui.row.profile="B";
    await ui.tick(500);
    await done;
    assert.equal(ui.status.textContent,"Skift ikke bekræftet");
    assert.equal(ui.snapshots.at(-1)[0].profile,"B");
    assert.equal(ui.send.disabled,true);
  });
}

for(const method of ["control_switch","control_status"]){
  test("17 second bound also applies to a stalled "+method,async t=>{
    const ui=await setup(t,{[method]:never});
    const done=ui.send.onclick();
    await flush();
    await ui.tick(500);
    await ui.tick(16499);
    assert.equal(ui.widget.switching,true);
    await ui.tick(1);
    await done;
    assert.equal(ui.status.textContent,"Skift ikke bekræftet");
    assert.equal(ui.count("switch"),1);
    assert.equal(ui.snapshots.length,2);
    assert.equal(ui.refresh.disabled,false);
  });
}

test("polling ends after the deadline without another lookup",async t=>{
  const ui=await setup(t,{control_status:()=>({...ack,status:"requested"})});
  const done=ui.send.onclick();
  await flush();
  for(let i=0;i<34;i++)await ui.tick(500);
  await done;
  assert.equal(ui.count("status"),33);
  assert.equal(ui.status.textContent,"Skift ikke bekræftet");
  await ui.tick(10000);
  assert.equal(ui.count("status"),33);
});

test("failed refresh retains the result and invalidates stale controls",async t=>{
  const ui=await setup(t);
  const done=ui.send.onclick();
  await flush();
  ui.handlers.control_snapshot=never;
  await ui.tick(500);
  await ui.tick(5000);
  await done;
  assert.equal(ui.status.textContent,"Skift bekræftet");
  assert.match(ui.hint.textContent,/kunne ikke hentes/);
  assert.ok(ui.send.disabled && ui.screen.disabled && !ui.refresh.disabled);
  assert.equal(ui.screen.value,"");
});

test("closing Studio ignores a late switch reply",async t=>{
  let resolve;
  const ui=await setup(t,{control_switch:()=>new Promise(r=>{resolve=r;})});
  const done=ui.send.onclick();
  await flush();
  ui.widget.dispose();
  await done;
  resolve({...ack,status:"requested"});
  await ui.tick(20000);
  assert.equal(ui.count("status"),0);
  assert.equal(ui.snapshots.length,1);
  assert.doesNotMatch(ui.status.textContent,/Sendt|bekræftet/);
});

test("closing Studio cancels a pending delay before the first status lookup",async t=>{
  const ui=await setup(t);
  const done=ui.send.onclick();
  await flush();
  assert.match(ui.status.textContent,/Sendt/);
  ui.widget.dispose();
  await done;
  await ui.tick(20000);
  assert.equal(ui.count("status"),0);
  assert.equal(ui.snapshots.length,1);
});

test("no command is sent if Studio cannot recheck access",async t=>{
  const ui=await setup(t);
  ui.handlers.control_snapshot=()=>{throw Error("disconnected");};
  await ui.send.onclick();
  assert.match(ui.status.textContent,/Ikke sendt/);
  assert.equal(ui.count("switch"),0);
  assert.equal(ui.screen.disabled,true);
  ui.handlers.control_snapshot=()=>[ui.row];
  await ui.widget.refresh();
  assert.equal(ui.screen.disabled,false);
  assert.equal(ui.screen.value,"");
  assert.equal(ui.count("switch"),0);
});
