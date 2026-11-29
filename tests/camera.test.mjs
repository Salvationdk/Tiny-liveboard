import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const compat=await readFile(new URL("../custom_components/tiny_liveboard/frontend/compat.js",import.meta.url),"utf8");
const compatURL="data:text/javascript;base64,"+Buffer.from(compat).toString("base64");
const source=(await readFile(new URL("../custom_components/tiny_liveboard/frontend/camera.js",import.meta.url),"utf8"))
 .replace(/\.\/compat\.js\?v=[\d.]+/,compatURL);

const {streamURL,discoverStreams}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(streamURL("http://localhost:1984","front garden"),"ws://localhost:1984/api/ws?src=front+garden");
assert.equal(streamURL("https://example.org/proxy/","a&b"),"wss://example.org/proxy/api/ws?src=a%26b");
assert.throws(()=>streamURL("http://user:pass@localhost","x"));
assert.deepEqual(await discoverStreams("http://localhost:1984",async url=>{assert.equal(url,"http://localhost:1984/api/streams");return {ok:true,json:async()=>({z:{},a:{}})}}),["a","z"]);

await assert.rejects(discoverStreams("http://localhost:1984",async()=>({ok:false,status:503})),/503/);
await assert.rejects(discoverStreams("http://localhost:1984",async()=>({ok:true,json:async()=>[]})),/Invalid/);

const {cameraMetrics}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const report=(timestamp,bytesReceived)=>new Map([["v",{id:"v",type:"inbound-rtp",kind:"video",timestamp,bytesReceived,codecId:"c",framesPerSecond:25,frameWidth:1920,frameHeight:1080,jitter:.012,packetsLost:3}],["c",{id:"c",mimeType:"video/H264"}]]);
const first=cameraMetrics(report(1000,1000));
assert.equal(first.bitrate,null);
const second=cameraMetrics(report(2000,126000),first);
assert.equal(second.bitrate,1000000);
assert.equal(second.codec,"video/H264");
assert.equal(second.jitterMs,12);
assert.equal(cameraMetrics(report(3000,0),second).bitrate,null);
assert.equal(cameraMetrics(new Map()),null);

const {fallbackURL}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(fallbackURL("wss://example.org/api/ws?src=front"),"https://example.org/api/stream.mjpeg?src=front");
assert.throws(()=>fallbackURL("ws://example.org/api/ws"));

const {frameMonitor}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
let frames=3,dropped=0;
const video={paused:false,readyState:3,videoWidth:1280,currentTime:1,getVideoPlaybackQuality:()=>({totalVideoFrames:frames,droppedVideoFrames:dropped})};
const monitor=frameMonitor();
assert.deepEqual(monitor(video,1000),{progressed:true,last:1000});
video.currentTime=2;
assert.deepEqual(monitor(video,4000),{progressed:false,last:1000});
frames++;dropped++;
assert.deepEqual(monitor(video,7000),{progressed:false,last:1000});
frames++;
assert.deepEqual(monitor(video,10000),{progressed:true,last:10000});
