import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";

const executablePath=process.env.TLB_CHROMIUM;
test("wall panel reuses two moving streams for PiP, reconnect, rewind, events and clips",
  {skip:!executablePath}, async t=>{
  const {chromium}=createRequire(import.meta.url)(process.env.TLB_PLAYWRIGHT||"playwright-core");
  const browser=await chromium.launch({executablePath,headless:true});
  t.after(()=>browser.close());
  const dir=await mkdtemp(join(tmpdir(),"tlb-rewind-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const movie=join(dir,"test.webm");
  execFileSync("ffmpeg",["-nostdin","-v","error","-f","lavfi","-i","testsrc2=s=160x90:r=10",
    "-t","12","-c:v","libvpx","-deadline","realtime","-threads","1",movie],{timeout:15000});
  const data=await readFile(movie);
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(12000);
  await page.route("**/*",async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin!=="https://board.test")return route.abort();
    if(path==="/tiny-liveboard")return route.fulfill({contentType:"text/html",body:"<!doctype html><body style='margin:0'></body>"});
    if(/^\/[\w-]+\.js$/.test(path))return route.fulfill({contentType:"text/javascript",
      body:await readFile(new URL("../custom_components/tiny_liveboard/frontend"+path,import.meta.url))});
    if(/^\/(photo[0-3]|front|back)\.jpg$/.test(path)&&process.env.TLB_FIXTURES)
      return route.fulfill({contentType:"image/jpeg",body:await readFile(process.env.TLB_FIXTURES+path)});
    if(path.endsWith(".jpg")||path==="/pic.svg")return route.fulfill({contentType:"image/svg+xml",
      body:'<svg xmlns="http://www.w3.org/2000/svg" width="72" height="48"><rect width="72" height="48" fill="teal"/></svg>'});
    if(path==="/test.webm")return route.fulfill({contentType:"video/webm",body:data});
    return route.fulfill({status:404,body:""});
  });
  await page.goto("https://board.test/tiny-liveboard");
  const now=1798000000;
  await page.evaluate(async now=>{
    // Only the signalling and the remote peer are simulated. The two video
    // elements decode moving canvas streams and the archive plays a local file.
    window.peers=[];window.sockets=[];window.calls=[];
    window.WebSocket=class {
      static OPEN=1;
      constructor(url){
        this.name=url.searchParams.get("src");this.readyState=1;
        sockets.push(this);setTimeout(()=>this.onopen?.(),0);
      }
      send(data){
        if(JSON.parse(data).type==="webrtc/offer")
          this.onmessage?.({data:JSON.stringify({type:"webrtc/answer",value:this.name})});
      }
      close(){this.readyState=3}
    };
    window.RTCPeerConnection=class {
      constructor(){peers.push(this)}
      addTransceiver(){}
      async createOffer(){return {sdp:"local"}}
      async setLocalDescription(offer){this.localDescription=offer}
      async setRemoteDescription({sdp}){
        this.name=sdp;
        const canvas=document.createElement("canvas");
        this.canvas=canvas;
        canvas.width=640;canvas.height=360;
        const image=new Image();
        image.src="/"+sdp+".jpg";
        const ctx=canvas.getContext("2d");
        let i=0;
        this.timer=setInterval(()=>{
          ctx.fillStyle=this.name==="front"?"red":"blue";ctx.fillRect(0,0,640,360);
          if(image.naturalWidth)ctx.drawImage(image,0,0,640,360);
          ctx.fillStyle="white";ctx.fillRect(++i%640,359,2,1);
        },50);
        const stream=canvas.captureStream(20);
        this.track=stream.getVideoTracks()[0];
        this.ontrack?.({track:this.track,streams:[stream]});
        this.connectionState="connected";this.onconnectionstatechange?.();
      }
      close(){clearInterval(this.timer);this.connectionState="closed"}
    };
    const recording=URL.createObjectURL(await (await fetch("/test.webm")).blob());
    const {buildBoardTemplate}=await import("/board-templates.js");
    await import("/display.js");
    window.panel=document.createElement("tiny-liveboard-panel");document.body.append(panel);
    window.rows=[86400,3602,40,28,15].map((age,i)=>({
      file:i+".mp4",kind:"rolling",duration:12,modified:now-age
    }));
    panel.hass={user:{id:"local",is_admin:true},states:{"weather.home":{state:"cloudy",attributes:{
      temperature:2,temperature_unit:"°C",wind_speed:6,wind_speed_unit:"m/s",humidity:92}}},config:{time_zone:"Europe/Copenhagen"},
      callWS:async msg=>{
        calls.push(msg);
        if(msg.type==="tiny_liveboard/get"){
          const config={profiles:{},dockNews:"no",autoReturn:0,go2rtc:"https://board.test",
            streamName0:"front",streamName1:"back",capture1:"yes",camera1:"camera.back",rewind0:"yes",rewind1:"yes"};
          const {theme,...patch}=buildBoardTemplate("morning-dk",config,{weatherEntity:"weather.home"});
          return {...config,...theme,...patch};
        }
        if(msg.type==="tiny_liveboard/camera_media"&&msg.action==="status")return {recording:msg.slot===1};
        if(msg.action==="thumbnail"){
          const thumb=document.createElement("canvas");
          thumb.width=90;thumb.height=160;
          const source=peers.find(p=>p.name===(panel.board.mode==="c1"?"back":"front")&&p.connectionState==="connected");
          thumb.getContext("2d").drawImage(source.canvas,0,0,90,160);
          return {image:thumb.toDataURL("image/jpeg")};
        }
        if(msg.action==="clip")return {file:"saved.mp4"};
        if(msg.type==="tiny_liveboard/rewind")return {now,items:rows,markers:[86400,3601,39,17,16,10].map(age=>({time:now-age,person:age===17}))};
        if(msg.action==="resolve")return {url:recording};
        return [];
      }};
  },now);
  const moving=()=>page.waitForFunction(()=>[...panel.board.shadowRoot.querySelectorAll(".camera video")]
    .filter(v=>!v.paused&&v.videoWidth===640&&v.currentTime>0.15).length===2);
  await moving();
  const c0=page.locator("#c0"),c1=page.locator("#c1");
  for(const [width,height] of [[1366,768],[1664,1056],[390,844]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>panel.board.shadowRoot.querySelector("#c1").classList.contains("wall-camera-inset"));
    const [main,inset,news]=await Promise.all([c0.boundingBox(),c1.boundingBox(),
      page.locator('.ha-widget[data-kind="news"]:not([data-news-view])').boundingBox()]);
    assert.ok(main&&inset&&news,"both streams and the footer are visible");
    assert.ok(inset.x>main.x&&inset.y>main.y&&inset.x+inset.width<main.x+main.width&&
      inset.y+inset.height<main.y+main.height,"inset is inside the main camera");
    assert.ok(news.y>=main.y+main.height-1,"ticker is below both cameras");
    assert.equal(await c1.evaluate(el=>getComputedStyle(el).zIndex),"30");
  }
  await page.setViewportSize({width:1366,height:768});
  await c0.locator('[data-action="expand"]').click();
  await c1.locator(".wall-camera-inset-swap").click();
  await c0.locator(".wall-camera-inset-swap").waitFor();
  await c1.locator('[data-action="inset"]').click();
  await c0.waitFor({state:"hidden"});
  await c1.locator('[data-action="inset"]').click();
  await c0.waitFor();
  assert.deepEqual(await page.evaluate(()=>peers.map(p=>p.name)),["front","back"]);
  await page.evaluate(()=>{peers[0].connectionState="failed";peers[0].onconnectionstatechange()});
  await page.waitForFunction(()=>peers.length===3&&peers[2].name==="front");
  await moving();
  assert.deepEqual(await page.evaluate(()=>peers.map(p=>p.track.readyState)),["ended","live","live"]);
  const center=page.locator(".surveillance-host");
  const openCenter=()=>c1.locator('[data-action="surveillance"]').click();
  await openCenter();
  await center.locator(".entry").first().waitFor();
  const archiveImage=center.locator(".strip img").first();
  await archiveImage.waitFor();
  assert.deepEqual(await archiveImage.evaluate(async image=>{
    await image.decode();
    return [image.naturalWidth,image.naturalHeight,getComputedStyle(image).objectFit];
  }),[90,160,"contain"]);
  const track=center.locator(".track");
  const controls=center.locator(".tools");
  assert.match(await center.locator(".legend").innerText(),/Optagelse.*Bevægelse.*Person/s);
  await center.locator(".filters").getByRole("button",{name:"Person",exact:true}).click();
  assert.equal(await center.locator(".entry").count(),1);
  assert.equal(await track.locator(".person").count(),1);
  assert.equal(await track.locator(".event").count(),0);
  assert.equal(await track.locator(".coverage").count(),5);
  assert.match(await center.locator(".entry time").getAttribute("datetime"),/^20/);
  await center.locator(".filters").getByRole("button",{name:"Alle",exact:true}).click();
  await track.locator(".position-chip").waitFor();
  assert.equal(await controls.getByRole("group",{name:"Afspilningshastighed"}).getByRole("button").count(),4);
  const tag=center.locator(".camera>.tag");
  await center.locator(".record").waitFor();
  assert.match(await tag.innerText(),/Live/);
  assert.match(await center.locator(".extra").innerText(),/Vind 6 m.s/);
  const lostSignalLabel=await c1.locator(".camera-status").evaluate(el=>{
    const old=el.textContent;
    const board=panel.board;
    el.textContent="Forbinder";
    board.surveillance.refresh();
    const label=board.shadowRoot.querySelector(".surveillance-host").firstChild.shadowRoot
      .querySelector(".camera>.tag").textContent;
    el.textContent=old;
    board.surveillance.refresh();
    return label;
  });
  assert.match(lostSignalLabel,/Afventer signal/);
  await tag.filter({hasText:"Live"}).waitFor();
  for(const [width,height] of [[1664,1056],[390,844],[1366,768]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>{
      const root=panel.board.shadowRoot;
      const shell=root.querySelector(".surveillance-host").firstChild.shadowRoot;
      const main=root.querySelector("#c1").getBoundingClientRect();
      const pip=root.querySelector("#c0").getBoundingClientRect();
      const line=shell.querySelector(".line").getBoundingClientRect();
      const frame=shell.querySelector(".camera").getBoundingClientRect();
      const small=shell.querySelector(".pip").getBoundingClientRect();
      return Math.abs(main.right-frame.right)<3&&Math.abs(pip.bottom-small.bottom)<3&&main.width>100&&pip.width>0&&pip.top>main.top&&pip.bottom<main.bottom&&
        main.bottom<=line.top&&pip.right<main.right;
    });
    assert.ok(await center.locator(".hours").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:join(process.env.TLB_CAPTURE_DIR,"panel"+width+".png")});
  }
  await center.locator(".pip button").click();
  await page.waitForFunction(()=>panel.board.mode==="c0");
  await center.locator(".record").waitFor({state:"hidden"});
  await center.locator(".pip button").click();
  await page.waitForFunction(()=>panel.board.mode==="c1");
  await center.locator(".entry").first().click();
  const embedded=page.locator("dialog.surveillance-player");
  await page.waitForFunction(()=>panel.board.shadowRoot.querySelector(".surveillance-player video")?.currentTime>=5);
  await tag.filter({hasText:"Afspilning"}).waitFor();
  await center.getByRole("button",{name:/Pause/}).click();
  assert.ok(await embedded.locator("video").evaluate(v=>v.paused));
  await center.getByRole("button",{name:"2×",exact:true}).click();
  assert.equal(await embedded.locator("video").evaluate(v=>v.playbackRate),2);
  await center.getByRole("button",{name:"1×",exact:true}).click();
  await center.getByRole("button",{name:/Afspil/}).click();
  if(process.env.TLB_CAPTURE_DIR)await page.screenshot({path:join(process.env.TLB_CAPTURE_DIR,"playback.png")});
  await center.getByRole("button",{name:"Gem klip"}).click();
  await embedded.evaluate((dialog,now)=>{
    const slider=dialog.querySelector(".wall-rewind-timeline input[type=range]");
    const buttons=dialog.querySelectorAll(".wall-rewind-timeline .wall-rewind-range:last-child button");
    slider.value=now-32;buttons[0].click();
    slider.value=now-25;buttons[1].click();
  },now);
  await embedded.getByRole("button",{name:"Gem markeret klip"}).click();
  assert.deepEqual(await page.evaluate(()=>calls.filter(m=>m.action==="clip").map(m=>[m.slot,m.start,m.end])),[[1,now-32,now-25]]);
  await page.keyboard.press("Escape");
  await center.getByRole("button",{name:"Live",exact:true}).click();
  assert.equal(await embedded.locator("video").count(),0);
  await center.getByRole("button",{name:"Luk overvågning"}).click();
  await center.waitFor({state:"detached"});
  await openCenter();
  await center.locator(".entry").first().click();
  await page.waitForFunction(()=>panel.board.shadowRoot.querySelector(".surveillance-player video")?.currentTime>=5);
  await page.evaluate(()=>{
    const board=panel.board;
    window.priorVideo=board.shadowRoot.querySelector(".surveillance-player video");
    window.previousHass=board._hass;
    board.hass={...previousHass,user:{id:"other",is_admin:false}};
  });
  assert.equal(await center.count(),0);
  assert.equal(await page.evaluate(()=>priorVideo.hasAttribute("src")),false);
  assert.equal(await page.evaluate(()=>peers.length),3);
  await page.evaluate(()=>{panel.board.hass=previousHass;panel.board.layout()});
  await c1.locator('[data-action="rewind"]').click();
  const dialog=page.locator("dialog.wall-rewind"),seek=dialog.locator('input[type="range"]');
  const button=text=>dialog.getByRole("button",{name:text,exact:true});
  await button("PiP: højre").click();
  assert.equal(await page.locator(".stage").getAttribute("data-rewind-pip"),"left");
  await button("PiP: venstre").click();
  await c0.waitFor({state:"hidden"});
  await button("PiP: skjult").click();
  await c0.waitFor();
  assert.equal(await seek.getAttribute("min"),String(now-86400));
  assert.equal(await seek.getAttribute("max"),String(now));
  assert.equal(await dialog.locator(".wall-rewind-coverage i").count(),4);
  assert.equal(await dialog.getByLabel("Bevægelseshændelser").locator("option").count(),6);
  const jump=age=>seek.evaluate((slider,stamp)=>{
    slider.value=stamp;slider.dispatchEvent(new Event("input"));slider.dispatchEvent(new Event("change"));
  },now-age);
  await jump(86400);
  const video=dialog.locator("video");
  await video.waitFor();
  await page.waitForFunction(()=>panel.board.shadowRoot.querySelector("dialog video")?.readyState>=2);
  const grip=page.locator(".wall-pip-grip");
  await grip.click();
  const box=await grip.boundingBox();
  await page.mouse.move(box.x+6,box.y+6);
  await page.mouse.down();
  await page.mouse.move(600,280,{steps:5});
  await page.mouse.up();
  assert.equal(await page.locator(".stage").getAttribute("data-rewind-pip"),"custom");
  assert.equal(await page.evaluate(()=>panel.board.mode),"c1");
  await button("4×").click();
  assert.equal(await video.evaluate(v=>v.playbackRate),4);
  await button("1×").click();
  await jump(0);
  assert.equal(await video.count(),0);
  await dialog.getByText(/ingen optagelse på det valgte tidspunkt/).waitFor();
  await dialog.getByLabel("Tidslinjens længde").selectOption("1");
  await button("‹ Tidligere").click();
  assert.equal(await seek.getAttribute("max"),String(now-3600));
  await button("Senere ›").click();
  await jump(16);
  await button("‹ Forrige bevægelse").click();
  await video.waitFor();
  await page.waitForFunction(()=>panel.board.shadowRoot.querySelector(".wall-rewind-player video")?.currentTime>=10);
  assert.equal(await page.evaluate(()=>calls.filter(m=>m.action==="resolve").at(-1).file),"3.mp4");
  const mark=async(age,label)=>{
    await jump(age);
    await video.waitFor();
    await video.evaluate(async v=>{
      if(v.readyState<1)await new Promise(resolve=>v.addEventListener("loadedmetadata",resolve,{once:true}));
      if(v.seeking)await new Promise(resolve=>v.addEventListener("seeked",resolve,{once:true}));
      v.pause();
    });
    await button(label).click();
  };
  const save=button("Gem markeret klip");
  await mark(18,"Markér start på tidslinjen");
  await mark(14,"Markér slut på tidslinjen");
  assert.ok(await save.isDisabled());
  await mark(32,"Markér start på tidslinjen");
  await mark(25,"Markér slut på tidslinjen");
  await save.click();
  const clip=await page.evaluate(()=>calls.filter(m=>m.action==="clip").at(-1));
  assert.deepEqual([clip.slot,clip.start,clip.end],[1,now-32,now-25]);
  await mark(32,"Markér start på tidslinjen");
  await mark(25,"Markér slut på tidslinjen");
  assert.ok(await save.isEnabled());
  await page.evaluate(()=>{window.rows=rows.filter(row=>row.file!=="2.mp4")});
  await button("Opdatér arkiv").click();
  assert.ok(await save.isDisabled());
  await page.evaluate(()=>{window.playback=panel.board.shadowRoot.querySelector("dialog video")});
  await button("● Gå til live").click();
  await dialog.waitFor({state:"detached"});
  await moving();
  assert.equal(await page.locator(".wall-pip-grip").count(),0);
  assert.equal(await page.evaluate(()=>playback.hasAttribute("src")),false);
  await page.evaluate(()=>panel.remove());
  assert.deepEqual(await page.evaluate(()=>[peers.length,peers.every(p=>p.connectionState==="closed"&&
    p.track.readyState==="ended"),sockets.every(s=>s.readyState===3)]),[3,true,true]);
  assert.deepEqual(errors,[]);
});
