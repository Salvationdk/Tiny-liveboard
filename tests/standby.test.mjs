import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

test("the standalone standby template fits the running board and only reads the chosen weather",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  for(const [width,height] of [[1664,1056],[1366,768],[390,844]]){
    const page=await browser.newPage({viewport:{width,height}});
    const errors=[],network=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.route("**/*",async route=>{
      const url=new URL(route.request().url()),path=url.pathname;
      if(url.origin!=="https://board.test"){network.push(url.origin);return route.abort()}
      if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
      if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
      return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    });
    await page.goto("https://board.test/tiny-liveboard");
    await page.clock.setFixedTime(new Date("2026-12-20T21:34Z"));
    await page.evaluate(async()=>{
      await import("/display.js");
      const {buildBoardTemplate}=await import("/board-templates.js");
      const before={camera0:"camera.private",camera1:"camera.back",go2rtc:"https://camera.invalid",
        streamName0:"front",streamName1:"back",widgets:[{kind:"news",newsFeeds:["private"]}]};
      const {theme,...patch}=buildBoardTemplate("standby",before,{weatherEntity:"weather.selected",orientation:innerWidth<600?"portrait":"landscape"});
      const cfg={...before,...theme,...patch,profiles:{},autoReturn:0};
      window.panel=document.createElement("tiny-liveboard-panel");
      window.calls=[];window.cameraConnections=0;
      window.RTCPeerConnection=class{constructor(){cameraConnections++}};
      const samples={
        "weather.selected":{state:"cloudy",last_updated:new Date().toISOString(),attributes:{temperature:2,temperature_unit:"°C"}},
        "weather.other":{state:"sunny",last_updated:new Date().toISOString(),attributes:{temperature:99,temperature_unit:"°C"}},
        "sun.sun":{state:"below_horizon",attributes:{next_rising:"2026-12-21T07:16Z",next_setting:"2026-12-21T14:52Z"}},
      };
      panel.hass={user:{id:"local",is_admin:true},config:{time_zone:"Europe/Copenhagen"},states:samples,
        connection:{connected:true},callWS:async req=>{calls.push(req.type);return req.type==="tiny_liveboard/get"?cfg:[]}};
      document.body.append(panel);
    });
    const scene=page.locator(".standby-scene"),clock=scene.locator(".standby-time"),weather=scene.locator(".standby-weather");
    await clock.getByText("22:34",{exact:true}).waitFor();
    assert.match(await scene.locator(".standby-date").textContent(),/Søndag.*20\. december/);
    assert.match(await weather.textContent(),/2 °C.*Overskyet/);
    assert.doesNotMatch(await scene.innerText(),/99 °C/);
    await scene.getByText("Solopgang 08:16",{exact:true}).waitFor();
    await scene.getByText("Solnedgang 15:52",{exact:true}).waitFor();
    assert.equal(await page.locator('[data-kind="news"]').count(),0);
    assert.equal(await page.locator(".camera:visible").count(),0);
    assert.equal(await page.evaluate(()=>cameraConnections),0);
    assert.equal(await page.evaluate(()=>calls.some(c=>/wall_weather|tiny_liveboard\/news/.test(c))),false);
    assert.ok(await scene.evaluate(el=>el.clientWidth>0&&el.clientHeight>0&&el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1));
    assert.ok(await clock.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=(el.clientWidth<400?75:120)));
    if(process.env.TLB_STANDBY_DIR)await page.screenshot({path:process.env.TLB_STANDBY_DIR+"/standby"+width+".png"});
    await page.evaluate(()=>{
      const board=panel.board;
      board._hass.states["weather.selected"].last_updated="2026-12-19T00:00Z";
      board.refresh();
    });
    await weather.getByText(/Forældede vejrdata/).waitFor();
    assert.doesNotMatch(await scene.innerText(),/2 °C/);
    await page.evaluate(()=>{
      const board=panel.board;
      board.cfg.widgets[0].entity="";
      board.refresh();
    });
    await weather.waitFor({state:"detached"});
    assert.equal(await scene.getByText("22:34",{exact:true}).count(),1);
    assert.deepEqual(network,[]);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
