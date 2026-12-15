import test from 'node:test';
import assert from 'node:assert/strict';
import {cachedRequest} from '../custom_components/tiny_liveboard/frontend/request-cache.js';
import {CameraEngine} from '../custom_components/tiny_liveboard/frontend/camera.js';
test('Cache strictly caps pending distinct requests and shares same key',async()=>{
 const board={};let finish, calls=0;
 const load=()=>{calls++;return new Promise(r=>finish=r)};
 const options={limit:1,fallback:'busy'};
 const a=cachedRequest(board,'cache','a',load,options);
 assert.equal(cachedRequest(board,'cache','a',load,options),a);
 assert.equal(await cachedRequest(board,'cache','b',load,options),'busy');
 assert.equal(calls,1);assert.equal(board.cache.size,1);
 finish('ok');assert.equal(await a,'ok');
 assert.equal(await cachedRequest(board,'cache','b',()=>42,options),42);
 assert.equal(board.cache.size,1);
});
test('Hidden camera does not start WebRTC, MSE or MJPEG',()=>{
 globalThis.document={hidden:true};
 const engine=Object.create(CameraEngine.prototype);
 engine.closed=false;engine.url='invalid';
 assert.doesNotThrow(()=>engine.connect());
 assert.doesNotThrow(()=>engine.startMSE());
 assert.doesNotThrow(()=>engine.startFallback());
 delete globalThis.document;
});

test('Native camera releases player while hidden and reconnects on visibility',async()=>{
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../custom_components/tiny_liveboard/frontend/display.js',import.meta.url),'utf8');
 const method=source.slice(source.indexOf('nativeCamera(frame,entity){'),source.indexOf('\napplyConfig(cfg){'));
 let mounted=0,removed=0;
 const video={style:{removeProperty(){}},hidden:false},status={textContent:''};
 const frame={querySelector:s=>s==='video'?video:status,prepend(){mounted++}};
 const oldDoc=globalThis.document;
 globalThis.document={hidden:false,createElement:()=>({style:{},remove(){removed++}})};
 const board={_hass:{states:{'camera.a':{state:'idle'}}}};
 const fn=new Function('frameMonitor','activeVideo','return ({'+method+'}).nativeCamera')(()=>()=>({}),()=>null);
 const camera=fn.call(board,frame,'camera.a');
 try{
  camera.connect();assert.equal(mounted,1);
  document.hidden=true;camera.refresh();assert.equal(removed,1);
  camera.refresh();assert.equal(removed,1);
  document.hidden=false;camera.refresh();assert.equal(mounted,2);
 }finally{camera.close();globalThis.document=oldDoc;}
});
