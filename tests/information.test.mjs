import test from 'node:test';
import assert from 'node:assert/strict';
const {activeOffer}=await import('../custom_components/tiny_liveboard/frontend/offers-view.js');
const {priceContext}=await import('../custom_components/tiny_liveboard/frontend/price-view.js');
const {deviceAction,wallPreset}=await import('../custom_components/tiny_liveboard/frontend/wall.js');
const {refreshWidgetClock,refreshNewsClock}=await import('../custom_components/tiny_liveboard/frontend/clocks.js');

test('Offers require current Danish calendar dates, a price and HTTPS image',()=>{
 const offer={name:'Æbler',price:12.95,image:'https://example.org/apple.png',valid_from:'2026-12-15',valid_until:'2026-12-16'};
 assert.equal(activeOffer(offer,'2026-12-15'),offer.image);
 assert.equal(activeOffer(offer,'2026-12-16'),offer.image);
 assert.equal(activeOffer(offer,'2026-12-14'),null);
 assert.equal(activeOffer(offer,'2026-12-17'),null);
 for(const invalid of [{valid_until:'2026-12-32'},{price:null},{price:' '},{price:NaN},{image:'http://example.org/apple.png'},{image:'https://user@example.org/apple.png'}]){
  assert.equal(activeOffer({...offer,...invalid},'2026-12-15'),null);
 }
});
test('Price cache is separated by user, profile, region and actual UTC quarter',()=>{
 let profile='test'; const board={_hass:{user:{id:'a'}},newsProfileName:()=>profile};
 const time=Date.parse('2026-12-15T12:14:59Z'); const widget={priceRegion:'DK2'};
 const key=priceContext(board,widget,time);
 assert.equal(priceContext(board,widget,time-1000),key);
 assert.notEqual(priceContext(board,widget,time+1000),key);
 assert.notEqual(priceContext(board,{priceRegion:'DK1'},time),key);
 profile='other';assert.notEqual(priceContext(board,widget,time),key);
 profile='test';board._hass.user.id='b';assert.notEqual(priceContext(board,widget,time),key);
});
test('Device actions recheck state, allowed domain and media-player capability',()=>{
 const hass={states:{'light.a':{state:'off'},'media_player.tv':{state:'off',attributes:{supported_features:128+2048,source_list:['HDMI 1']}}}};
 assert.equal(deviceAction(hass,'light.a','turn_on'),true);
 assert.equal(deviceAction(hass,'light.a','turn_off'),false);
 assert.equal(deviceAction(hass,'media_player.tv','turn_on'),true);
 assert.equal(deviceAction(hass,'media_player.tv','select_source',{source:'HDMI 1'}),true);
 assert.equal(deviceAction(hass,'media_player.tv','select_source',{source:'Unknown'}),false);
 hass.states['media_player.tv'].state='on';
 assert.equal(deviceAction(hass,'media_player.tv','turn_off'),false);
 hass.states['media_player.tv'].attributes.supported_features=256;
 assert.equal(deviceAction(hass,'media_player.tv','turn_off'),true);
 hass.states['light.a'].state='unavailable';
 assert.equal(deviceAction(hass,'light.a','turn_on'),false);
 assert.equal(deviceAction(hass,'light.a','toggle'),false);
 assert.equal(deviceAction(hass,'camera.a','turn_on'),false);
});
test('Clock keeps display working with legacy invalid zone or date format',()=>{
 const body={classList:{toggle(){}},textContent:''};
 const hass={config:{time_zone:'not/a-zone'}};
 refreshWidgetClock(body,{clockDate:false,clockZone:'local',clockFormat:'24'},hass);
 assert.match(body.textContent,/^\d{2}[:.]\d{2}$/);
 refreshWidgetClock(body,{clockDate:true,clockDateStyle:'invalid',clockZone:'local'},hass);
 assert.match(body.textContent,/ · /);
 const box={firstElementChild:{},lastElementChild:{}};
 refreshNewsClock(box,{clockFormat:'24'},hass);
 assert.match(box.firstElementChild.textContent,/^\d{2}[:.]\d{2}$/);
 assert.ok(box.lastElementChild.textContent);
});
test('Wall preset retains all six configured information cards and camera slots',()=>{
 const original={widgets:[{kind:'news',newsFeeds:['DR'],newsHeadline:true}],elementSettings:{c0:{title:'Forhave'},c1:{title:'Baghave'}}};
 const before=JSON.stringify(original),result=wallPreset(original,'weather.home');
 assert.deepEqual(result.widgets.map(w=>w.kind),['wall-status','wall-weather','calendar','wall-prices','wall-offers','news']);
 assert.equal(result.widgets[5].newsFeeds[0],'DR');assert.equal(result.elementSettings.c0.title,'Forhave');
 assert.equal(result.elementSettings.c1.title,'Baghave');assert.deepEqual(Object.keys(result.layout),['c0','c1']);
 assert.equal(JSON.stringify(original),before);
});

