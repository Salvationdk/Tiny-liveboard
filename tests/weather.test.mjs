import test from 'node:test';
import assert from 'node:assert/strict';
const {freshDmi,mergeDmiWeather}=await import('../custom_components/tiny_liveboard/frontend/wall.js');
const {radarFrameCache}=await import('../custom_components/tiny_liveboard/frontend/radar-view.js');
test('DMI freshness rejects future, invalid and old observations; HA priority and gust units preserved',()=>{
 const now=Date.now(), row=(value,age=0)=>({value,observed:new Date(now-age).toISOString()});
 assert.equal(freshDmi(row(1,-1000),now),false);assert.equal(freshDmi(row(1,7200001),now),false);assert.equal(freshDmi(row(0),now),true);
 assert.equal(freshDmi({value:1,observed:'bad'},now),false);
 const result=mergeDmiWeather({temperature:9,wind_speed_unit:'km/h'},{temp_dry:row(2),wind_max:row(10),humidity:row(101),wind_dir:row(-1)});
 assert.equal(result.attrs.temperature,9);assert.equal(result.attrs.wind_gust_speed,36);assert.equal(result.attrs.humidity,undefined);assert.equal(result.attrs.wind_bearing,undefined);
});
test('Radar cache shares requests, evicts by bytes, retries failure and rejects after close',async()=>{
 let calls=0;const cache=radarFrameCache(async id=>{calls++;if(id==='fail')throw Error('offline');return {png:'1234'}},8,12);
 await Promise.all([cache.get('a'),cache.get('a')]);assert.equal(calls,1);await cache.get('a');assert.equal(calls,1);
 await cache.get('b');await cache.get('a');assert.equal(calls,3);
 await assert.rejects(cache.get('fail'));await assert.rejects(cache.get('fail'));assert.equal(calls,5);
 cache.clear();await assert.rejects(cache.get('a'));
});
test('All seven icon packs render known conditions and respect eco mode',async()=>{
 const {themedWeatherIcon,currentWeatherIconKey}=await import('../custom_components/tiny_liveboard/frontend/weather-visual.js');
 const make=()=>({dataset:{},children:[],classes:new Set(),style:{setProperty(){}},get childElementCount(){return this.children.length},get classList(){return {add:(v)=>this.classes.add(v)}},setAttribute(){},append(...nodes){this.children.push(...nodes)}});
 globalThis.document={createElement:make,createElementNS:make};
 for(const pack of ['classic','line','color','neon','soft3d','mono','glass'])for(const condition of ['sunny','cloudy','rainy','snowy','lightning','clear-night']){
  const node=themedWeatherIcon(condition,{design:{weatherIconPack:pack,weatherIconAnimated:true,weatherPerformance:'eco'}});
  assert.equal(node.dataset.pack,pack);assert.equal(node.classes.has('tl-weather-icon-motion'),false);
  assert.ok(pack==='classic'?node.textContent:node.children[0].children.length);
 }
 assert.equal(currentWeatherIconKey('sunny',{states:{'sun.sun':{state:'below_horizon'}}}),'clear-night');
});
