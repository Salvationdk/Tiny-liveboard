import test from "node:test";
import assert from "node:assert/strict";
import {cameraStandbyDelay,camerasQuiet,StandbyGate} from "../custom_components/tiny_liveboard/frontend/camera-standby.js";
const device="d".repeat(32);
const config={camera0:"camera.front",captureRtsp1:"enabled"};
const available={state:"streaming"};
const quiet=camera=>({state:"off",attributes:{camera}});
const state={
  "camera.front":available,"camera.tiny_liveboard_direct_1":available,
  "binary_sensor.tiny_liveboard_camera_1_motion":quiet("camera.front"),
  "binary_sensor.tiny_liveboard_camera_2_motion":quiet("camera.tiny_liveboard_direct_1")
};
test("clock idle is opt-in for one exact installed panel, with bounded delays",()=>{
  const target={idle_clock_devices:{[device]:true}};
  assert.equal(cameraStandbyDelay({},device),0);
  assert.equal(cameraStandbyDelay(target,"a".repeat(32)),0);
  assert.equal(cameraStandbyDelay(target,device),120000);
  assert.equal(cameraStandbyDelay({idle_clock_devices:{[device]:30}},device),30000);
  assert.equal(cameraStandbyDelay({idle_clock_devices:{[device]:29}},device),0);
  assert.equal(cameraStandbyDelay({idle_clock_devices:{[device]:"30"}},device),0);
});
test("only both current, available camera sources reporting no motion count as quiet",()=>{
  assert.equal(camerasQuiet(config,state),true);
  for(const status of ["unknown","unavailable","off"])assert.equal(
    camerasQuiet(config,{...state,"camera.front":{state:status}}),false);
  for(const status of ["unknown","unavailable","on"])assert.equal(camerasQuiet(config,{
    ...state,"binary_sensor.tiny_liveboard_camera_1_motion":{...quiet("camera.front"),state:status}}),false);
  assert.equal(camerasQuiet(config,{...state,"binary_sensor.tiny_liveboard_camera_2_motion":quiet("camera.other")}),false);
  assert.equal(camerasQuiet({...config,camera0:null},state),false);
});
test("motion, loss of eligibility and tap restart the quiet window",()=>{
  const gate=new StandbyGate();
  assert.equal(gate.update(true,true,30,0),false);
  assert.equal(gate.update(true,true,30,30),true);
  gate.reset(31);
  assert.equal(gate.update(true,true,30,32),false);
  assert.equal(gate.update(true,true,30,61),true);
  assert.equal(gate.update(true,false,30,62),false);
  assert.equal(gate.update(true,true,30,65),false);
  assert.equal(gate.update(false,true,30,99),false);
  assert.equal(gate.update(true,true,30,100),false);
});

test("Chromium touch: modal clock exposes the same board after wake without forwarding tap",{
  skip:!process.env.TLB_CHROMIUM
},async()=>{
  const {createServer}=await import("node:http");
  const {readFile}=await import("node:fs/promises");
  const {createRequire}=await import("node:module");
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const server=createServer(async(req,res)=>{
    const path=new URL(req.url,"http://localhost").pathname;
    if(path==="/"){
      res.writeHead(200,{"Content-Type":"text/html"}).end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><main></main><script type="module">
        import {refreshCameraStandby} from "/camera-standby.js";
        import {morningClockCSS} from "/clocks.js";
        const host=document.querySelector("main");const root=host.attachShadow({mode:"open"});
        root.innerHTML="<style>"+morningClockCSS+"</style><button id='board'>Gemte tavle</button>";
        window.taps=0;root.querySelector("#board").onclick=()=>window.taps++;
        const board=Object.assign(host,{registeredDeviceId:"${device}",panelView:true,mode:"normal",ready:true,
          baseConfig:{idle_clock_devices:{"${device}":30}},cfg:${JSON.stringify(config)},displayConnection:{editing:false},_hass:{connection:{connected:true},states:${JSON.stringify(state)}}});
        window.board=board;let now=0;Object.defineProperty(performance,"now",{value:()=>now});
        window.check=t=>{now=t;refreshCameraStandby(board)};
        window.check(0);window.check(30000);
      </script>`);
    }else if(/^\/[a-z-]+\.js$/.test(path)){
      try{res.writeHead(200,{"Content-Type":"text/javascript"}).end(await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url)))}
      catch{res.end()}
    }else res.writeHead(404).end();
  });
  let browser;
  try{
    await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
    browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
    const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true});
    page.setDefaultTimeout(5000);
    await page.goto("http://127.0.0.1:"+server.address().port+"/");
    const dialog=page.getByRole("dialog",{name:"Standbyur"});
    await dialog.waitFor();
    assert.match(await dialog.locator(".standby-time").innerText(),/\d\d:\d\d/);
    const rect=await dialog.boundingBox();
    assert.equal(rect.width,1280);assert.equal(rect.height,800);
    await page.touchscreen.tap(22,16);
    await dialog.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(()=>window.taps),0);
    await page.getByRole("button",{name:"Gemte tavle"}).tap();
    assert.equal(await page.evaluate(()=>window.taps),1);
    await page.evaluate(()=>window.check(60000));
    await dialog.waitFor();
    await page.evaluate(()=>{window.board._hass.connection.connected=false;window.check(60001)});
    await dialog.waitFor({state:"hidden"});
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve))}
});
