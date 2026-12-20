import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile} from "node:fs/promises";
import {driveMediaId,driveOpenedFile,mediaBlob} from "../custom_components/tiny_liveboard/frontend/google-link.js";

test("Drive media accepts a single exact ID or official file URL", async()=>{
  for(const reference of ["A-_432","https://drive.google.com/file/d/A-_432/view?usp=sharing","https://drive.google.com/open?id=A-_432"])
    assert.equal(driveMediaId(reference),"A-_432");
  for(const reference of ["https://drive.google.com.evil.test/file/d/x","https://fake@drive.google.com/file/d/x",
    "https://drive.google.com/drive/folders/x","http://drive.google.com/file/d/x","bad/path"])
    assert.equal(driveMediaId(reference),"");
  assert.equal(driveOpenedFile('{"action":"open","ids":["Abc"]}'),"Abc");
  assert.equal(driveOpenedFile('{"action":"open","ids":["Abc","Def"]}'),"");
  assert.equal(driveOpenedFile('{"action":"create","ids":["Abc"]}'),"");
  assert.equal((await mediaBlob({mime:"audio/wav",title:"Test",data:"QUJDREVGR0hJSktM"}).arrayBuffer()).byteLength,12);
  for(const value of [
    {mime:"text/html",title:"Test",data:"QUJDREVGR0hJSktM"},
    {mime:"audio/wav",title:"Test",data:"AA!A"},
    {mime:"audio/wav",title:"Test",data:"A".repeat(12*1024*1024)},
  ]) assert.equal(mediaBlob(value),null);
});

test("private Studio Drive playback handles an actual synthetic WAV and closes on access loss",
  {skip:!process.env.TLB_CHROMIUM},async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath:process.env.TLB_CHROMIUM,headless:true});
  t.after(()=>browser.close());
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  page.setDefaultTimeout(5000);
  const external=[];
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.origin!=="https://board.test"){external.push(url.origin);return route.abort();}
    if(url.pathname==="/google-link.js")return readFile(new URL("../custom_components/tiny_liveboard/frontend/google-link.js",import.meta.url)).then(body=>route.fulfill({contentType:"text/javascript",body}));
    return route.fulfill({contentType:"text/html",body:"<!doctype html><meta charset=utf-8><body></body>"});
  });
  const wav=Buffer.alloc(8044);
  wav.write("RIFF",0);wav.writeUInt32LE(8036,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);
  wav.writeUInt32LE(8000,28);wav.writeUInt16LE(1,32);wav.writeUInt16LE(8,34);
  wav.write("data",36);wav.writeUInt32LE(8000,40);wav.fill(128,44);
  await page.goto("https://board.test/?state="+encodeURIComponent(JSON.stringify({action:"open",ids:["Test123"]})));
  await page.evaluate(async data=>{
    const {googleAccountPanel}=await import("/google-link.js");
    window.allowed=true;window.requests=[];
    const state={configured:true,linked:true,email:"fixture",services:{drive_media:true}};
    const panel=googleAccountPanel({callWS:async message=>{
      requests.push(message);
      return message.action==="drive_media_play"?{...state,service_result:{title:"Testoptagelse",mime:"audio/wav",data}}:state;
    }},{active:()=>allowed});
    document.body.append(panel);
  },wav.toString("base64"));
  await page.getByRole("button",{name:"Tjek kontostatus"}).click();
  await page.getByText("Andre private Google-tjenester").click();
  await page.getByRole("button",{name:"Brug filen valgt i Google Drev"}).click();
  assert.equal(await page.getByLabel("Drive-fil-id eller Drive-link").inputValue(),"Test123");
  assert.equal(await page.evaluate(()=>requests.length),1);
  await page.getByRole("button",{name:"Indlæs medie fra Drev"}).click();
  await page.waitForFunction(()=>document.querySelector("audio")?.duration===1);
  assert.deepEqual(await page.evaluate(()=>requests.at(-1)),{type:"tiny_liveboard/google_link",action:"drive_media_play",media_id:"Test123"});
  assert.equal(await page.locator("audio").evaluate(a=>a.paused&&a.currentSrc.startsWith("blob:")),true);
  await page.evaluate(async()=>{await document.querySelector("audio").play();});
  await page.waitForFunction(()=>document.querySelector("audio")?.currentTime>0);
  await page.evaluate(()=>{window.allowed=false;});
  await page.locator("audio").waitFor({state:"detached"});
  assert.deepEqual(external,[]);
});
