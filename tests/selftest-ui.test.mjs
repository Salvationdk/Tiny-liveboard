import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {readFileSync} from "node:fs";

test("phone downloads one report after a real target subscriber responds, or times out",
 {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const common=async(page)=>{
    await page.route("https://board.test/**",async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==="/")return route.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"});
      if(!/^\/[\w-]+\.js$/.test(path))return route.abort();
      return route.fulfill({contentType:"text/javascript",body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    });
    await page.goto("https://board.test/");
  };
  const expected="tlb-ui-20261221-01", token="f".repeat(32),device="b".repeat(32);
  const target=await browser.newPage({userAgent:"Mozilla/5.0 (Linux; Android 9; Wall; wv) Chrome/96.0.0.0"});
  await common(target);
  await target.evaluate(async id=>{
    const {DisplayConnection}=await import("/remote.js");
    const connection={connected:true,addEventListener(){},removeEventListener(){},
      async subscribeMessage(handler){window.onRemoteProbe=handler;return ()=>{};}};
    const board={registeredDeviceId:id,activeProfile:"",clientWidth:1024,clientHeight:768,
      _hass:{connection,async callWS(msg){window.proof=msg;}}};
    window.displayProbe=new DisplayConnection(board,()=>{});
  },device);
  await target.waitForFunction(()=>window.onRemoteProbe);
  const phone=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  let result=null,round=0,observed="manual_required";
  const checks=()=>[{id:"display",group:"APPC og Studio",title:"Læsbarhed",method:"manual",
    action:"Prøv på skærmen.",status:observed,
    reason:observed==="manual_required"?"not_observed":"user_observation",at_utc:observed==="manual_required"?null:1800000000}];

  await phone.exposeFunction("selftestWS",async msg=>{
    if(msg.type==="tiny_liveboard/selftest_start"){
      assert.deepEqual(msg,{type:"tiny_liveboard/selftest_start",device,ui_build:expected});
      round++;
      result={format:"tiny-liveboard-selftest-v1",backend_build:"tlb-be-20261221-01",
        phone_ui_build:expected,target_ui_build:null,status:"pending",reason:"waiting"};
      if(round===1){
        await target.evaluate(tok=>window.onRemoteProbe({selftest_probe:tok}),token);
        const evidence=await target.evaluate(()=>window.proof);
        assert.deepEqual(evidence,{type:"tiny_liveboard/selftest_ack",device,token,ui_build:expected,chromium_major:96,webview:true});
        result={...result,target_ui_build:evidence.ui_build,target_chromium_major:evidence.chromium_major,status:"passed",reason:"fresh_target_ack"};
      }
      return {...result,status:"pending",reason:"waiting"};
    }
    if(msg.type==="tiny_liveboard/selftest_catalog")return checks();
    if(msg.type==="tiny_liveboard/selftest_manual"){
      assert.deepEqual(msg,{type:"tiny_liveboard/selftest_manual",check:"display",result:"failed"});
      observed="failed";return {...result,checks:checks()};
    }
    assert.deepEqual(msg,{type:"tiny_liveboard/selftest_status"});
    if(round===2)result={...result,status:"blocked",reason:"no_fresh_ack"};
    return result?{...result,checks:checks()}:null;
  });
  async function mount(){
    await common(phone);
    await phone.evaluate(async selected=>{
      const {screenSelftest}=await import("/selftest.js");
      document.body.append(screenSelftest(window.selftestWS,()=>selected));
    },device);
    await phone.getByText("Selvtest",{exact:true}).click();
  }
  async function download(){
    const next=phone.waitForEvent("download");
    await phone.getByRole("button",{name:"Hent selvtestrapport"}).click();
    const file=await next;
    assert.equal(file.suggestedFilename(),"tiny-liveboard-selvtest.json");
    return readFileSync(await file.path(),"utf8");
  }
  await mount();
  const display=phone.getByText("Læsbarhed · Kræver manuel kontrol",{exact:true});
  await display.click();
  assert.ok(await phone.getByRole("button",{name:"Virker ikke"}).isDisabled());
  await phone.getByRole("button",{name:"Test forbindelsen til målskærmen"}).click();
  await phone.getByText(/Bestået · Den valgte skærm/).waitFor();
  await target.close();
  await mount();
  await phone.getByText(/Bestået · Den valgte skærm/).waitFor();
  await phone.getByText("Læsbarhed · Kræver manuel kontrol",{exact:true}).click();
  await phone.getByRole("button",{name:"Virker ikke"}).click();
  await phone.getByText("Læsbarhed · Fejlet",{exact:true}).waitFor();
  const ready=await download();
  assert.equal(JSON.parse(ready).checks[0].reason,"user_observation");
  await phone.getByRole("button",{name:"Vis rapport til kopiering"}).click();
  assert.equal(await phone.getByRole("textbox",{name:"Selvtestrapport til kopiering"}).inputValue(),ready);
  assert.equal(JSON.parse(ready).target_chromium_major,96);
  assert.ok(!ready.includes(token)&&!ready.includes(device));
  await phone.getByRole("button",{name:"Test forbindelsen til målskærmen"}).click();
  await phone.getByText(/Blokeret · Ingen frisk kvittering/).waitFor();
  assert.equal(JSON.parse(await download()).target_ui_build,null);
});
