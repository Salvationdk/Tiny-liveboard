import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";

const executablePath=process.env.TLB_CHROMIUM;
for(const width of [390,1024])test("News center, clock, archive and selected screen at "+width,{skip:!executablePath},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:true});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(/^\/[\w-]+\.js$/.test(path))return route.fulfill({contentType:"text/javascript",
      body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    return route.abort();
  });
  await page.goto("https://board.test/tiny-liveboard");
  await page.evaluate(async()=>{
    await import("/display.js");
    const device="a".repeat(32);
    localStorage.setItem("tiny-liveboard-device",device);
    const connection=new EventTarget();
    connection.subscribeMessage=async(fn,msg)=>{
      if(msg.type.endsWith("/client_watch"))fn({profile:"",editing:false,saved:{}});
      return ()=>{};
    };
    const articles=["Første","Anden"].map((title,i)=>({title,body:"Kort tekst",url:"https://source.test/"+i,source:i?"TV 2":"DR"}));
    window.saved=[];window.calls=[];
    window.panel=document.createElement("tiny-liveboard-panel");document.body.append(panel);
    let config={devices:[],revision:0,source:""};
    panel.hass={connection,user:{id:"owner",is_admin:true},states:{"sensor.drift":{state:"Åben",attributes:{friendly_name:"Port"}}},
      config:{time_zone:"Europe/Copenhagen"},callWS:async msg=>{
        calls.push(msg);
        switch(msg.type.split("/")[1]){
          case "get":return {profiles:{},dockNews:"no",widgets:[{kind:"news",x:0,y:80,w:100,h:20,z:2,newsIcon:false,newsFeeds:["DR","TV 2"],newsDirection:"none"}]};
          case "local_layout":return null;
          case "news":return {items:articles};
          case "news_archive":
            if(msg.action==="save")saved.push(articles.find(a=>a.url===msg.url));
            if(msg.action==="delete")saved=[];
            return {items:[...saved]};
          case "news_article":return {article:"Hele artiklen fra "+msg.url};
          case "news_communication_settings":return {...config};
          case "news_communication_save":config={...msg,revision:1};return config;
          case "news_communication":return config.devices.includes(msg.device)?{label:"Port",message:"Åben"}:{};
          case "client_list":return [{device,name:"Entré",online:true},{device:"b".repeat(32),name:"Garage"}];
          default:return [];
        }
      }};
  });
  await page.locator(".widget-news-item").first().waitFor();
  await page.locator(".widget-news-item").first().click();
  await page.locator(".news-article-reader").waitFor();
  await page.locator(".news-article-reader").getByLabel("Luk",{exact:true}).click();
  const clock=page.getByRole("button",{name:"Åbn nyhedscenter"});
  if(width<600)await clock.tap();else await clock.press("Enter");
  const dialog=page.locator("dialog.wall-detail");
  await dialog.getByText("Nyhedsur på denne skærm").click();
  const rect=await dialog.boundingBox();
  assert.ok(rect.width>=width*.95&&rect.height>=760,JSON.stringify(rect));
  await dialog.getByLabel("Sekunder",{exact:true}).selectOption("yes");
  await dialog.getByLabel("Dato",{exact:true}).selectOption("hide");
  assert.equal(await page.locator(".widget-news-clock small").isVisible(),false);
  assert.match(await page.locator(".widget-news-clock strong").textContent(),/\d\d.\d\d.\d\d/);
  await dialog.getByLabel("Nyhedskilde").selectOption("TV 2");
  await dialog.locator(".wall-news-preview-text").getByText(/source.test\/1/).waitFor();
  await dialog.locator(".wall-news-peek").getByLabel("Gem artikel").click();
  await dialog.getByText("Gemte (1)").click();
  await dialog.locator(".wall-news-peek").getByLabel("Fjern bogmærke").click();
  await dialog.getByText("Ingen artikler i denne visning.").waitFor();
  await dialog.getByText("Alle",{exact:true}).click();
  await dialog.getByText("Opdatér",{exact:true}).click();
  assert.deepEqual(await page.evaluate(()=>calls.filter(m=>m.type.endsWith("/news")).at(-1).feeds),["DR","TV 2"]);
  assert.equal(await dialog.getByText("Åben",{exact:true}).count(),0);
  await dialog.getByText("Kommunikation · vælg skærme").click();
  await dialog.getByLabel("Sensor for driftsmelding").selectOption("sensor.drift");
  await dialog.getByText("Gem skærmvalg").click();
  await dialog.getByText("Vælg mindst én skærm.").waitFor();
  await dialog.getByLabel(/Entré/).check();
  await dialog.getByText("Gem skærmvalg").click();
  await dialog.getByText("Åben",{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>calls.find(m=>m.type.endsWith("_save")).devices),["a".repeat(32)]);
  await page.evaluate(()=>panel.board.displayConnection.connection.dispatchEvent(new Event("disconnected")));
  await dialog.getByText("Åben",{exact:true}).waitFor({state:"detached"});
  await dialog.getByText("× Luk").click();
  assert.deepEqual(errors,[]);
});