// A deliberately small DOM stand-in for asynchronous module rendering. This is
// not a visual/browser test; exercise the real module code, without HA or network.
function mockDOM(){
 class Node {
  constructor(tag='div'){this.tag=tag;this.children=[];this.parentNode=null;this.value='';this._text='';this.dataset={};this.style={setProperty(){}};this.classList={add(){},toggle(){}}}
  get isConnected(){return this.connected===true||!!this.parentNode?.isConnected}
  set textContent(value){this._text=String(value);for(const node of this.children)node.parentNode=null;this.children=[]}
  get textContent(){return this._text+this.children.map(node=>node.textContent).join('')}
  append(...nodes){for(const node of nodes){node.parentNode=this;this.children.push(node)}}
  replaceChildren(...nodes){this.textContent='';this.append(...nodes)}
  setAttribute(){} closest(){return null}
 }
 const original=globalThis.document;
 globalThis.document={createElement:tag=>new Node(tag),createElementNS:(_,tag)=>new Node(tag),hidden:false};
 const root=new Node();root.connected=true;
 return {root,restore(){globalThis.document=original}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}}

test('Price rendering discards an earlier request when the root is reused',async()=>{
 const {priceContent}=await import('../custom_components/tiny_liveboard/frontend/price-view.js');
 const {root,restore}=mockDOM(),old=deferred();let profile='old';
 const date=new Date(Date.now()+3600000).toISOString();
 const current={electricity:{value:-.12,today:[{date,value:1}],quarters:[{date,value:.23}],zone:'DK2'},fuel:{value:13.79,name:'Ny station',distance:1.5}};
 const board={newsProfileName:()=>profile,_hass:{user:{id:'test'},config:{time_zone:'Europe/Copenhagen'},states:{'sensor.power':{state:'not numeric',attributes:{}}},callWS:msg=>msg.profile==='old'?old.promise:Promise.resolve(current)}};
 try {
  priceContent(root,board,{entity:'sensor.power'},false);await tick();
  profile='new';priceContent(root,board,{entity:'sensor.power'},false);await tick();
  assert.match(root.textContent,/Ny station/);assert.match(root.textContent,/0,12/);assert.match(root.textContent,/0,23/);
  old.resolve({electricity:{value:99},fuel:{value:99,name:'Gammel station'}});await tick();
  assert.doesNotMatch(root.textContent,/Gammel station/);assert.match(root.textContent,/Ny station/);
 } finally {root.priceCleanup?.();restore()}
});
test('Offers show direct-source errors and ignore old-profile responses after rerender',async()=>{
 const {shopContent}=await import('../custom_components/tiny_liveboard/frontend/offers-view.js');
 const {root,restore}=mockDOM(),old=deferred();let profile='old';
 const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Copenhagen'});
 const item=name=>({name,price:12.95,image:'https://example.test/a.png',valid_from:today,valid_until:today});
 const board={newsProfileName:()=>profile,previewMode:false,_hass:{user:{id:'test'},states:{},callWS:msg=>msg.retailer==='rema'?(msg.profile==='old'?old.promise:Promise.resolve({items:[item('NY VARE')]})):Promise.resolve(msg.retailer==='netto'?{items:[],unavailable:true}:{items:[]})}};
 try {
  shopContent(root,board,{},false);await tick();
  profile='new';root.replaceChildren();shopContent(root,board,{},false);await tick();
  assert.match(root.textContent,/NY VARE/);assert.match(root.textContent,/midlertidigt utilgængelige/);
  old.resolve({items:[item('GAMMEL VARE')]});await tick();
  assert.doesNotMatch(root.textContent,/GAMMEL VARE/);assert.match(root.textContent,/NY VARE/);
 } finally {root.offerCleanup?.();restore()}
});
