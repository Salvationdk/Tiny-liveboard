import {timeoutSignal} from "./compat.js?v=0.1.32";
export const weatherCatalog=["sunny","clear-night","partlycloudy","partlycloudy-night","cloudy","rainy","pouring","snowy","snowy-rainy","lightning","lightning-rainy","fog","windy","windy-variant","hail","exceptional","drizzle","showers","showers-night","freezing-rain","heavy-snow","snow-showers","snow-showers-night","sleet","mist","haze","smoke","dust","sandstorm","storm","hurricane","tornado","frost","ice","heat","cold","sunrise","sunset","moon-new","moon-waxing","moon-quarter","moon-full","moon-waning","humidity","uv","pollen","pressure","visibility","flood","warning"];
function catalogArt(condition,night){
 const svg=baseWeatherArt("unknown");svg.replaceChildren();
 const add=(tag,a)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);svg.append(e);return e};
 const path=(d,stroke="#c0e8ff",fill="none",cls="")=>add("path",{d,stroke,fill,"stroke-width":4,"stroke-linecap":"round","stroke-linejoin":"round",class:cls});
 const circle=(cx,cy,r,fill)=>add("circle",{cx,cy,r,fill});
 const sun=(x=90,y=55)=>{circle(x,y,23,"#ffcc73");for(let i=0;i<8;i++){const a=i*Math.PI/4;path("M"+(x+30*Math.cos(a))+" "+(y+30*Math.sin(a))+"L"+(x+39*Math.cos(a))+" "+(y+39*Math.sin(a)),"#ffd78a","none","wx-ray")}};
 const moon=(phase)=>{circle(90,60,36,"#526780");if(phase==="moon-full")circle(90,60,34,"#e0e8ff");else if(phase==="moon-quarter")path("M90 24 A36 36 0 0 1 90 96Z","#e0e8ff","#e0e8ff");else if(phase!=="moon-new")path(phase==="moon-waning"?"M90 24 A36 36 0 0 0 90 96 Q62 60 90 24":"M90 24 A36 36 0 0 1 90 96 Q118 60 90 24","#e0e8ff","#e0e8ff")};
 const flake=(x,y,r)=>{for(let i=0;i<3;i++){const a=i*Math.PI/3;path("M"+(x-r*Math.cos(a))+" "+(y-r*Math.sin(a))+"L"+(x+r*Math.cos(a))+" "+(y+r*Math.sin(a)),"#b8e8ff","none","wx-flake")}};
 const wave=(y)=>path("M20 "+y+" Q35 "+(y-12)+" 50 "+y+" T80 "+y+" T110 "+y+" T140 "+y+" T170 "+y,"#77d9ff","none","wx-wind");
 const mapped={drizzle:"rainy",showers:"rainy","showers-night":"rainy","freezing-rain":"snowy-rainy","heavy-snow":"snowy","snow-showers":"snowy","snow-showers-night":"snowy",sleet:"snowy-rainy",mist:"fog",haze:"fog",smoke:"fog",dust:"fog",sandstorm:"windy",storm:"lightning-rainy"};
 if(condition==="partlycloudy-night")return baseWeatherArt("partlycloudy",true);
 if(Object.hasOwn(mapped,condition)){const b=baseWeatherArt(mapped[condition],night);for(const e of [...b.children])svg.append(e);if(condition.endsWith("-night")){path("M25 8 A17 17 0 1 0 44 30 Q24 30 25 8","#e0e8ff","#e0e8ff")}if(["heavy-snow","freezing-rain","sleet"].includes(condition))flake(155,108,9);if(["dust","sandstorm","smoke","haze","mist"].includes(condition)){for(let i=0;i<5;i++)circle(25+i*30,20+i%2*8,3,["dust","sandstorm"].includes(condition)?"#d7a66b":"#b0b8c0")}if(condition==="drizzle")for(const e of svg.querySelectorAll(".wx-drop"))e.setAttribute("stroke-width","2");if(condition==="storm")path("M15 20 H65 Q80 20 75 10","#77d9ff","none","wx-wind");return svg}
 if(Object.hasOwn(conditions,condition))return baseWeatherArt(condition,night);
 if(String(condition||"").startsWith("moon-"))moon(condition);
 else if(["sunrise","sunset"].includes(condition)){sun(90,64);path("M20 90 H160 M20 103 H160");path(condition==="sunrise"?"M145 60 V25 L133 37 M145 25 L157 37":"M145 25 V60 L133 48 M145 60 L157 48","#ffcc73")}
 else if(condition==="frost")flake(90,65,42);
 else if(condition==="ice")path("M90 15 L140 48 L130 100 L90 118 L40 90 L35 45Z M90 15 V118 M35 45 L140 48 L40 90 L130 100","#b8e8ff","#526780");
 else if(["heat","cold"].includes(condition)){path("M78 78 V25 Q90 8 102 25 V78 A22 22 0 1 1 78 78Z");circle(90,94,13,condition==="heat"?"#ff795c":"#77d9ff");path("M90 94 V"+(condition==="heat"?30:65),condition==="heat"?"#ff795c":"#77d9ff")}
 else if(condition==="humidity")path("M90 12 Q40 73 52 94 A42 42 0 0 0 128 94 Q140 73 90 12Z","#77d9ff","#4298df");
 else if(condition==="uv"){sun();path("M65 100 L90 112 L115 100 M65 112 L90 124 L115 112","#ffcc73")}
 else if(condition==="pollen"){circle(90,65,22,"#ffcc73");for(let i=0;i<8;i++){const a=i*Math.PI/4;circle(90+35*Math.cos(a),65+35*Math.sin(a),9,"#d6a4f5")}}
 else if(condition==="pressure"){circle(90,65,48,"#526780");path("M50 65 A40 40 0 0 1 130 65 M90 65 L116 38");circle(90,65,6,"#ffcc73")}
 else if(condition==="visibility"){path("M15 65 Q90 -15 165 65 Q90 145 15 65Z");circle(90,65,25,"#77d9ff");circle(90,65,12,"#526780")}
 else if(condition==="flood"){path("M45 65 V32 L90 8 L135 32 V65","#e0e8ff");wave(75);wave(95);wave(115)}
 else if(["hurricane","tornado"].includes(condition)){for(let i=0;i<5;i++){const w=condition==="tornado"?65-i*12:20+i*10;path("M"+(90-w)+" "+(20+i*20)+" Q90 "+(5+i*20)+" "+(90+w)+" "+(20+i*20),"#77d9ff","none","wx-wind")}}
 else {path("M90 12 L155 112 H25Z","#ffcc73");path("M90 45 V77","#ffcc73");circle(90,94,5,"#ffcc73")}
 return svg;
}
export function weatherArt(condition,isNight=false,cfg={}){const svg=catalogArt(condition,isNight),pack=cfg.weatherIcons||"apple";const palette={apple:null,line:["#dce8f5","#dce8f5"],glass:["#d9edff","#a6d8ff"],flat:["#ffba20","#79b8ed"],neon:["#fff000","#00dfff"],mono:["#dddddd","#dddddd"],tiny:["#c084fc","#00e5ff"]}[pack];for(const el of svg.children){if(palette){const fill=el.getAttribute("fill"),stroke=el.getAttribute("stroke"),color=/^(#ff|#ffe)/i.test(fill||stroke||"")?palette[0]:palette[1];if(fill&&fill!=="none"&&fill!=="currentColor"){el.setAttribute("fill",["line","neon","tiny"].includes(pack)?"none":color);if(["line","neon","tiny"].includes(pack)){el.setAttribute("stroke",color);el.setAttribute("stroke-width","2.5")}}if(stroke)el.setAttribute("stroke",color);if(pack==="glass")el.setAttribute("opacity",".7")}if(cfg.weatherAnimation==="no")el.style.setProperty("animation","none","important");else if(el.getAttribute("class")){const speed=Math.max(.25,Math.min(3,Number(cfg.weatherSpeedFactor)||({slow:.5,fast:2}[cfg.weatherAnimationSpeed]||1)));const durations={"wx-ray":28,"wx-cloud":6,"wx-drop":1,"wx-flake":3,"wx-flash":5,"wx-star":3,"wx-wind":3};const duration=durations[el.getAttribute("class")];if(duration)el.style.animationDuration=(duration/speed)+"s"}}if(["neon","tiny"].includes(pack))svg.style.filter="drop-shadow(0 0 4px "+palette[1]+")";const scale=Math.max(.5,Math.min(2,Number(cfg.weatherIconSize||100)/100||1));svg.style.setProperty("--wx-scale",String(scale));svg.style.width="100%";svg.style.maxWidth="100%";svg.style.height="auto";return svg}
export const dmiParameters={temp_dry:["Temperatur","°C",-90,65],humidity:["Luftfugtighed","%",0,100],wind_speed:["Vind","m/s",0,100],wind_dir:["Vindretning","°",0,360],wind_max:["Vindstød","m/s",0,150],pressure_at_sea:["Lufttryk","hPa",800,1100],precip_past1h:["Nedbør sidste time","mm",-.1,300]};
export function dmiObservation(data,lat,lon,now=Date.now(),parameter="temp_dry"){
 const spec=dmiParameters[parameter];if(!spec||!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 if(data?.type!=="FeatureCollection"||!Array.isArray(data.features))throw Error("Invalid DMI response");
 let best=null;
 for(const f of data.features){const p=f?.properties,c=f?.geometry?.coordinates;if(f?.geometry?.type!=="Point"||!Array.isArray(c)||c.length!==2||!c.every(Number.isFinite)||Math.abs(c[0])>180||Math.abs(c[1])>90||p?.parameterId!==parameter||!Number.isFinite(p.value)||p.value<spec[2]||p.value>spec[3])continue;
 const t=Date.parse(p.observed);if(!Number.isFinite(t)||t>now+60000||now-t>3600000)continue;
 const d=Math.hypot((c[0]-lon)*Math.cos(lat*Math.PI/180),c[1]-lat)*111.2;if(d>50)continue;
 if(!best||d<best.distance||d===best.distance&&t>best.time)best={value:p.value,station:String(p.stationId||""),observed:p.observed,time:t,distance:d};
 }return best;
}
export class WeatherCache {
 constructor(clock=Date.now){this.clock=clock;this.entries=new Map()}
 async get(key,ttl,loader){let e=this.entries.get(key);if(!e){e={};this.entries.set(key,e)}const now=this.clock();if(e.pending)return e.pending;if(e.data!==undefined&&now-e.success<ttl)return {data:e.data,stale:false};if(e.failed!==undefined&&now-e.failed<60000)return {data:e.data,stale:true};e.pending=Promise.resolve().then(loader).then(data=>{e.data=data;e.success=this.clock();delete e.failed;return {data,stale:false}}).catch(()=>{e.failed=this.clock();return {data:e.data,stale:true}}).finally(()=>{delete e.pending;for(const [k,v] of this.entries){if(this.entries.size<=24)break;if(!v.pending&&k!==key)this.entries.delete(k)}});return e.pending}
}
export function warningMap(items,lat,lon,external=false){const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 320 220");svg.setAttribute("role","img");svg.setAttribute("aria-label","Skematisk geografisk varslingskort");svg.style.cssText="width:100%;max-height:240px;background:#10283d;border-radius:8px";const add=(tag,attrs)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);svg.append(el);return el};const areas=[];for(const a of items.slice(0,50)){const endRaw=a.expires||a.ends,startRaw=a.effective||a.starts,end=Date.parse(endRaw),start=Date.parse(startRaw);if(endRaw&&!Number.isFinite(end)||startRaw&&!Number.isFinite(start))continue;if(Number.isFinite(end)&&end<=Date.now()||Number.isFinite(start)&&start>Date.now())continue;const g=a.geometry;if(alertGeometry(g,lat,lon)===null)continue;areas.push({a,polys:g.type==="Polygon"?[g.coordinates]:g.coordinates})}if(!areas.length)return null;let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;const include=p=>{minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1])};for(const {polys} of areas)for(const poly of polys)for(const ring of poly)for(const p of ring)include(p);if(Number.isFinite(lat)&&Number.isFinite(lon))include([lon,lat]);const nw=tilePosition(Math.min(85.0511,maxY),minX,0),se=tilePosition(Math.max(-85.0511,minY),maxX,0),mx=(nw.x+se.x)/2,my=(nw.y+se.y)/2,scale=Math.min(290/Math.max(.00001,se.x-nw.x),190/Math.max(.00001,se.y-nw.y)),project=p=>{const t=tilePosition(Math.max(-85.0511,Math.min(85.0511,p[1])),p[0],0);return [160+(t.x-mx)*scale,110+(t.y-my)*scale]};for(let i=1;i<5;i++)add("path",{d:"M"+(i*64)+" 0V220 M0 "+(i*44)+"H320",stroke:"#ffffff18","stroke-width":1,fill:"none"});if(external){const z=Math.max(0,Math.min(12,Math.floor(Math.log2(scale/256)))),n=2**z,size=scale/n,left=160-mx*scale,top=110-my*scale;for(let x=Math.max(0,Math.floor(-left/size));x<Math.min(n,Math.ceil((320-left)/size));x++)for(let y=Math.max(0,Math.floor(-top/size));y<Math.min(n,Math.ceil((220-top)/size));y++){const img=add("image",{x:left+x*size,y:top+y*size,width:size,height:size,opacity:.8,href:"https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png"});img.addEventListener("error",()=>img.remove(),{once:true})}}for(const {a,polys} of areas){const color={Minor:"#8bc985",Moderate:"#f3d34a",Severe:"#ff9b49",Extreme:"#ff6565"}[a.severity]||"#a5bdd4";for(const p of polys)add("path",{d:p.map(r=>"M"+r.map(v=>project(v).join(",")).join("L")+"Z").join(" "),fill:color,"fill-opacity":.25,stroke:color,"fill-rule":"evenodd"})}if(Number.isFinite(lat)&&Number.isFinite(lon)){const [cx,cy]=project([lon,lat]);add("circle",{cx,cy,r:5,fill:"white",stroke:"#07111e","stroke-width":2})}return svg}
export function alertGeometry(g,lat,lon){
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;
 const polygons=g?.type==="Polygon"?[g.coordinates]:g?.type==="MultiPolygon"?g.coordinates:null;
 if(!Array.isArray(polygons)||!polygons.length)return null;
 const valid=p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90;
 const ring=r=>{if(!Array.isArray(r)||r.length<4||!r.every(valid)||r[0][0]!==r[r.length-1][0]||r[0][1]!==r[r.length-1][1])return null;
 let inside=false;for(let i=1;i<r.length;i++){const [x,y]=r[i-1],[u,v]=r[i];if(Math.abs(x-u)>180)return null;const cross=(lon-x)*(v-y)-(lat-y)*(u-x);if(Math.abs(cross)<1e-10&&lon>=Math.min(x,u)&&lon<=Math.max(x,u)&&lat>=Math.min(y,v)&&lat<=Math.max(y,v))return 2;if((y>lat)!==(v>lat)&&lon<(u-x)*(lat-y)/(v-y)+x)inside=!inside}return inside?1:0};
 let hit=false;for(const p of polygons){if(!Array.isArray(p)||!p.length)return null;const results=p.map(ring);if(results.includes(null))return null;if(results.includes(2)||results[0]===1&&!results.slice(1).includes(1))hit=true}return hit;
}
export function localAlerts(items,lat,lon,now=Date.now()){const local=[],unknown=[];for(const a of Array.isArray(items)?items:[]){if(!a||typeof a!=="object")continue;const end=Date.parse(a.expires||a.ends),start=Date.parse(a.effective||a.starts);if((a.expires||a.ends)&&!Number.isFinite(end)||(a.effective||a.starts)&&!Number.isFinite(start)||Number.isFinite(end)&&end<=now||Number.isFinite(start)&&start>now)continue;if(a.geometry){const hit=alertGeometry(a.geometry,lat,lon);if(hit===null)unknown.push(a);else if(hit)local.push(a);continue}const b=a.bounds;if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||!Number.isFinite(lat)||!Number.isFinite(lon)||b[0]<-90||b[2]>90||b[0]>b[2]||Math.abs(b[1])>180||Math.abs(b[3])>180){unknown.push(a);continue}if(lat>=b[0]&&lat<=b[2]&&(b[1]<=b[3]?lon>=b[1]&&lon<=b[3]:lon>=b[1]||lon<=b[3]))local.push(a)}return {local,unknown}}
export function solar(date,lat,lon){if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return null;const day=Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,0))/86400000),g=2*Math.PI/365*(day-1),eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g),rad=lat*Math.PI/180,c=(Math.cos(90.833*Math.PI/180)-Math.sin(rad)*Math.sin(dec))/(Math.cos(rad)*Math.cos(dec)),noon=720-4*lon-eq,base=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate());if(Math.abs(c)>1)return {polar:c>1?"Polarnat":"Midnatssol"};const delta=4*Math.acos(c)*180/Math.PI;return {rise:new Date(base+(noon-delta)*60000).toISOString(),set:new Date(base+(noon+delta)*60000).toISOString(),minutes:2*delta}}
export function tilePosition(lat,lon,z){const n=2**z;return {x:(lon+180)/360*n,y:(1-Math.asinh(Math.tan(Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180))/Math.PI)/2*n}}
export function moon(date=new Date()){const cycle=29.530588853,age=((date.getTime()-Date.UTC(2000,0,6,18,14))/86400000%cycle+cycle)%cycle;return {age,illumination:Math.round(50*(1-Math.cos(age/cycle*2*Math.PI))),phase:["Nymåne","Tiltagende segl","Første kvarter","Tiltagende måne","Fuldmåne","Aftagende måne","Sidste kvarter","Aftagende segl"][Math.round(age/cycle*8)%8]}}
export function advice(rows,attrs={},zone="UTC",format=""){
 const n=x=>typeof x==="number"&&Number.isFinite(x),temp=x=>!n(x)?NaN:attrs.temperature_unit==="°F"?(x-32)*5/9:attrs.temperature_unit==="°C"?x:NaN,wind=x=>!n(x)?NaN:({"km/h":x/3.6,"m/s":x,"mph":x*.44704,"kn":x*.514444}[attrs.wind_speed_unit]);
 const hours=(Array.isArray(rows)?rows:[]).filter(r=>r&&Number.isFinite(Date.parse(r.datetime))).sort((a,b)=>Date.parse(a.datetime)-Date.parse(b.datetime)).slice(0,24),at=r=>weatherTime(r.datetime,zone,format);
 const hazardous=r=>["lightning","lightning-rainy","hail","pouring","snowy-rainy","snowy"].includes(r.condition);
 const dry=r=>!hazardous(r)&&n(r.precipitation_probability)&&r.precipitation_probability>=0&&r.precipitation_probability<=20&&r.precipitation===0;
 const good=r=>dry(r)&&n(r.wind_speed)&&wind(r.wind_speed)>=0&&wind(r.wind_speed)<8&&n(r.temperature)&&temp(r.temperature)>=5&&(!n(r.wind_gust_speed)||wind(r.wind_gust_speed)<15);
 const window=(predicate,length)=>hours.find((r,i)=>hours.slice(i,i+length).length===length&&hours.slice(i,i+length).every((v,j)=>predicate(v)&&Date.parse(v.datetime)-Date.parse(r.datetime)===j*3600000));
 const walk=window(good,2),laundry=window(r=>good(r)&&temp(r.temperature)>=12&&n(r.humidity)&&r.humidity>=0&&r.humidity<75,3),garden=window(r=>good(r)&&temp(r.temperature)>=10,2);
 const rain=hours.find(r=>n(r.precipitation)&&r.precipitation>0),risk=hours.find(r=>n(r.precipitation_probability)&&r.precipitation_probability>=50),temps=hours.map(r=>temp(r.temperature)).filter(n),min=temps.length?Math.min(...temps):null;
 const gust=hours.find(r=>n(r.wind_gust_speed)&&wind(r.wind_gust_speed)>=15),storm=hours.find(hazardous);
 return [["Gåtur",walk?"Muligt fra "+at(walk)+" (2 timer)":"Intet sikkert vindue fundet"],["Vasketøj",laundry?"Muligt fra "+at(laundry)+" (3 timer)":"Usikkert tørrevejr"],["Nedbør",rain?"Prognose fra "+at(rain):risk?"Nedbørsrisiko fra "+at(risk):hours.some(r=>n(r.precipitation))?"Ingen start påvist":"Ingen nedbørsdata"],["Bilruder",min===null?"Ukendt":min<=3?"Mulig frost":"Ingen temperaturindikation"],["Glatte veje",min===null?"Ukendt":min<=2?"Mulig risiko – tjek vejforhold":"Ingen temperaturindikation"],["Grill og have",garden?"Muligt fra "+at(garden):"Usikre forhold"],["UV-beskyttelse",n(attrs.uv_index)?attrs.uv_index>=3?"Solbeskyttelse anbefales":"Lavt aktuelt UV-indeks":"Ingen UV-data"],["Vindstød",gust?"Kraftige vindstød mulige fra "+at(gust):hours.some(r=>n(r.wind_gust_speed)&&n(wind(r.wind_gust_speed)))?"Ingen kraftige vindstød påvist i tilgængelige data":"Ingen vindstødsdata"],["Beklædning",min===null?"Ukendt":min<5?"Varmt tøj":min<15?"Jakke eller lag":"Lettere tøj"],["Udsat vejr",storm?"Udsat vejr muligt fra "+at(storm):"Ingen udsatte forhold påvist i tilgængelige data"]]
}
const conditions={sunny:["☀","Solrigt"],"clear-night":["☾","Klart"],cloudy:["☁","Overskyet"],partlycloudy:["⛅","Delvist skyet"],rainy:["🌧","Regn"],pouring:["🌧","Kraftig regn"],snowy:["❄","Sne"],"snowy-rainy":["🌨","Slud"],lightning:["⚡","Torden"],"lightning-rainy":["⛈","Torden og regn"],fog:["≋","Tåge"],windy:["≋","Blæst"],"windy-variant":["≋","Blæst"],hail:["🌨","Hagl"]};
const finite=x=>typeof x==="number"&&Number.isFinite(x);
export function forecastRows(rows,now=Date.now()){const valid=(Array.isArray(rows)?rows:[]).filter(x=>x&&Number.isFinite(Date.parse(x.datetime))&&Date.parse(x.datetime)>=now-3600000);return [...new Map(valid.map(x=>[Date.parse(x.datetime),x])).values()].sort((a,b)=>Date.parse(a.datetime)-Date.parse(b.datetime))}
export function dailyRows(rows,now=Date.now(),zone="UTC",split=false){
 let formatter;
 try{formatter=new Intl.DateTimeFormat("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"})}
 catch{formatter=new Intl.DateTimeFormat("sv-SE",{timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit"})}
 const day=t=>formatter.format(t),today=day(new Date(now)),days=new Map();
 for(const row of forecastRows(rows,now-172800000)){
  const key=day(new Date(row.datetime));
  if(key<today)continue;
  if(!days.has(key))days.set(key,{});
  const group=days.get(key);
  if(split&&row.is_daytime===false)group.night??=row;
  else group.day??=row;
 }
 return [...days.values()].map(({day,night})=>{
  if(!day)return {...night,temperature:undefined,templow:night.temperature};
  if(night&&finite(night.temperature))return {...day,templow:night.temperature};
  return day;
 });
}
export function graphSegments(rows,key,w=600,h=100){const valid=rows.filter(r=>finite(r?.[key]));if(!valid.length)return [];const min=valid.reduce((v,r)=>Math.min(v,r[key]),Infinity),max=valid.reduce((v,r)=>Math.max(v,r[key]),-Infinity),times=rows.map(r=>Date.parse(r?.datetime)),timed=times.every(Number.isFinite)&&times[times.length-1]>times[0],span=timed?times[times.length-1]-times[0]:Math.max(1,rows.length-1),segments=[];let segment=[];for(let i=0;i<rows.length;i++){if(!finite(rows[i]?.[key])){if(segment.length)segments.push(segment);segment=[];continue}const x=12+(timed?times[i]-times[0]:i)/span*(w-24),y=max===min?h/2:h-12-(rows[i][key]-min)/(max-min)*(h-24);segment.push([x,y])}if(segment.length)segments.push(segment);return segments}
export function graphPoints(rows,key,w=600,h=100){return graphSegments(rows,key,w,h).flat()}
function node(tag,text,cls){const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n}
const windFactors={"m/s":1,"km/h":1/3.6,"mph":.44704,"kn":.514444444};
const unitFactors={
 wind:windFactors,
 rain:{mm:1,cm:10,m:1000,in:25.4},
 visibility:{m:1,km:1000,mi:1609.344,ft:.3048},
 pressure:{Pa:.01,hPa:1,kPa:10,mbar:1,inHg:33.8638866667,mmHg:1.33322387415}
};
export const weatherUnitSettings = [
 ["weatherTemperatureUnit","Temperaturenhed",["°C","°F","K"]],
 ["weatherWindUnit","Vindhastighed",["m/s","km/h","mph","kn"]],
 ["weatherRainUnit","Nedbørsenhed",["mm","cm","m","in"]],
 ["weatherVisibilityUnit","Sigtbarhedsenhed",["m","km","mi","ft"]],
 ["weatherPressureUnit","Lufttryksenhed",["hPa","mbar","kPa","Pa","inHg","mmHg"]],
 ["weatherDirectionUnit","Vindretning",["degrees","compass"]],
 ["weatherTimeFormat","Klokkeslæt i vejret",["24","12"]]
];
export function weatherMeasure(kind,value,source,target){
 if(!finite(value)||!target||source===target)return {value,unit:source||""};
 if(kind==="temperature"&&["°C","°F","K"].includes(source)&&["°C","°F","K"].includes(target)){
  const c=source==="°F"?(value-32)*5/9:source==="K"?value-273.15:value;
  return {value:target==="°F"?c*9/5+32:target==="K"?c+273.15:c,unit:target};
 }
 const factors=unitFactors[kind];
 if(factors&&Object.prototype.hasOwnProperty.call(factors,source)&&Object.prototype.hasOwnProperty.call(factors,target)){
  return {value:value*factors[source]/factors[target],unit:target};
 }
 return {value,unit:source||""};
}
export const weatherUnitLabel = unit => unit==="km/h"?"km/t":unit==="kn"?"knob":unit==="degrees"?"Grader":unit==="compass"?"Kompasretning":unit==="12"||unit==="24"?unit+" timer":unit;

export function displayMeasure(kind,value,source,target){
 const result=weatherMeasure(kind,value,source,target);
 if(!finite(result.value))return "—";
 const unit=weatherUnitLabel(result.unit);
 const digits=kind==="rain"&&result.value!==0&&Math.abs(result.value)<1?4:1;
 const formatted=Number(result.value.toFixed(digits));
 return formatted+(unit&&!unit.startsWith("°")?" ":"")+unit;
}
const compassEN=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
const compassDA=["N","NNØ","NØ","ØNØ","Ø","ØSØ","SØ","SSØ","S","SSV","SV","VSV","V","VNV","NV","NNV"];
export function bearingDegrees(value){
 if(finite(value))return (value%360+360)%360;
 if(typeof value!=="string")return null;
 const name=value.trim().toUpperCase();
 const index=Math.max(compassEN.indexOf(name),compassDA.indexOf(name));
 return index<0?null:index*22.5;
}
export function windDirection(value,format=""){
 const degrees=bearingDegrees(value);
 if(degrees===null)return "—";
 if(format==="compass"||!format&&typeof value==="string")return compassDA[Math.round(degrees/22.5)%16];
 return fmt(degrees,"°");
}
const weatherViewIcons={
 current:"weather-partly-cloudy",hourly:"clock-outline",daily:"calendar-week",rain:"weather-lightning-rainy",
 wind:"weather-windy",alerts:"alert-outline",atmosphere:"weather-fog",sun:"weather-sunset",observations:"map-marker-outline",advice:"flower-pollen-outline"
};
function weatherLabel(label,icon){
 const text=node("small",null,"wx-label");
 if(icon){
  const glyph=node("ha-icon");
  glyph.setAttribute("icon","mdi:"+icon);
  glyph.setAttribute("aria-hidden","true");
  text.append(glyph);
 }
 text.append(document.createTextNode(label));
 return text;
}
const fmt=(v,u="")=>finite(v)?Math.round(v*10)/10+u:"—";
const icon=c=>conditions[c]?.[0]||"·";
function baseWeatherArt(condition,isNight=false){const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 180 130");svg.setAttribute("aria-hidden","true");const add=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e};if(condition==="unknown"||!conditions[condition]){add("text",{x:90,y:70,"text-anchor":"middle",fill:"currentColor","font-size":28}).textContent="—";return svg}if(condition==="windy"||condition==="windy-variant"){for(let i=0;i<3;i++)add("path",{d:"M20 "+(35+i*25)+" H135 Q160 "+(35+i*25)+" 150 "+(20+i*25),stroke:"#c0e8ff","stroke-width":5,fill:"none","stroke-linecap":"round",class:"wx-wind"});return svg}const night=condition==="clear-night",moonCloud=isNight&&condition==="partlycloudy",sun=!moonCloud&&(condition==="sunny"||condition==="partlycloudy"),wet=["rainy","pouring","lightning-rainy","snowy-rainy","hail"].includes(condition);if(night||moonCloud){add("path",{d:"M105 14 A43 43 0 1 0 143 78 A38 38 0 0 1 105 14",fill:"#e0e8ff"});for(const [x,y] of [[35,18],[151,22],[25,85]])add("circle",{cx:x,cy:y,r:2,fill:"white",class:"wx-star"})}if(sun){for(let i=0;i<12;i++){const a=i*Math.PI/6;add("line",{x1:110+Math.cos(a)*34,y1:47+Math.sin(a)*34,x2:110+Math.cos(a)*43,y2:47+Math.sin(a)*43,class:"wx-ray",stroke:"#ffd78a","stroke-width":4,"stroke-linecap":"round"})}add("circle",{cx:110,cy:47,r:27,fill:"#ffcc73"})}if(!night&&condition!=="sunny"){add("path",{d:"M30 87 C8 87 9 57 33 54 C32 27 75 20 87 48 C108 35 137 50 135 67 C159 67 162 94 138 96 H30 Z",fill:"#a5bdd4",opacity:.7});add("path",{d:"M39 91 C17 91 20 66 42 65 C45 38 81 34 94 61 C119 49 143 68 135 88 Q132 101 115 101 H39 Z",fill:"#e9f3ff",class:"wx-cloud"})}if(condition==="fog"){for(let i=0;i<3;i++)add("path",{d:"M25 "+(104+i*9)+" H155",stroke:"#c0d8e8","stroke-width":4,"stroke-linecap":"round",class:"wx-cloud",style:"animation-delay:"+(-i)+"s"});}if(wet&&condition!=="hail")for(let i=0;i<5;i++)add("line",{x1:48+i*19,y1:105,x2:42+i*19,y2:120,stroke:"#77d9ff","stroke-width":4,"stroke-linecap":"round",class:"wx-drop",style:"animation-delay:"+(-i*.17)+"s"});if(["snowy","snowy-rainy","hail"].includes(condition))for(let i=0;i<5;i++)add("circle",{cx:42+i*20,cy:111+(i%2)*8,r:condition==="hail"?4:3,fill:condition==="hail"?"#b8d9f5":"white",class:condition==="hail"?"wx-drop":"wx-flake",style:"animation-delay:"+(-i*.5)+"s"});if(condition?.includes("lightning"))add("path",{d:"M88 88 L72 110 H88 L80 129 L110 101 H93 L104 88 Z",fill:"#ffe08a",class:"wx-flash"});return svg}

export function weatherTime(v,zone="UTC",format=""){if(!v||!Number.isFinite(Date.parse(v)))return "—";const opts={hour:"2-digit",minute:"2-digit",timeZone:zone,...(format==="12"||format==="24"?{hour12:format==="12"}:{})};try{return new Date(v).toLocaleTimeString("da-DK",opts)}catch{return new Date(v).toLocaleTimeString("da-DK",{...opts,timeZone:"UTC"})}}

const externalWeatherCache = new WeatherCache();
const connectionWeatherCaches = new WeakMap();

function connectionWeatherCache(hass) {
 const connection = hass.connection || hass;
 if (!connectionWeatherCaches.has(connection)) connectionWeatherCaches.set(connection, new WeatherCache());
 return connectionWeatherCaches.get(connection);
}

export class WeatherEngine{
 constructor(el,hass,id,cfg={},view=""){
  Object.assign(this,{el,hass,id,cfg,view,hourly:[],daily:[],tab:"overview",focus:false});
  this.externalCache=externalWeatherCache;
  this.forecastStatus={};
  this.render();
 }
 timeFormat(){
  const locale=this.hass.locale?.time_format;
  return this.cfg.weatherTimeFormat||(["12","am_pm"].includes(locale)?"12":locale==="24"?"24":"");
 }
 time(value){
  return weatherTime(value,this.hass.config?.time_zone||"UTC",this.timeFormat());
 }
 timestamp(value){
  if(!value||!Number.isFinite(Date.parse(value)))return "ukendt";
  const zone=this.hass.config?.time_zone||"UTC";
  return new Date(value).toLocaleDateString("da-DK",{timeZone:zone,dateStyle:"short"})+" "+this.time(value);
 }

 dmiCurrent(parent){const box=node("div",null,"wx-metric");parent.append(box);box.append(node("small","DMI · Stationsmåling"));const lat=this.hass.config?.latitude,lon=this.hass.config?.longitude;if(!this.cfg.externalWeather||!Number.isFinite(lat)||!Number.isFinite(lon)||lat<54||lat>58||lon<7||lon>16){box.append(node("small","Home Assistant · DMI ikke aktiv"));return}
 const preferences={temp_dry:["temperature",this.cfg.weatherTemperatureUnit],wind_speed:["wind",this.cfg.weatherWindUnit],
 wind_max:["wind",this.cfg.weatherWindUnit],pressure_at_sea:["pressure",this.cfg.weatherPressureUnit],precip_past1h:["rain",this.cfg.weatherRainUnit]};
 const credit=node("a","Data: DMI · CC BY 4.0");credit.href="https://www.dmi.dk/frie-data";credit.target="_blank";credit.rel="noopener noreferrer";credit.onclick=e=>e.stopPropagation();box.append(credit);
 const y=Math.round(lat*10)/10,x=Math.round(lon*10)/10;
 for(const [parameter,[label,unit]] of Object.entries(dmiParameters)){const value=node("small",label+" · Henter…");box.append(value);const url=new URL("https://opendataapi.dmi.dk/v2/metObs/collections/observation/items");url.search=new URLSearchParams({bbox:[x-.9,y-.55,x+.9,y+.55].join(","),parameterId:parameter,period:"latest-hour",limit:"1000"});
 this.externalCache.get("dmi:"+x+":"+y+":"+parameter,600000,async()=>{const res=await fetch(url,{signal:timeoutSignal(12000),credentials:"omit"});if(!res.ok)throw Error("DMI HTTP "+res.status);const data=await res.json();if(data?.type!=="FeatureCollection"||!Array.isArray(data.features))throw Error("Invalid DMI response");return data}).then(({data,stale})=>{if(!box.isConnected)return;const obs=data?dmiObservation(data,lat,lon,Date.now(),parameter):null;value.textContent=label+" · "+(obs?(parameter==="precip_past1h"&&obs.value===-.1?"Spor af nedbør":displayMeasure(preferences[parameter]?.[0],obs.value,unit,preferences[parameter]?.[1]))+" · station "+obs.station+" · "+Math.round(obs.distance)+" km · "+this.time(obs.observed)+(stale?" · cache":""):"Ingen frisk DMI-måling");});}
box.append(node("small","Målinger kan komme fra forskellige stationer. Prognoser: Home Assistant."));
}
setConfig(cfg){this.cfg=cfg;this.fingerprint=null}
 close(){this.closed=true}
async load(){
 if(this.closed||!this.id||this.loading||!this.el.isConnected)return;
 const state=this.hass.states[this.id];
 if(typeof this.id!=="string"||!this.id.startsWith("weather.")||!state||["unknown","unavailable"].includes(state.state))return;
 const view=this.view, now=Date.now();
 const requested=!view?["hourly","daily"]:view==="daily"?["daily"]:
   ["hourly","wind","rain","advice"].includes(view)?["hourly"]:[];
 const types=requested.filter(type=>now-(this.forecastStatus[type]?.attempt||0)>=60_000);
 if(!types.length)return;
 this.loading=true;
 try{
  const cache=connectionWeatherCache(this.hass), zone=this.hass.config?.time_zone||"UTC";
  await Promise.all(types.map(async type=>{
   const status=this.forecastStatus[type]??={};
   status.attempt=now;
   const features=this.hass.states[this.id]?.attributes?.supported_features;
   // WeatherEntityFeature flags for daily, hourly and twice-daily forecasts.
   const supported=type==="daily"?5:2;
   status.unsupported=Number.isInteger(features)&&!(features&supported);
   if(status.unsupported){status.ok=false;return}
   const forecastType=type==="daily"&&Number.isInteger(features)&&!(features&1)&&(features&4)?"twice_daily":type;
   const {data,stale}=await cache.get("forecast:"+this.id+":"+forecastType,300_000,async()=>{
    const result=await this.hass.callWS({type:"call_service",domain:"weather",service:"get_forecasts",service_data:{type:forecastType},target:{entity_id:this.id},return_response:true});
    const rows=result?.response?.[this.id]?.forecast;
    if(!Array.isArray(rows)||!rows.length)throw Error("Missing forecast");
    return {rows,updated:Date.now()};
   });
   this[type]=type==="daily"?dailyRows(data?.rows,now,zone,forecastType==="twice_daily"):forecastRows(data?.rows,now);
   status.ok=!stale&&this[type].length>0;
   if(this[type].length)status.success=data.updated;
  }));
 }finally{
  this.loading=false;
  if(this.el.isConnected&&!this.closed)this.render();
 }
}

update(hass,focus){
 this.hass=hass;
 const state=hass.states[this.id], sun=hass.states["sun.sun"], alert=hass.states[this.cfg.alertEntity], pollen=hass.states[this.cfg.pollenEntity];
 const fingerprint=JSON.stringify([state?.last_updated,state?.state,state?.attributes,sun?.state,sun?.attributes,
   alert?.last_updated,alert?.state,pollen?.state,Math.floor(Date.now()/60000),focus]);
 if(fingerprint!==this.fingerprint){this.fingerprint=fingerprint;this.focus=focus;this.render()}
 this.load();
}
 pollen(parent){const panel=node("div",null,"wx-metric");panel.append(node("small","Pollenprognose · Open-Meteo / CAMS"));const sourceLink=node("a","Open-Meteo · datakilde");sourceLink.href="https://open-meteo.com/";sourceLink.target="_blank";sourceLink.rel="noopener noreferrer";sourceLink.onclick=e=>e.stopPropagation();panel.append(sourceLink);parent.append(panel);const lat=this.hass.config?.latitude,lon=this.hass.config?.longitude;if(!this.cfg.externalWeather||!finite(lat)||!finite(lon)){panel.append(node("small","Aktivér eksterne vejrdata i Studio"));return}const species={alder_pollen:"El",birch_pollen:"Birk",grass_pollen:"Græs",mugwort_pollen:"Bynke",olive_pollen:"Oliven",ragweed_pollen:"Ambrosie"};const draw=data=>{if(!panel.isConnected)return;const h=data.hourly||{},now=Date.now(),indices=(h.time||[]).map((t,i)=>({i,t:Date.parse(typeof t==="string"&&!/(Z|[+-]\d\d:\d\d)$/.test(t)?t+"Z":t)})).filter(t=>t.t>=now&&t.t<now+86400000).map(t=>t.i);for(const [key,label] of Object.entries(species)){const values=indices.map(i=>h[key]?.[i]).filter(finite);panel.append(node("small",label+": "+(values.length?Math.round(Math.max(...values))+" korn/m³ (maks. næste 24 t)":"Ingen data")))}panel.append(node("small","Modelprognose – ikke lokal måling eller sundhedsvarsel"))};const key=lat.toFixed(1)+","+lon.toFixed(1);const url=new URL("https://air-quality-api.open-meteo.com/v1/air-quality");url.search=new URLSearchParams({latitude:lat.toFixed(1),longitude:lon.toFixed(1),hourly:Object.keys(species).join(","),timezone:"GMT",forecast_days:"3"});this.externalCache.get("pollen:"+key,3600000,async()=>{const r=await fetch(url,{signal:timeoutSignal(10000),credentials:"omit"});if(!r.ok)throw Error("pollen");const data=await r.json();if(!Array.isArray(data.hourly?.time)||!data.hourly.time.length)throw Error("missing pollen");return data}).then(({data,stale})=>{if(!panel.isConnected)return;if(data){draw(data);if(stale)panel.append(node("small","Cachet pollenprognose"))}else panel.append(node("small","Pollenprognose utilgængelig"))})}
 lightning(parent){
 const box=node("div",null,"wx-media");parent.append(box);box.append(node("small","Lyn · DMI · seneste time"));
 const lat=this.hass.config?.latitude,lon=this.hass.config?.longitude;
 if(!this.cfg.externalWeather||!finite(lat)||!finite(lon)){box.append(node("small","Aktivér eksterne vejrdata i Studio og angiv Home Assistants placering."));return}
 const z=7,p=tilePosition(lat,lon,z),x=Math.floor(p.x),y=Math.floor(p.y),map=node("div",null,"wx-map"),base=node("img");base.src="https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png";base.alt="Lynkort";map.append(base);box.append(map,node("small","© OpenStreetMap contributors · DMI"));
 const status=node("small","Henter lyn…");box.append(status);
 const url=new URL("https://opendataapi.dmi.dk/v2/lightningdata/collections/observation/items");url.search=new URLSearchParams({period:"latest-hour",bbox:"4,52,21,60",limit:"1000",sortorder:"observed,DESC"});
 this.externalCache.get("lightning",60000,async()=>{const r=await fetch(url,{signal:timeoutSignal(10000),credentials:"omit"});if(!r.ok)throw Error("lightning");return lightningPoints(await r.json())}).then(({data,stale})=>{if(!box.isConnected)return;if(!data){status.textContent="Lyndata utilgængelige";return}let count=0;for(const strike of data){const q=tilePosition(strike.lat,strike.lon,z);if(q.x<x||q.x>=x+1||q.y<y||q.y>=y+1)continue;const dot=node("span","⚡","wx-location");dot.style.left=(q.x-x)*100+"%";dot.style.top=(q.y-y)*100+"%";map.append(dot);count++}status.textContent=count+" registreringer på kortet"+(stale?" · cache":"")+" · maks. 1000 i datasættet"});
 }
 windMap(parent){const box=node("div",null,"wx-media");parent.append(box);box.append(node("small","Regional vind · DMI observationer / Open-Meteo prognose"));const lat=this.hass.config?.latitude,lon=this.hass.config?.longitude;if(!this.cfg.externalWeather||!finite(lat)||!finite(lon)){box.append(node("small","Aktivér eksterne vejrkort i Studio"));return}const z=7,pos=tilePosition(lat,lon,z),x=Math.floor(pos.x),y=Math.floor(pos.y),map=node("div",null,"wx-map"),base=node("img");base.alt="Regionalt kort";base.src="https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png";map.append(base);box.append(map);const credit=node("a","© OpenStreetMap contributors · DMI · Open-Meteo");credit.href="https://www.openstreetmap.org/copyright";credit.target="_blank";credit.rel="noopener noreferrer";credit.onclick=e=>e.stopPropagation();box.append(credit);const status=node("small","Henter regionale vinddata…");box.append(status);const points=[];for(let j=0;j<3;j++)for(let i=0;i<3;i++){const px=x+(i+.5)/3,py=y+(j+.5)/3;points.push({lat:Math.atan(Math.sinh(Math.PI*(1-2*py/2**z)))*180/Math.PI,lon:px/2**z*360-180,i,j})}const draw=rows=>{if(!box.isConnected)return;let count=0;rows.forEach((r,k)=>{const speed=r?.current?.wind_speed_10m,dir=r?.current?.wind_direction_10m;if(!finite(speed)||speed<0||!finite(dir)||dir<0||dir>360)return;count++;const p=points[k],arrow=node("span",null,"wx-windpoint");arrow.style.left=(p.i+.5)/3*100+"%";arrow.style.top=(p.j+.5)/3*100+"%";const glyph=node("span","↑");glyph.style.transform="rotate("+(dir+180)+"deg)";glyph.style.setProperty("--wind-duration",Math.max(.5,3-speed/30)+"s");const flow=node("span",null,"wx-flow");flow.style.transform="rotate("+(dir+180)+"deg)";for(let j=0;j<3;j++){const dot=node("i");dot.style.animationDelay=(-j*.6)+"s";dot.style.animationDuration=Math.max(.6,3-speed/30)+"s";flow.append(dot)}arrow.append(flow,glyph,node("small",displayMeasure("wind",speed,"km/h",this.cfg.weatherWindUnit)+" · "+windDirection(dir,this.cfg.weatherDirectionUnit)+(finite(r.current.wind_gusts_10m)?" · stød "+displayMeasure("wind",r.current.wind_gusts_10m,"km/h",this.cfg.weatherWindUnit):"")+(r.source==="DMI"?" · DMI":"")));map.append(arrow)});status.textContent=count?count+"/9 vindpunkter · "+rows.filter(r=>r?.source==="DMI").length+" punkter med nærmeste DMI-station · pil viser vindens bevægelse":"Vinddata utilgængelige"};const key=x+":"+y;const url=new URL("https://api.open-meteo.com/v1/forecast");url.search=new URLSearchParams({latitude:points.map(p=>p.lat.toFixed(3)).join(","),longitude:points.map(p=>p.lon.toFixed(3)).join(","),current:"wind_speed_10m,wind_direction_10m,wind_gusts_10m",wind_speed_unit:"kmh"});this.externalCache.get("wind:"+key,600000,async()=>{const params=["wind_speed","wind_dir","wind_max"],bounds=[Math.min(...points.map(p=>p.lon))-.8,Math.min(...points.map(p=>p.lat))-.5,Math.max(...points.map(p=>p.lon))+.8,Math.max(...points.map(p=>p.lat))+.5];const observations=await Promise.all(params.map(async parameter=>{try{const u=new URL("https://opendataapi.dmi.dk/v2/metObs/collections/observation/items");u.search=new URLSearchParams({parameterId:parameter,bbox:bounds.join(","),period:"latest-hour",limit:"1000"});const res=await fetch(u,{signal:timeoutSignal(10000),credentials:"omit"});if(!res.ok)return null;return await res.json()}catch{return null}}));const rows=points.map(p=>{try{const values=observations.map((d,i)=>d?dmiObservation(d,p.lat,p.lon,Date.now(),params[i]):null);return observedWind(...values)}catch{return null}});if(rows.some(r=>!r)){try{const res=await fetch(url,{signal:timeoutSignal(10000),credentials:"omit"});if(res.ok){const fallback=await res.json();if(Array.isArray(fallback)&&fallback.length===points.length)for(let i=0;i<rows.length;i++)if(!rows[i])rows[i]=fallback[i]}}catch{}}if(!rows.some(r=>finite(r?.current?.wind_speed_10m)&&finite(r?.current?.wind_direction_10m)))throw Error("wind");return rows}).then(({data,stale})=>{if(!box.isConnected)return;if(data){draw(data);if(stale)status.textContent+=" · cachet"}else status.textContent="Regional vindprognose utilgængelig"})}
 windTimeline(parent,unit){const box=node("div",null,"wx-chart");box.append(node("small","Vindretning · kommende timer"));const strip=node("div",null,"wx-hours");for(const r of this.hourly.slice(0,8)){const cell=node("div",null,"wx-hour"),arrow=node("strong",bearingDegrees(r.wind_bearing)!==null?"↑":"—");if(bearingDegrees(r.wind_bearing)!==null){arrow.style.transform="rotate("+bearingDegrees(r.wind_bearing)+"deg)";arrow.title=windDirection(r.wind_bearing,this.cfg.weatherDirectionUnit)};cell.append(node("small",this.time(r.datetime,this.hass.config?.time_zone)),arrow,node("small",displayMeasure("wind",r.wind_speed,unit,this.cfg.weatherWindUnit)));strip.append(cell)}box.append(strip,node("small","Retning vinden kommer fra · lokal prognose"));parent.append(box)}
 media(parent,id,label){const box=node("div",null,"wx-media");box.append(node("small",label));const state=this.hass.states[id];if(state&&id.startsWith("camera.")){const img=node("img");img.alt=label;img.src="/api/camera_proxy/"+encodeURIComponent(id)+"?token="+encodeURIComponent(state.attributes.access_token||"")+"&t="+Math.floor(Date.now()/60000);img.onerror=()=>{img.remove();box.append(node("small","Billede utilgængeligt"))};box.append(img)}else box.append(node("small","Vælg en kameraentitet i Studio"));parent.append(box)}
 metric(parent,label,value,icon){const m=node("div",null,"wx-metric");m.append(weatherLabel(label,icon),node("strong",value));parent.append(m)}
 valueIcon(label,value,icon){
  const element=weatherLabel(value,icon);
  element.title=label;
  element.setAttribute("aria-label",label+" "+value);
  return element;
 }
 chart(parent,rows,key,label,unit,target=""){const kind=key==="temperature"?"temperature":key.startsWith("wind_")?"wind":key==="precipitation"?"rain":"";
 const box=node("div",null,"wx-chart");box.append(weatherLabel(label,{temperature:"thermometer",precipitation:"water",precipitation_probability:"weather-rainy",wind_speed:"weather-windy",wind_gust_speed:"weather-tornado"}[key]));const valid=rows.filter(r=>finite(r[key]));if(!valid.length){box.append(node("div","Ingen data"));parent.append(box);return}const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 600 100");svg.setAttribute("role","img");svg.setAttribute("aria-label",label);for(const points of graphSegments(rows,key)){const line=document.createElementNS(ns,points.length===1?"circle":"polyline");if(points.length===1){line.setAttribute("cx",points[0][0]);line.setAttribute("cy",points[0][1]);line.setAttribute("r","3");line.setAttribute("fill","#83dbff")}else{line.setAttribute("points",points.map(p=>p.join(",")).join(" "));line.setAttribute("fill","none");line.setAttribute("stroke","#83dbff");line.setAttribute("stroke-width","3")}svg.append(line)}box.append(svg,node("small",displayMeasure(kind,Math.min(...valid.map(r=>r[key])),unit,target)+" – "+displayMeasure(kind,Math.max(...valid.map(r=>r[key])),unit,target)));parent.append(box)}
 render(){
 const previousScroll=this.el.querySelector(".wx-body")?.scrollTop||0;
 const view=this.view||(this.focus?this.tab:"overview");
 const detailed=!!this.view||this.focus;
 const {weatherTemperatureUnit:tempUnit,weatherWindUnit:windUnit,weatherRainUnit:rainUnit,
   weatherPressureUnit:pressureUnit,weatherVisibilityUnit:visibilityUnit}=this.cfg;
 const st=this.hass.states[this.id],a=st&&st.state!=="unknown"&&st.state!=="unavailable"?st.attributes||{}:{},u=a.temperature_unit||"°",wind=a.wind_speed_unit||"",rain=a.precipitation_unit||"";this.el.dataset.tab=this.view|| (this.focus?this.tab:"compact");this.el.dataset.animation=this.cfg.weatherAnimation==="no"?"off":"on";this.el.style.setProperty("--wx-hero-scale",String(Math.max(.5,Math.min(2,Number(this.cfg.weatherIconSize||100)/100||1))));this.el.style.setProperty("--wx-forecast-scale",String(Math.max(.5,Math.min(2,Number(this.cfg.weatherForecastIconSize||100)/100||1))));this.el.dataset.theme=this.cfg.weatherTheme||"dynamic";this.el.dataset.condition=st?.state||"unknown";this.el.classList.toggle("wx-focused",detailed);this.el.replaceChildren();const hero=node("div",null,"wx-hero");hero.append(node("div","VEJRET · "+((!this.view&&this.cfg.elementSettings?.weather?.title)||a.friendly_name||"Vælg vejr i Studio"),"wx-kicker"),node("div",icon(st?.state),"wx-icon"),node("div",displayMeasure("temperature",a.temperature,u,tempUnit),"wx-temp"),node("div",conditions[st?.state]?.[1]||"Vejrdata ikke tilgængelig"),weatherLabel("Føles som "+displayMeasure("temperature",a.apparent_temperature,u,tempUnit),"thermometer"));if(st?.last_updated&&Date.now()-Date.parse(st.last_updated)>3600000)hero.append(node("small","Seneste HA-opdatering · "+this.time(st.last_updated),"wx-data-warning"));hero.querySelector(".wx-icon").replaceChildren(weatherArt(st?.state,this.hass.states["sun.sun"]?.state==="below_horizon",this.cfg));if(!this.view||view==="current")this.el.append(hero);const scene=node("div",null,"wx-scene");scene.setAttribute("aria-hidden","true");this.el.append(scene);
 if(this.focus&&!this.view){const tabs=node("div",null,"wx-tabs");for(const [key,label] of [["overview","Oversigt"],["observations","DMI"],["rain","Nedbør"],["wind","Vind"],["sun","Sol & UV"],["atmosphere","Atmosfære"],["advice","Hverdagsvejr"],["alerts","Varsler"]]){const b=node("button",label);b.classList.toggle("active",this.tab===key);b.onclick=e=>{e.stopPropagation();this.tab=key;const body=this.el.querySelector(".wx-body");if(body)body.scrollTop=0;this.render()};tabs.append(b)}this.el.append(tabs)}
 const body=node("div",null,"wx-body");this.el.append(body);
 if(this.view&&this.view!=="current"){
  const title={hourly:"Timeprognose",daily:"Døgnprognose",rain:"Nedbør og lyn",wind:"Vind",alerts:"Vejrvarsler",
    sun:"Sol og UV",atmosphere:"Atmosfære",observations:"DMI-stationsmålinger",advice:"Pollen og hverdagsvejr"}[this.view];
  const heading=weatherLabel(title,weatherViewIcons[this.view]);
  heading.classList.add("wx-widget-heading");
  body.append(heading);
 }
 const zone=this.hass.config?.time_zone||"UTC", now=Date.now();
 const forecastWarning=type=>{
  const status=this.forecastStatus[type], label=type==="hourly"?"Timeprognose":"Døgnprognose";
  if(status?.ok&&now-status.success<=900000)return;
  const message=status?.success?"Senest tilgængelige data fra "+this.time(new Date(status.success).toISOString(),zone):
    (this.id&&(!st||["unknown","unavailable"].includes(st.state)))?"Vejrentiteten er utilgængelig":status?.unsupported?"Tilbydes ikke af den valgte vejrkilde":status?.ok===false?"Utilgængelig hos den valgte vejrkilde":this.id?"Afventer data":"Vælg en vejrkilde i Studio";
  body.append(node("small",label+" · "+message,"wx-data-warning"));
 };
 if(["overview","hourly","rain","wind","advice"].includes(view))forecastWarning("hourly");
 if(["overview","daily"].includes(view))forecastWarning("daily");
 if(view==="overview"||view==="hourly"){
  const hours=node("div",null,"wx-hours");
  for(const r of this.hourly.slice(0,detailed?12:6)){
   const cell=node("div",null,"wx-hour");
   cell.append(node("small",this.time(r.datetime,zone)),weatherArt(r.condition,r.is_daytime===false,{...this.cfg,weatherIconSize:this.cfg.weatherForecastIconSize||100}),node("strong",displayMeasure("temperature",r.temperature,u,tempUnit)));
   hours.append(cell);
  }
  if(hours.childElementCount)body.append(hours);
  if(detailed)this.chart(body,this.hourly.slice(0,24),"temperature","Temperatur · næste 24 timer",u,tempUnit);
 }
 if(view==="overview"||view==="daily"){
  const days=node("div",null,"wx-days");
  for(const r of this.daily.slice(0,7)){
   const d=node("div",null,"wx-day");
   d.append(node("span",new Date(r.datetime).toLocaleDateString("da-DK",{weekday:"short",timeZone:zone})),weatherArt(r.condition,false,{...this.cfg,weatherIconSize:this.cfg.weatherForecastIconSize||100}),this.valueIcon("Laveste temperatur",displayMeasure("temperature",r.templow,u,tempUnit),"thermometer-low"),
     this.valueIcon("Højeste temperatur",displayMeasure("temperature",r.temperature,u,tempUnit),"thermometer-high"));
   days.append(d);
  }
  if(days.childElementCount)body.append(days);
 }
 if(view==="observations")this.dmiCurrent(body);
 if(view==="rain"){this.chart(body,this.hourly.slice(0,24),"precipitation","Nedbør · næste 24 timer",rain,rainUnit);this.chart(body,this.hourly.slice(0,24),"precipitation_probability","Sandsynlighed","%");this.lightning(body)}
 if(view==="wind"){
  const bearing=bearingDegrees(a.wind_bearing);
  const compass=node("div",null,"wx-compass");
  compass.setAttribute("aria-label","Retning vinden kommer fra");
  compass.append(node("small","N"),node("strong",finite(bearing)?"↑":"—"));
  if(finite(bearing))compass.lastChild.style.transform="rotate("+bearing+"deg)";
  body.append(compass);
  this.metric(body,"Vindretning",windDirection(a.wind_bearing,this.cfg.weatherDirectionUnit),"compass-outline");
  this.metric(body,"Vind nu",displayMeasure("wind",a.wind_speed,wind,windUnit),"weather-windy");
  this.metric(body,"Vindstød nu",displayMeasure("wind",a.wind_gust_speed,wind,windUnit),"weather-tornado");
  this.chart(body,this.hourly.slice(0,24),"wind_speed","Vind · kommende timer",wind,windUnit);
  this.chart(body,this.hourly.slice(0,24),"wind_gust_speed","Vindstød · kommende timer",wind,windUnit);
  if(this.hourly.length)this.windTimeline(body,wind);
  if(this.cfg.windEntity)this.media(body,this.cfg.windEntity,"Vindkort");
  else this.windMap(body);
 }
 if(view==="sun"){const sun=this.hass.states["sun.sun"]?.attributes||{};const day=new Date().toLocaleDateString("sv-SE",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit"});const calc=solar(new Date(day+"T12:00:00Z"),this.hass.config?.latitude,this.hass.config?.longitude);this.metric(body,"Dagens solopgang (beregnet)",this.time(calc?.rise),"weather-sunset-up");this.metric(body,"Dagens solnedgang (beregnet)",this.time(calc?.set),"weather-sunset-down");this.metric(body,"Dagslængde",calc?.polar|| (finite(calc?.minutes)?Math.floor(calc.minutes/60)+" t "+Math.round(calc.minutes%60)+" min":"—"));this.metric(body,"Næste solopgang",this.time(sun.next_rising),"weather-sunset-up");this.metric(body,"Næste solnedgang",this.time(sun.next_setting),"weather-sunset-down");this.metric(body,"Solhøjde",fmt(sun.elevation,"°"),"weather-sunny");if(finite(a.uv_index))this.metric(body,"UV-indeks",fmt(a.uv_index),"weather-sunny");this.metric(body,"Måne",moon().phase+" · "+moon().illumination+"% (beregnet)")}
 if(view==="advice"){for(const [label,value] of advice(this.hourly,a,this.hass.config?.time_zone,this.timeFormat()))this.metric(body,label,value);this.metric(body,"Pollen",this.hass.states[this.cfg.pollenEntity]?.state||"Ingen lokal pollensensor");this.pollen(body);body.append(node("small","Vejledende prognosebaserede vurderinger, ikke sikkerhedsvarsler."))}
 if(view==="alerts"){const alert=this.hass.states[this.cfg.alertEntity];if(this.cfg.dmiFeed){const panel=node("div",null,"wx-metric");panel.append(weatherLabel("DMI via EUMETNET MeteoAlarm · geografisk filtrering hvor muligt","alert-outline"));body.append(panel);const profile=this.cfg._activeProfile||"";
 connectionWeatherCache(this.hass).get("dmi-alerts:"+profile,60000,()=>this.hass.callWS({type:"tiny_liveboard/dmi",profile})).then(({data,stale})=>{
 if(!panel.isConnected)return;
 if(!data){panel.append(node("small","Varslingsfeed utilgængeligt"));return}
 const connected=!stale&&(data.ok||data.wis2_connected);
 panel.append(node("strong",data.items.length?data.items.length+" meddelelser"+(connected?"":" · cache"):connected?"Ingen meddelelser modtaget":"Varslingsfeed utilgængeligt"));
 panel.append(node("small","MeteoAlarm: "+(data.ok&&!stale?"tilgængelig":"utilgængelig")+" · WIS2: "+(data.wis2_connected&&!stale?"forbundet":"ikke forbundet")));const groups=localAlerts(data.items,this.hass.config?.latitude,this.hass.config?.longitude);if(!connected&&(data.last_success||data.wis2_last_success))panel.append(node("small","Cachede varsler – seneste kontakt mislykkedes"));const map=warningMap(data.items,this.hass.config?.latitude,this.hass.config?.longitude,!!this.cfg.externalWeather);if(map){panel.append(node("small","Varslingsområder · hvid prik = HA-position"),map);if(this.cfg.externalWeather){const credit=node("a","© OpenStreetMap contributors");credit.href="https://www.openstreetmap.org/copyright";credit.target="_blank";credit.rel="noopener noreferrer";panel.append(credit)}}for(const [label,items] of [["Lokalt område",groups.local],["Geografi ikke verificeret",groups.unknown]]){panel.append(node("small",label+" · "+items.length));for(const item of items.slice(0,20)){const card=node("div",null,"wx-metric");const severity={Minor:"#8bc985",Moderate:"#f3d34a",Severe:"#ff9b49",Extreme:"#ff6565"}[item.severity]||"#a5bdd4";card.style.borderLeft="4px solid "+severity;card.append(node("strong",item.title),node("small",[item.area,item.severity].filter(Boolean).join(" · ")),node("small",item.effective||item.expires?"Fra "+this.timestamp(item.effective)+" til "+this.timestamp(item.expires):"Tidspunkt ukendt"));if(Array.isArray(item.geocodes)&&item.geocodes.length)card.append(node("small","Områdekoder: "+item.geocodes.map(g=>g.name+": "+g.value).join(" · ")));if(item.description)card.append(node("small",item.description));panel.append(card)}}}).catch(()=>panel.append(node("small","Varslingsfeed utilgængeligt")))}const available=alert&&!["unknown","unavailable"].includes(alert.state);body.append(node("strong",available?alert.state:"Ingen verificerede lokale varslingsdata"),node("small",available&&alert.attributes?.description||"Kontrollér officielle varsler hos DMI."));if(available&&Array.isArray(alert.attributes?.alerts)){const result=localAlerts(alert.attributes.alerts,this.hass.config?.latitude,this.hass.config?.longitude);for(const [label,items] of [["Geografisk relevante varsler",result.local],["Varsler uden verificerbar geografisk afgrænsning",result.unknown]]){body.append(node("small",label+" · "+items.length));for(const item of items.slice(0,10))body.append(node("strong",String(item.title||item.headline||"Varsel")),node("small",String(item.description||"")))}}const link=node("a","DMI – officielle varsler");link.href="https://www.dmi.dk/varsler";link.target="_blank";link.rel="noopener noreferrer";link.onclick=e=>e.stopPropagation();body.append(link)}
 if(view==="current"||view==="atmosphere"||view==="overview"&&this.focus){
  const metrics=node("div",null,"wx-metrics");
  const measures=[
   ["Temperatur",a.temperature,"temperature",u,tempUnit,"thermometer"],
   ["Føles som",a.apparent_temperature,"temperature",u,tempUnit,"thermometer"],
   ["Dugpunkt",a.dew_point,"temperature",u,tempUnit,"water-thermometer-outline"],
   ["Vind",a.wind_speed,"wind",wind,windUnit,"weather-windy"],
   ["Vindstød",a.wind_gust_speed,"wind",wind,windUnit,"weather-tornado"],
   ["Luftfugtighed",a.humidity,"","%","","water-percent"],
   ["Skyer",a.cloud_coverage,"","%","","cloud-outline"],
   ["Lufttryk",a.pressure,"pressure",a.pressure_unit,pressureUnit,"gauge"],
   ["UV-indeks",a.uv_index,"","","","weather-sunny"],
   ["Sigtbarhed",a.visibility,"visibility",a.visibility_unit,visibilityUnit,"eye-outline"],
   ["Luftkvalitet (AQI)",a.aqi,"","","","air-filter"],
   ["Nedbør",a.precipitation,"rain",rain,rainUnit,"water"],
   ["Regn",a.rain,"rain",rain,rainUnit,"weather-rainy"],
   ["Sne",a.snow,"rain",rain,rainUnit,"snowflake"],
  ];
  for(const [label,value,kind,unit,target,icon] of measures){
   if(finite(value))this.metric(metrics,label,displayMeasure(kind,value,unit,target),icon);
  }
  if(bearingDegrees(a.wind_bearing)!==null)this.metric(metrics,"Vindretning",windDirection(a.wind_bearing,this.cfg.weatherDirectionUnit),"compass-outline");
  body.append(metrics.childElementCount?metrics:node("small","Vejrkilden har ingen målinger til denne visning."));
 }
 if(this.focus||this.view){
  const source=st?.attributes?.friendly_name||this.id;
  if(source)body.append(node("small","Home Assistant · "+source+(st?.last_updated?" · Opdateret "+this.time(st.last_updated):"")));
 }
 body.scrollTop=previousScroll;
 }
}
export const weatherCSS=`
.weather{background:radial-gradient(ellipse at 75% 10%,#527da0,#173955 45%,#081b31);display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;padding:clamp(8px,calc(1.4 * var(--tl-host-width,12.8px)),24px);}.weather[data-condition="clear-night"]{background:radial-gradient(ellipse at top right,#34466c,#070e24 65%)}.weather[data-condition="sunny"]{background:radial-gradient(ellipse at top right,#e9aa49,#2c79a8 42%,#10314f)}.weather[data-condition="rainy"],.weather[data-condition="pouring"]{background:linear-gradient(145deg,#4c687d,#102335)}.wx-hero{display:grid;grid-template-columns:1fr auto;align-items:center;gap:2px}.wx-kicker{grid-column:1/-1;font-size:clamp(10px,calc(1.1 * var(--tl-host-width,12.8px)),16px);letter-spacing:.12em}.wx-icon{grid-column:2;grid-row:2/5;font-size:clamp(28px,calc(10 * var(--tl-wx-width,4px)),100px);animation:wx-float 5s ease-in-out infinite}.wx-temp{font-size:clamp(24px,calc(13 * var(--tl-wx-width,4px)),100px);font-weight:200;line-height:1.05}.wx-body{min-height:0;display:flex;flex-direction:column;justify-content:space-evenly;gap:4px;overflow:hidden}.wx-hours,.wx-metrics{display:flex;justify-content:space-between;gap:4px}.wx-hour,.wx-metric{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}.wx-hour span{font-size:1.3em}.wx-metric{background:#ffffff12;border-radius:8px;padding:5px;flex:1}.wx-day{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:4px;align-items:center;font-size:clamp(10px,calc(2.7 * var(--tl-wx-width,4px)),16px)}.wx-chart{min-height:0;flex-shrink:1}.wx-chart svg{display:block;width:100%;height:clamp(24px,calc(9 * var(--tl-host-height,7.2px)),100px)}.wx-tabs{display:flex;gap:6px}.wx-tabs button{background:#ffffff19;color:white;border:0;border-radius:12px;padding:6px 12px}.wx-tabs button.active{background:#ffffff40}.wx-focused{grid-template-rows:auto auto minmax(0,1fr)!important}.wx-focused .wx-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-content:space-evenly;gap:12px}.wx-focused .wx-hours,.wx-focused .wx-metrics{grid-column:1/-1}.wx-compass{display:grid;place-items:center;align-self:center;border:1px solid #ffffff55;border-radius:50%;width:90px;height:90px}.wx-compass strong{font-size:40px}@keyframes wx-float{50%{transform:translateY(-5px)}}@media(prefers-reduced-motion:reduce){.wx-icon{animation:none}}
.wx-media{min-width:0;min-height:0}.wx-media img{width:100%;max-height:calc(26 * var(--tl-host-height,7.2px));object-fit:contain}.wx-tabs{flex-wrap:wrap}.wx-scene{position:absolute;inset:0;pointer-events:none;opacity:.16;background-size:40px 60px;z-index:0}.wx-hero,.wx-body,.wx-tabs{position:relative;z-index:1}.weather[data-condition="rainy"] .wx-scene,.weather[data-condition="pouring"] .wx-scene{background-image:repeating-linear-gradient(110deg,transparent 0 30px,#b5e4ff 31px 32px,transparent 33px 40px);animation:wx-rain .8s linear infinite}.weather[data-condition="snowy"] .wx-scene{background-image:radial-gradient(circle,#fff 2px,transparent 3px);animation:wx-rain 5s linear infinite}.weather[data-theme="minimal"] .wx-scene{display:none}.weather[data-theme="minimal"]{background:#14263a}.weather[data-theme="night"]{background:#080f22}@keyframes wx-rain{to{background-position:0 60px}}@media(prefers-reduced-motion:reduce){.wx-scene{animation:none!important}}

.weather{border:1px solid #c2e4ff26;box-shadow:inset 0 1px 0 #ffffff20,inset 0 -60px 100px #06142633;isolation:isolate;color:#f3f8ff}.wx-hero{padding:clamp(4px,calc(1 * var(--tl-wx-width,4px)),16px);border-bottom:1px solid #ffffff25}.wx-kicker{font-weight:650;color:#c7e0f5}.wx-icon{width:clamp(64px,calc(28 * var(--tl-wx-width,4px)),240px);filter:drop-shadow(0 10px 18px #0003)}.wx-icon svg{display:block;width:100%;height:auto}.wx-temp{font-variant-numeric:tabular-nums;letter-spacing:-.07em}.wx-body{gap:clamp(3px,calc(1 * var(--tl-wx-width,4px)),12px)}.wx-hour,.wx-metric,.wx-chart,.wx-days,.wx-media{background:linear-gradient(145deg,#ffffff13,#ffffff06);border:1px solid #ffffff17;border-radius:14px;padding:clamp(4px,calc(1 * var(--tl-wx-width,4px)),12px)}.wx-hour{flex:1}.wx-hour small,.wx-metric small,.wx-chart small{color:#c7dced}.wx-day{padding:4px 0;border-bottom:1px solid #ffffff12}.wx-day:last-child{border:0}.wx-focused .wx-hero{grid-template-columns:1fr auto}.wx-focused .wx-icon{width:clamp(80px,calc(15 * var(--tl-host-width,12.8px)),220px)}.wx-focused .wx-temp{font-size:clamp(36px,calc(7 * var(--tl-host-width,12.8px)),100px)}.wx-tabs button{transition:background .2s;border:1px solid #ffffff20}.wx-tabs button.active{background:#c8e7ff;color:#10263a;font-weight:650}.wx-drop{animation:wx-float 1s infinite alternate}.weather[data-condition="fog"] .wx-scene{background:linear-gradient(0deg,transparent,#e0efff88,transparent);animation:wx-float 8s infinite}.weather[data-condition="cloudy"] .wx-scene{background:radial-gradient(ellipse at 30% 20%,#e6f3ff88,transparent 50%)}:host([data-short="true"]) .wx-hero{padding:2px}:host([data-short="true"]) .wx-day{padding:1px}:host([data-short="true"]) .wx-chart svg{height:40px}:host([data-short="true"]) .wx-icon{max-width:100px}:host([data-short="true"]) .wx-tabs button{padding:3px 8px}:host([data-short="true"]) .wx-metric{padding:3px}

.wx-map{position:relative;aspect-ratio:1;max-height:calc(25 * var(--tl-host-height,7.2px));margin:auto;width:max-content;max-width:100%}.wx-map img{display:block;height:100%;width:100%;object-fit:fill}.wx-map .wx-overlay{position:absolute;inset:0}.wx-location{position:absolute;transform:translate(-50%,-50%);color:#fff;text-shadow:0 0 5px #000;font-size:18px}.wx-media a{font-size:10px;color:#d4e9ff}.wx-focused .wx-body{grid-auto-rows:minmax(0,auto)}

.wx-icon{animation:none}.wx-hour>svg,.wx-day>svg{width:100%;max-width:42px;height:auto;max-height:calc(5 * var(--tl-host-height,7.2px))}.wx-ray{transform-origin:110px 47px;animation:wx-spin 28s linear infinite}.wx-cloud{animation:wx-drift 6s ease-in-out infinite}.wx-drop{animation:wx-fall 1s linear infinite}.wx-flake{animation:wx-fall 3s linear infinite}.wx-flash{animation:wx-flash 5s infinite}.wx-star{animation:wx-flash 3s infinite}.wx-wind{stroke-dasharray:40 12;animation:wx-wind 3s linear infinite}@keyframes wx-spin{to{transform:rotate(360deg)}}@keyframes wx-drift{50%{transform:translateX(5px)}}@keyframes wx-fall{0%{opacity:0;transform:translateY(-6px)}30%{opacity:1}100%{opacity:0;transform:translateY(8px)}}@keyframes wx-flash{0%,80%,100%{opacity:.35}90%{opacity:1}}@keyframes wx-wind{to{stroke-dashoffset:-104}}@media(prefers-reduced-motion:reduce){.weather svg *{animation:none!important}}

.wx-flow{position:absolute;inset:0;pointer-events:none}.wx-flow i{position:absolute;left:50%;top:50%;width:3px;height:3px;background:#9cf4ff;border-radius:50%;animation:wx-particle 2s linear infinite}@keyframes wx-particle{from{transform:translateY(16px);opacity:0}30%{opacity:1}to{transform:translateY(-25px);opacity:0}}@media(prefers-reduced-motion:reduce){.wx-flow i{animation:none}}.wx-windpoint{position:absolute;transform:translate(-50%,-50%);display:grid;justify-items:center;background:#071522bb;border-radius:6px;padding:2px;color:white;pointer-events:none}.wx-windpoint>span{font-size:24px;color:#7ee8ff;animation:wx-windpulse var(--wind-duration,2s) infinite}.wx-windpoint small{font-size:9px}@keyframes wx-windpulse{50%{opacity:.45}}@media(prefers-reduced-motion:reduce){.wx-windpoint>span{animation:none}}.wx-data-warning{color:#ffda8a;font-size:12px}
.weather{box-sizing:border-box;}.wx-body{justify-content:flex-start;overflow:auto;min-height:0}.wx-body>*{flex-shrink:0;min-height:min-content}.wx-focused .wx-body{align-content:start;grid-auto-rows:max-content}.wx-chart{min-height:max-content}.wx-chart svg{height:clamp(24px,calc(8 * var(--tl-wx-height,3px)),80px)}.wx-temp{font-size:clamp(24px,min(calc(13 * var(--tl-wx-width,4px)),calc(17 * var(--tl-wx-height,3px))),100px)}.wx-icon{max-height:calc(18 * var(--tl-wx-height,3px))}.wx-icon svg{max-height:calc(18 * var(--tl-wx-height,3px))}.wx-days{min-height:max-content}
.weather:not(.wx-focused) .wx-body{overflow:hidden;display:grid;grid-template-rows:auto minmax(0,1fr);align-content:start}.weather:not(.wx-focused) .wx-chart{display:none}.weather:not(.wx-focused) .wx-days{min-height:0;overflow:hidden}.weather:not(.wx-focused) .wx-hour{padding:3px;gap:1px}.weather:not(.wx-focused) .wx-metrics{display:none}.weather:not(.wx-focused) .wx-day{padding:2px 0}.weather:not(.wx-focused) .wx-temp{font-size:clamp(24px,min(calc(12 * var(--tl-wx-width,4px)),calc(14 * var(--tl-wx-height,3px))),80px)}

.weather.wx-focused{padding:10px;gap:6px;grid-template-rows:auto auto minmax(0,1fr)!important}
.wx-focused .wx-hero{display:flex;align-items:center;gap:12px;padding:2px 110px 2px 4px;min-height:0}
.wx-focused .wx-kicker{font-size:11px}.wx-focused .wx-temp{font-size:clamp(24px,calc(8 * var(--tl-wx-height,3px)),48px);white-space:nowrap}.wx-focused .wx-icon{width:54px;flex:none}.wx-focused .wx-icon svg{max-height:48px}
.wx-focused .wx-tabs{gap:4px}.wx-focused .wx-tabs button{font-size:clamp(10px,calc(2.7 * var(--tl-wx-height,3px)),15px);padding:3px 8px}
.wx-focused .wx-body{gap:6px;align-content:stretch;overflow:auto;grid-auto-rows:minmax(0,auto);font-size:clamp(10px,calc(2.7 * var(--tl-wx-height,3px)),15px)}
.wx-focused .wx-body>*{min-height:0;box-sizing:border-box}
.wx-focused .wx-hour,.wx-focused .wx-metric,.wx-focused .wx-chart,.wx-focused .wx-days,.wx-focused .wx-media{padding:5px;border-radius:8px}
.wx-focused .wx-chart svg{height:clamp(20px,calc(8 * var(--tl-wx-height,3px)),60px)}
.wx-focused[data-tab="overview"] .wx-body{grid-template-rows:auto minmax(0,1fr) auto}
.wx-focused[data-tab="overview"] .wx-days{display:grid;align-content:space-evenly}.wx-focused .wx-day{font-size:inherit;padding:1px}
.wx-focused[data-tab="rain"] .wx-body{grid-template-rows:auto minmax(0,1fr) auto}
.wx-focused[data-tab="wind"] .wx-body{grid-template-columns:repeat(3,minmax(0,1fr));grid-template-rows:auto minmax(0,1fr) auto}
.wx-focused[data-tab="wind"] .wx-media{grid-column:2/-1}.wx-focused[data-tab="wind"] .wx-body{grid-template-columns:repeat(2,minmax(0,1fr))}.wx-focused[data-tab="wind"] .wx-body>.wx-chart{min-height:0}.wx-focused[data-tab="wind"] .wx-body>.wx-media{grid-column:auto}.wx-focused[data-tab="rain"] .wx-media>.wx-tabs{justify-content:center}.wx-focused .wx-map{width:min(100%,calc(32 * var(--tl-wx-height,3px)))}.wx-focused .wx-media>small{font-size:11px;text-align:center}
.wx-focused .wx-media{display:flex;flex-direction:column;align-items:center;gap:3px;overflow:hidden}
.wx-focused .wx-map{height:auto;width:min(100%,calc(38 * var(--tl-wx-height,3px)));max-height:none;aspect-ratio:1;flex:none;margin:0 auto}
.wx-focused .wx-map img{max-height:none}.wx-map img[hidden]{display:none}
.wx-focused .wx-windpoint{padding:1px;background:#071522cc;max-width:32%}.wx-focused .wx-windpoint>span{font-size:16px}.wx-focused .wx-windpoint small{font-size:8px;line-height:1.1;text-align:center}
.wx-focused[data-tab="observations"] .wx-body>.wx-metric{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;align-content:start;text-align:left}
.wx-focused[data-tab="observations"] .wx-body>.wx-metric>small:first-child{grid-column:1/-1}
.wx-widget{height:100%;width:100%;position:relative;min-height:0;border-radius:inherit}
.weather.wx-widget.wx-focused{grid-template-rows:minmax(0,1fr)!important}
.weather.wx-widget[data-tab="current"]{grid-template-rows:auto minmax(0,1fr)!important}
.wx-widget .wx-hero{padding:2px 8px;flex-wrap:wrap;gap:4px}
.wx-widget .wx-body{display:flex;justify-content:flex-start;align-content:start;font-size:clamp(13px,calc(2.5 * var(--tl-wx-height,3px)),18px)}
.wx-widget .wx-body>*{flex-shrink:0}
.wx-widget .wx-hours,.wx-widget .wx-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(54px,1fr))}
.wx-widget .wx-map{width:min(100%,280px)}
.wx-widget .wx-chart svg{height:clamp(40px,calc(15 * var(--tl-wx-height,3px)),110px)}
.wx-widget .wx-data-warning{min-height:min-content}
.wx-label{display:inline-flex;align-items:center;gap:5px}
.wx-label ha-icon{--mdc-icon-size:19px;color:#cce8ff;flex-shrink:0}
.wx-widget-heading{font-weight:650;color:#eef6ff}
.wx-focused .wx-metrics{gap:3px}.wx-focused .wx-metrics .wx-metric{padding:3px}

.weather .wx-icon{width:clamp(32px,calc(calc(28 * var(--tl-wx-width,4px)) * var(--wx-hero-scale,1)),240px);max-width:100%;min-width:0}.weather .wx-icon svg{max-height:calc(22 * var(--tl-wx-height,3px))}.weather .wx-hour>svg,.weather .wx-day>svg{width:calc(42px * var(--wx-forecast-scale,1))!important;max-width:100%;max-height:calc(8 * var(--tl-host-height,7.2px))}.weather[data-animation="off"] *{animation:none!important}
`;

export function lightningPoints(data,now=Date.now()){
 if(!Array.isArray(data?.features))throw Error("Invalid lightning feed");
 const seen=new Set();
 return data.features.flatMap(f=>{
 const c=f?.geometry?.coordinates,t=Date.parse(f?.properties?.observed);
 if(f?.geometry?.type!=="Point"||!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90||!Number.isFinite(t)||t>now||t<now-3600000)return [];
 const key=f.id||c.join(",")+t;if(seen.has(key))return [];seen.add(key);
 return [{lon:c[0],lat:c[1],time:t}];
 }).slice(0,1000);
}
export function observedWind(speed,direction,gust){
 if(!speed||!direction||!speed.station||speed.station!==direction.station||![speed,direction].every(v=>Number.isFinite(Date.parse(v.observed)))||Math.abs(Date.parse(speed.observed)-Date.parse(direction.observed))>600000)return null;
 if(!Number.isFinite(speed.value)||speed.value<0||!Number.isFinite(direction.value)||direction.value<0||direction.value>360)return null;
 return {current:{wind_speed_10m:speed.value*3.6,wind_direction_10m:direction.value,wind_gusts_10m:gust?.station===speed.station&&Math.abs(Date.parse(gust.observed)-Date.parse(speed.observed))<=600000&&Number.isFinite(gust.value)&&gust.value>=0?gust.value*3.6:null},source:"DMI"};
}

