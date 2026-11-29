import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const compat=await readFile(new URL("../custom_components/tiny_liveboard/frontend/compat.js",import.meta.url),"utf8");
const compatURL="data:text/javascript;base64,"+Buffer.from(compat).toString("base64");
const source=(await readFile(new URL("../custom_components/tiny_liveboard/frontend/weather.js",import.meta.url),"utf8"))
 .replace(/\.\/compat\.js\?v=[\d.]+/,compatURL);
const {forecastRows,graphPoints}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(forecastRows([{datetime:"bad"},{datetime:"2026-01-01T00:00:00Z"}],Date.parse("2026-01-01T00:00:00Z")).length,1);
assert.deepEqual(graphPoints([{temperature:null}],"temperature"),[]);
assert.equal(graphPoints([{temperature:0},{temperature:5}],"temperature").length,2);
assert.ok(graphPoints([{temperature:0}],"temperature").flat().every(Number.isFinite));

const {moon,advice}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(moon(new Date("2000-01-06T18:14:00Z")).phase,"Nymåne");
assert.equal(advice([],{}).find(x=>x[0]==="Bilruder")[1],"Ukendt");

const {solar,tilePosition}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(solar(new Date(),100,0),null);
assert.ok(solar(new Date("2026-06-21"),55.7,11.1).minutes>900);
assert.deepEqual(tilePosition(0,0,2),{x:2,y:2});

const {dailyRows}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(forecastRows([{datetime:"2026-01-01T00:00:00Z"},{datetime:"2026-01-01T01:00:00+01:00"}],Date.parse("2026-01-01T00:00:00Z")).length,1);
assert.equal(dailyRows([{datetime:"2026-01-01T23:00:00Z"},{datetime:"2026-01-02T23:00:00Z"}],Date.parse("2026-01-02T12:00:00Z"),"Europe/Copenhagen").length,2);
const periods=[
 {datetime:"2026-01-02T08:00:00Z",is_daytime:true,temperature:12},
 {datetime:"2026-01-02T21:00:00Z",is_daytime:false,temperature:3}
];
assert.deepEqual(dailyRows(periods,Date.parse("2026-01-02T12:00:00Z"),"Europe/Copenhagen",true),[
 {...periods[0],templow:3}
]);


const {weatherMeasure,displayMeasure}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.deepEqual(weatherMeasure("temperature",0,"°C","°F"),{value:32,unit:"°F"});
assert.deepEqual(weatherMeasure("wind",36,"km/h","m/s"),{value:10,unit:"m/s"});
assert.deepEqual(weatherMeasure("rain",25.4,"mm","in"),{value:1,unit:"in"});
assert.deepEqual(weatherMeasure("pressure",1,"inHg","hPa"),{value:33.8638866667,unit:"hPa"});
assert.deepEqual(weatherMeasure("wind",8,"unknown","m/s"),{value:8,unit:"unknown"});
assert.deepEqual(weatherMeasure("temperature",null,"°C","°F"),{value:null,unit:"°C"});

assert.deepEqual(weatherMeasure("visibility",2.5,"km","m"),{value:2500,unit:"m"});
assert.equal(displayMeasure("wind",10,"m/s","km/h"),"36 km/t");
assert.equal(displayMeasure("rain",1,"mm","m"),"0.001 m");
assert.equal(displayMeasure("rain",15,"mm","cm"),"1.5 cm");
assert.equal(displayMeasure("pressure",1013,"hPa","kPa"),"101.3 kPa");
assert.equal(displayMeasure("visibility",null,"km","m"),"—");

const {weatherTime}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(weatherTime("2026-07-01T12:00:00Z","Europe/Copenhagen"),weatherTime("2026-07-01T14:00:00Z","UTC"));
assert.equal(advice([{temperature:10}],{}).find(x=>x[0]==="Bilruder")[1],"Ukendt");
assert.equal(advice([],{}).find(x=>x[0]==="Nedbør")[1],"Ingen nedbørsdata");

const {localAlerts}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const alerts=localAlerts([{title:"Local",bounds:[55,10,56,12]},{title:"Other",bounds:[57,10,58,12]},{title:"Unknown"},{title:"Expired",bounds:[55,10,56,12],expires:"2020-01-01"}],55.7,11.1,Date.parse("2026-01-01"));
assert.deepEqual(alerts.local.map(a=>a.title),["Local"]);
assert.deepEqual(alerts.unknown.map(a=>a.title),["Unknown"]);

const {alertGeometry}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const outer=[[10,55],[12,55],[12,57],[10,57],[10,55]],hole=[[10.5,55.5],[11.5,55.5],[11.5,56.5],[10.5,56.5],[10.5,55.5]];
const geometry={type:"Polygon",coordinates:[outer,hole]};
assert.equal(alertGeometry(geometry,55.2,11),true);
assert.equal(alertGeometry(geometry,56,11),false);
assert.equal(alertGeometry(geometry,55,11),true);
assert.equal(alertGeometry(geometry,58,11),false);
assert.equal(alertGeometry({type:"MultiPolygon",coordinates:[[outer]]},56,11),true);
assert.equal(alertGeometry({type:"Polygon",coordinates:[[]]},56,11),null);
assert.equal(localAlerts([{geometry}],55.2,11).local.length,1);

const {WeatherCache}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
let clock=0,calls=0;
const cache=new WeatherCache(()=>clock);
const loader=async()=>{calls++;return [42]};
const both=await Promise.all([cache.get("wind",1000,loader),cache.get("wind",1000,loader)]);
assert.equal(calls,1);
assert.deepEqual(both,[{data:[42],stale:false},{data:[42],stale:false}]);
clock=1001;
const fail=async()=>{calls++;throw Error("offline")};
assert.deepEqual(await cache.get("wind",1000,fail),{data:[42],stale:true});
assert.deepEqual(await cache.get("wind",1000,loader),{data:[42],stale:true});
assert.equal(calls,2);
clock+=60000;
assert.deepEqual(await cache.get("wind",1000,loader),{data:[42],stale:false});
assert.equal(calls,3);
assert.deepEqual(await cache.get("other",1000,fail),{data:undefined,stale:true});
for(let i=0;i<30;i++)await cache.get("key"+i,1000,loader);
assert.ok(cache.entries.size<=24);

const units={temperature_unit:"°C",wind_speed_unit:"km/h"};
const activityRows=Array.from({length:3},(_,i)=>({datetime:new Date(Date.UTC(2026,0,1,10+i)).toISOString(),temperature:15,wind_speed:10,humidity:60,precipitation:0,precipitation_probability:10}));
const recommendation=(rows,label)=>advice(rows,units).find(x=>x[0]===label)[1];
assert.match(recommendation(activityRows,"Vasketøj"),/3 timer/);
assert.equal(recommendation(activityRows.slice(0,2),"Vasketøj"),"Usikkert tørrevejr");
assert.equal(recommendation([activityRows[0],activityRows[2]],"Gåtur"),"Intet sikkert vindue fundet");
assert.equal(recommendation(activityRows.map(r=>({...r,condition:"lightning"})),"Gåtur"),"Intet sikkert vindue fundet");
assert.match(recommendation(activityRows.map(r=>({...r,precipitation_probability:80})),"Nedbør"),/Nedbørsrisiko/);

const {graphSegments}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const chartRows=[{datetime:"2026-01-01T00:00:00Z",v:2},{datetime:"2026-01-01T01:00:00Z",v:null},{datetime:"2026-01-01T04:00:00Z",v:2}];
assert.deepEqual(graphSegments(chartRows,"v"),[[[12,50]],[[588,50]]]);
assert.equal(graphSegments(chartRows.map(r=>({...r,v:2})),"v")[0][1][0],156);

assert.equal(localAlerts([{expires:"invalid",geometry}],55.2,11).local.length,0);
assert.equal(localAlerts([{effective:"invalid"}],55.2,11).unknown.length,0);
assert.equal(advice([{datetime:"2026-01-01T00:00:00Z",temperature:null}],{temperature_unit:"°F"}).find(x=>x[0]==="Bilruder")[1],"Ukendt");

const {dmiObservation}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
const nowDmi=Date.parse("2026-01-01T12:00:00Z");
const measurement=(value,parameterId="wind_speed",observed="2026-01-01T11:50:00Z",coordinates=[11,55])=>({geometry:{type:"Point",coordinates},properties:{value,parameterId,observed,stationId:"test"}});
const observations=(...features)=>({type:"FeatureCollection",features});
assert.equal(dmiObservation(observations(measurement(5),measurement(-1),measurement(15,"wind_speed","2026-01-01T10:00:00Z")),55,11,nowDmi,"wind_speed").value,5);
assert.equal(dmiObservation(observations(measurement(120,"humidity")),55,11,nowDmi,"humidity"),null);
assert.equal(dmiObservation(observations(measurement(-.1,"precip_past1h")),55,11,nowDmi,"precip_past1h").value,-.1);
assert.equal(dmiObservation(observations(measurement(5,"wind_speed","2026-01-01T11:50:00Z",[15,55])),55,11,nowDmi,"wind_speed"),null);

const {windDirection}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
assert.equal(weatherMeasure("temperature",0,"°C","K").value,273.15);
assert.equal(weatherMeasure("temperature",273.15,"K","°F").value,32);
assert.equal(windDirection(90,"compass"),"Ø");
assert.equal(windDirection("WNW","degrees"),"292.5°");
assert.equal(windDirection(null,"compass"),"—");
assert.match(weatherTime("2026-07-01T12:00:00Z","Europe/Copenhagen","12"),/PM/i);

const {WeatherEngine}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));
let requestCount=0;
const forecastContext={
 id:"weather.missing",el:{isConnected:true},hass:{states:{},callWS(){requestCount++;}}
};
await WeatherEngine.prototype.load.call(forecastContext);
forecastContext.hass.states["weather.missing"]={state:"unavailable"};
await WeatherEngine.prototype.load.call(forecastContext);
assert.equal(requestCount,0);
