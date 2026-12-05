export const STORES = {
  rema: "REMA 1000",
  netto: "Netto",
  kvickly: "Kvickly",
  discount365: "365discount",
  lidl: "Lidl",
  foetex: "føtex",
};
export const WALL_KINDS = ["wall-status", "wall-weather", "wall-prices", "wall-offers"];
const WEATHER = {
  sunny: ["☀", "Sol"], clear: ["☀", "Klart"], "clear-night": ["☾", "Klart"],
  partlycloudy: ["🌤", "Delvist skyet"], cloudy: ["☁", "Overskyet"],
  rainy: ["🌧", "Regn"], pouring: ["🌧", "Kraftig regn"], snowy: ["❄", "Sne"],
  "snowy-rainy": ["❄", "Slud"], fog: ["≋", "Tåge"], lightning: ["⚡", "Torden"],
  "lightning-rainy": ["⚡", "Torden og regn"], hail: ["❄", "Hagl"],
  windy: ["≋", "Blæst"], "windy-variant": ["≋", "Blæst"]
};
const n = value => (typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value)) ? Number(value) : null;
const number = (value, fraction = 1) => n(value) === null ? "—" : new Intl.NumberFormat("da-DK", {maximumFractionDigits:fraction}).format(value);
const money = value => n(value) === null ? "—" : new Intl.NumberFormat("da-DK",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const weather = key => WEATHER[key] || ["", key === "exceptional" ? "Usædvanligt vejr" : "Vejr ikke tilgængeligt"];
const validState = (hass,id) => {
  const state=hass.states[id];
  return state && !["unknown","unavailable"].includes(state.state) ? state : null;
};
function el(tag, value = "", className) {
  const node=document.createElement(tag);
  node.textContent=value;
  if(className)node.className=className;
  return node;
}
function button(label, action) {
  const node=el("button",label,"wall-button");
  node.type="button";node.onclick=action;
  return node;
}
function dayKey(date, zone) { return date.toLocaleDateString("sv-SE",{timeZone:zone}); }
function offsetDay(day, offset) {
  const value=new Date(day+"T12:00:00Z");
  value.setUTCDate(value.getUTCDate()+offset);
  return value.toISOString().slice(0,10);
}
function weekNumber(day) {
  const date=new Date(day+"T00:00:00Z");
  date.setUTCDate(date.getUTCDate()+4-(date.getUTCDay()||7));
  return Math.ceil(((date-Date.UTC(date.getUTCFullYear(),0,1))/86400000+1)/7);
}
const timeText=(value,zone)=>new Date(value).toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit"});
const dateText=(value,zone,options)=>new Date(value).toLocaleDateString("da-DK",{timeZone:zone,...options});
const dataRows = (state, keys) => keys.map(key=>state?.attributes?.[key]).find(Array.isArray)||[];

export function wallPreset(config, weatherEntity) {
  const news=(config.widgets||[]).find(widget=>widget.kind==="news")||{};
  const box=(kind,title,x,y,w,h,extra={})=>({kind,title,x,y,w,h,z:2,locked:true,...extra});
  return {
    layout:{c0:{x:1.75,y:12.7,w:47.4,h:44.6},c1:{x:50.85,y:12.7,w:47.4,h:44.6}},
    widgets:[
      box("wall-status","",0,0,100,10,{entity:weatherEntity||"",z:20}),
      box("wall-weather","Vejrudsigt",1.75,60.3,22.9,31,{entity:weatherEntity||"",fullscreen:true}),
      box("calendar","Kalender",26.3,60.3,22.9,31,{fullscreen:true}),
      box("wall-prices","El- & benzinpriser",50.85,60.3,22.9,31,{fullscreen:true}),
      box("wall-offers","Ugens butikstilbud",75.4,60.3,22.85,31,{fullscreen:true}),
      {...news,...box("news","Nyheder",0,94,100,6,{z:24,newsClock:false,newsCalendar:false}),
        design:{...(news.design||{}),background:"#1a293a",radius:0}}
    ],
    elementSettings:Object.fromEntries(["c0","c1"].map(id=>[id,{...config.elementSettings?.[id],
      locked:true,hidden:false,removed:false,fullscreen:true}])),
    visibility:{c0:true,c1:true},layers:{c0:0,c1:0},boardTheme:"midnight",dockNews:"no"
  };
}

export function wallArea(widgets,visible=()=>true) {
  const header=widgets.find(widget=>widget.kind==="wall-status"&&visible(widget));
  if(!header)return null;
  const footer=widgets.find(widget=>widget.kind==="news"&&widget.y>=75&&widget.y+widget.h>=99.9&&
    widget.w>=95&&visible(widget));
  const top=header.y+header.h, bottom=Math.max(top,footer?.y??100);
  return {top,bottom,footer};
}

function chart(items,format,kind="bar",widget=null) {
  const valid=items.filter(item=>n(item.value)!==null);
  if(!valid.length)return el("p","Ingen data fra kilden","wall-muted");
  const min=Math.min(...valid.map(i=>n(i.value))), max=Math.max(...valid.map(i=>n(i.value)));
  const list=el("div","","wall-chart wall-chart-"+kind);
  for(const [index,item] of items.entries()){
    const column=el("div","","wall-chart-column");
    const amount=n(item.value);
    const height=amount===null?0:kind==="precipitation"?92*Math.max(0,amount)/(max||1):12+80*(amount-min)/(max-min||1);
    const columnBar=el("div","","wall-plot");
    const marker=el("i");marker.style.setProperty("--point",height+"%");
    if(amount===null)marker.hidden=true;
    if(amount!==null&&max>min&&(amount-min)/(max-min)>.72)marker.classList.add("peak");
    columnBar.append(marker);
    column.title=item.label+" · "+format(amount);
    column.append(widget&&item.condition?themedWeatherIcon(item.condition,widget,"wall-chart-icon"):el("small",item.icon||""),el("b",kind==="weather"?format(amount):""),columnBar);
    if(item.detail)column.append(el("small",item.detail));
    column.append(el("small",items.length>14&&index%4!==0?"":item.label));
    list.append(column);
  }
  if(kind==="weather"||kind==="history"){
    const ns="http://www.w3.org/2000/svg";
    const line=document.createElementNS(ns,"svg");
    line.setAttribute("viewBox","0 0 1000 100");line.setAttribute("preserveAspectRatio","none");
    line.setAttribute("aria-hidden","true");line.classList.add("wall-chart-line");
    let run=[];
    const append=()=>{
      if(run.length<2){run=[];return}
      const path=document.createElementNS(ns,"polyline");
      path.setAttribute("points",run.join(" "));path.setAttribute("vector-effect","non-scaling-stroke");line.append(path);run=[];
    };
    items.forEach((item,index)=>{
      const amount=n(item.value);
      if(amount===null){append();return}
      run.push(((index+.5)*1000/items.length)+","+(88-80*(amount-min)/(max-min||1)));
    });
    append();
    list.append(line);
  }
  return list;
}

function requestForecast(board, entity, type) {
  if(!/^weather\.[a-z0-9_]+$/.test(entity||"")||!validState(board._hass,entity))return Promise.resolve([]);
  board.wallForecasts??=new Map();
  const key=entity+"/"+type;
  const cached=board.wallForecasts.get(key);
  if(cached&&Date.now()-cached.time<300000)return cached.request;
  if(board.wallForecasts.size>=12)board.wallForecasts.delete(board.wallForecasts.keys().next().value);
  const request=new Promise(resolve=>{
    let unsubscribe, finished=false;
    const complete=rows=>{
      if(finished)return;
      finished=true;clearTimeout(timer);
      const valid=Array.isArray(rows)?rows:[];
      if(valid.length){board.wallForecastLast??=new Map();board.wallForecastLast.set(key,{time:Date.now(),rows:valid});if(board.wallForecastLast.size>12)board.wallForecastLast.delete(board.wallForecastLast.keys().next().value)}
      const last=board.wallForecastLast?.get(key);
      resolve(valid.length?valid:last&&Date.now()-last.time<3600000?last.rows:[]);
      if(unsubscribe)void Promise.resolve(unsubscribe()).catch(()=>{});
    };
    const timer=setTimeout(()=>complete([]),6500);
    const conn=board._hass.connection;
    if(!conn?.subscribeMessage){complete([]);return}
    conn.subscribeMessage(event=>complete(event.forecast),{type:"weather/subscribe_forecast",entity_id:entity,forecast_type:type},
      {resubscribe:false}).then(stop=>{unsubscribe=stop;if(finished)void Promise.resolve(stop()).catch(()=>{});},()=>complete([]));
  });
  const entry={time:Date.now(),request};board.wallForecasts.set(key,entry);
  request.then(rows=>{if(!rows.length&&board.wallForecasts.get(key)===entry)entry.time=Date.now()-270000});
  return request;
}

export function currentWeatherIconKey(key,hass){
  if(hass?.states?.["sun.sun"]?.state!=="below_horizon")return key;
  if(key==="sunny"||key==="clear")return "clear-night";
  if(key==="partlycloudy")return "partlycloudy-night";
  return key;
}
export function themedWeatherIcon(key,widget,className=""){
  const pack=widget.design?.weatherIconPack||"classic";
  const node=el("span","",className+" tl-weather-icon");
  const d=widget.design||{};
  const scale=Math.min(180,Math.max(50,Number(d.weatherIconScale??100)))/100;
  const speed=Math.min(100,Math.max(0,Number(d.weatherIconSpeed??50)));
  node.style.setProperty("--tl-icon-scale",String(scale));
  node.style.setProperty("--tl-icon-duration",(6-5*speed/100)+"s");
  if(d.weatherIconColor)node.style.color=d.weatherIconColor;
  node.dataset.pack=pack;node.setAttribute("aria-hidden","true");
  if(widget.design?.weatherIconAnimated&&speed>0&&d.weatherPerformance!=="static"&&d.weatherPerformance!=="eco")node.classList.add("tl-weather-icon-motion");
  if(pack==="classic"){node.textContent=key==="partlycloudy-night"?"☁️🌙":weather(key)[0];return node}
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");
  node.classList.add("tl-weather-svg");
  svg.setAttribute("viewBox","0 0 64 64");svg.setAttribute("width","1em");svg.setAttribute("height","1em");
  const color=["color","soft3d","mono","glass"].includes(pack), stroke=d.weatherIconColor|| (pack==="neon"?"#8fdbff":pack==="glass"?"#c2e4ff":"currentColor");
  const tint=value=>d.weatherIconColor|| (pack==="mono"?"currentColor":pack==="glass"?value+"66":value);
  function shape(tag,attrs,fill="none",ink=stroke,motion=""){const v=document.createElementNS(ns,tag);for(const [k,val] of Object.entries(attrs))v.setAttribute(k,val);v.setAttribute("fill",fill);v.setAttribute("stroke",ink);v.setAttribute("stroke-width",pack==="line"?"1.8":pack==="glass"?"1.4":"2.5");v.setAttribute("stroke-linecap","round");v.setAttribute("stroke-linejoin","round");if(motion){v.classList.add("tl-wx-"+motion);v.style.animationDelay=(-svg.childElementCount*.23)+"s"}svg.append(v);return v}
  const sun=(cx,cy)=>{shape("circle",{cx,cy,r:10},color?tint("#ffc94d"):"none",color?tint("#ffc94d"):stroke);for(let i=0;i<8;i++){const a=i*Math.PI/4;shape("line",{x1:cx+14*Math.cos(a),y1:cy+14*Math.sin(a),x2:cx+18*Math.cos(a),y2:cy+18*Math.sin(a)},"none",color?tint("#ffc94d"):stroke,"ray")}};
  const cloud=()=>shape("path",{d:"M15 42 C3 42 3 25 15 24 C17 9 39 9 43 23 C60 21 63 42 49 42 Z"},color?tint("#b9d5e8"):"none",stroke,"cloud");
  if(key==="sunny"||key==="clear")sun(32,32);
  else if(key==="clear-night"){shape("path",{d:"M39 9 A22 22 0 1 0 49 43 A23 23 0 0 1 39 9Z"},color?tint("#f5df9b"):"none");for(const [x,y] of [[49,10],[55,25]])shape("path",{d:`M${x} ${y-3} v6 m-3 -3 h6`},"none",stroke,"star");}
  else if(key==="fog"||key==="windy"||key==="windy-variant"){for(let i=0;i<3;i++)shape("path",{d:"M8 "+(20+i*12)+" H"+(48-i*5)+" q12 0 6 -7"},"none",stroke,"wind");}
  else if(WEATHER[key]||key==="partlycloudy-night"){
    if(key==="partlycloudy")sun(18,18);
    if(key==="partlycloudy-night")shape("path",{d:"M24 3 A14 14 0 1 0 35 23 A15 15 0 0 1 24 3Z"},color?tint("#f5df9b"):"none");cloud();
    if(/rainy|pouring/.test(key))for(let i=0;i<3;i++)shape("path",{d:"M"+(19+i*13)+" 47 l-4 9"},"none",color?tint("#63baff"):stroke,"rain");
    if(/snow/.test(key))for(let i=0;i<3;i++)shape("path",{d:"M"+(18+i*14)+" 48 v10 m-4 -5 h8"},"none",color?tint("#dcefff"):stroke,"snow");
    if(key==="hail")for(let i=0;i<3;i++)shape("circle",{cx:18+i*14,cy:52,r:3},color?tint("#dcefff"):"none");
    if(/lightning/.test(key))shape("path",{d:"M34 38 L24 51 H33 L28 62 L45 46 H35 Z"},color?tint("#ffd34d"):"none",stroke,"bolt");
  }else shape("path",{d:"M24 22 Q32 12 40 22 Q44 29 32 35 V40 M32 49 V50"});
  node.append(svg);return node;
}
const weatherRoots=new Set();
let weatherObserver,weatherCleanup,weatherSweep;
function syncWeatherVisibility(){
  for(const root of weatherRoots){
    if(!root.isConnected){weatherObserver?.unobserve(root);weatherRoots.delete(root);continue}
    root.dataset.tlDocumentVisible=String(!document.hidden);
  }
  if(!weatherRoots.size&&weatherCleanup){
    weatherCleanup.disconnect();weatherCleanup=null;
    clearInterval(weatherSweep);weatherSweep=null;
    weatherObserver?.disconnect();weatherObserver=null;
    document.removeEventListener("visibilitychange",syncWeatherVisibility);
  }
}
function observeWeather(root){
  if(weatherRoots.has(root))return;
  weatherRoots.add(root);
  if(!weatherCleanup){
    document.addEventListener("visibilitychange",syncWeatherVisibility);
    weatherCleanup=new MutationObserver(syncWeatherVisibility);
    weatherCleanup.observe(document.documentElement,{childList:true,subtree:true});
    weatherSweep=setInterval(syncWeatherVisibility,15000);
  }
  if(typeof IntersectionObserver!=="undefined"){
    weatherObserver??=new IntersectionObserver(entries=>{
      for(const entry of entries)entry.target.dataset.tlVisible=String(entry.isIntersecting);
    });
    weatherObserver.observe(root);
  }
}
export function applyWeatherVisual(root,widget,key){
  const d=widget.design||{};
  root.dataset.tlWeather=d.weatherBackground||"none";
  root.dataset.tlPerformance=d.weatherPerformance||"auto";
  observeWeather(root);
  root.dataset.tlCondition=key||"unknown";
  root.style.setProperty("--tl-weather-motion",d.weatherBackground==="animated"?"running":"paused");
  root.dataset.tlDocumentVisible=String(!document.hidden);
  root.style.setProperty("--tl-weather-intensity",String((d.weatherIntensity??65)/100));
  root.style.setProperty("--tl-weather-duration",(18-15*(d.weatherSpeed??50)/100)+"s");
}
function requestDmi(board,widget){
  if(!widget.design?.weatherDmi)return Promise.resolve({});
  const cached=board.dmiWeather;
  if(cached&&Date.now()-cached.time<600000)return cached.request;
  const request=board._hass.callWS({type:"tiny_liveboard/dmi_observations"}).catch(()=>({}));
  board.dmiWeather={time:Date.now(),request};
  return request;
}
export function localWeather(original,hass,design={}){
  const attrs={...original},used=[];
  const factors={"m/s":1,"km/h":1/3.6,"mph":0.44704,"kn":0.514444,"ft/s":0.3048};
  const pressures={"hPa":1,"mbar":1,"Pa":0.01,"kPa":10,"inHg":33.863886,"mmHg":1.333224};
  const toC=(v,u)=>u==="°C"?v:u==="°F"?(v-32)/1.8:u==="K"?v-273.15:NaN;
  for(const key of ["temperature","humidity","wind_speed","wind_bearing","wind_gust_speed","pressure","uv_index","dew_point","precipitation_rate"]){
    const id=design["weatherSensor_"+key],state=hass.states[id];
    if(!state||!state.state||["unknown","unavailable"].includes(state.state))continue;
    let v=Number(state.state);const u=state.attributes?.unit_of_measurement||"";
    if(!Number.isFinite(v))continue;
    if(key==="temperature"||key==="dew_point"){
      const target=attrs.temperature_unit||"°C";v=toC(v,u);v=target==="°F"?v*1.8+32:target==="K"?v+273.15:target==="°C"?v:NaN;
      if(Number.isFinite(v))attrs.temperature_unit=target;
    }else if(key==="wind_speed"||key==="wind_gust_speed"){
      const target=attrs.wind_speed_unit||"m/s";v=v*factors[u]/factors[target];if(Number.isFinite(v)&&v>=0)attrs.wind_speed_unit=target;else continue;
    }else if(key==="pressure"){
      const target=attrs.pressure_unit||"hPa";v=v*pressures[u]/pressures[target];if(Number.isFinite(v)&&v>0)attrs.pressure_unit=target;else continue;
    }else if(key==="precipitation_rate"){
      v=v*({"mm/h":1,"in/h":25.4,"cm/h":10}[u]);if(!Number.isFinite(v)||v<0)continue;
    }else if(key==="humidity"&&(u!=="%"||v<0||v>100))continue;
    else if(key==="wind_bearing"&&(!["°","deg"].includes(u)||v<0||v>360))continue;
    else if(key==="uv_index"&&v<0)continue;
    if(Number.isFinite(v)){attrs[key]=v;used.push(id)}
  }
  return {attrs,used};
}
export function mergeDmiWeather(original,rows){
  const attrs={...original},used=[];
  const add=(key,param,convert,unitKey,defaultUnit)=>{
    if(attrs[key]!=null&&attrs[key]!==""&&attrs[key]!=="unknown"&&attrs[key]!=="unavailable")return;
    const row=rows?.[param];
    if(!row||!Number.isFinite(row.value)||!Number.isFinite(Date.parse(row.observed))||Date.now()-Date.parse(row.observed)>7200000)return;
    const value=convert(row.value,attrs[unitKey]||defaultUnit);
    if(!Number.isFinite(value))return;
    attrs[key]=value;
    if(unitKey&&!attrs[unitKey])attrs[unitKey]=defaultUnit;
    used.push({key,...row});
  };
  add("temperature","temp_dry",(v,u)=>u==="°F"?v*1.8+32:u==="K"?v+273.15:u==="°C"?v:NaN,"temperature_unit","°C");
  add("humidity","humidity",v=>v);
  add("wind_speed","wind_speed",(v,u)=>({"m/s":v,"km/h":v*3.6,"mph":v*2.23694,"kn":v*1.94384,"ft/s":v*3.28084}[u]),"wind_speed_unit","m/s");
  add("wind_bearing","wind_dir",v=>v);
  add("pressure","pressure_at_sea",(v,u)=>({"hPa":v,"mbar":v,"Pa":v*100,"kPa":v/10,"inHg":v/33.863886,"mmHg":v*.750062}[u]),"pressure_unit","hPa");
  add("dew_point","temp_dew",(v,u)=>u==="°F"?v*1.8+32:u==="K"?v+273.15:u==="°C"?v:NaN,"temperature_unit","°C");
  add("visibility","visibility",(v,u)=>({"m":v,"km":v/1000,"mi":v/1609.344}[u]),"visibility_unit","km");
  return {attrs,used};
}
function dmiAttribution(used,zone){
  const label=el("small","Suppleret med DMI · "+used.map(row=>row.key+" "+timeText(row.observed,zone)).join(" · "),"wall-muted");
  label.title=used.map(row=>row.key+": station "+row.station+" ("+row.distance_km+" km), "+row.observed).join("\n");
  return label;
}
function weatherContent(root,board,widget) {
  const state=validState(board._hass,widget.entity);
  const local=localWeather(state?.attributes||{},board._hass,widget.design),attrs=local.attrs, zone=board._hass.config?.time_zone||"UTC";
  const unit=attrs.temperature_unit||"";
  const [icon,condition]=weather(state?.state);
  const temp=value=>n(value)===null?"—":number(value)+unit;
  const summary=el("div","","wall-weather-summary");
  const current=el("div","","wall-current");
  applyWeatherVisual(root,widget,currentWeatherIconKey(state?.state,board._hass));
  const iconNode=themedWeatherIcon(currentWeatherIconKey(state?.state,board._hass),widget,"wall-weather-icon");
  const value=el("div");value.append(el("strong",temp(attrs.temperature)),el("span",condition));
  if(n(attrs.apparent_temperature)!==null)value.append(el("small","Føles som "+temp(attrs.apparent_temperature)));
  current.append(iconNode,value);summary.append(current);
  root.append(summary);
  if(local.used.length)summary.append(el("small","Lokale sensorer","wall-muted"));
  if(widget.design?.weatherDmi)requestDmi(board,widget).then(rows=>{
    if(!summary.isConnected)return;
    const merged=mergeDmiWeather(attrs,rows);
    if(merged.used.some(row=>row.key==="temperature")){
      value.firstChild.textContent=number(merged.attrs.temperature)+(merged.attrs.temperature_unit||"");
      summary.append(dmiAttribution(merged.used.filter(row=>row.key==="temperature"),zone));
    }
  });
  if(!state){
    root.append(el("p","Tilføj Met.no i Home Assistant, eller vælg en vejrentitet i Studio.","wall-muted"));
    return;
  }
  const daily=el("div");
  root.append(daily);
  requestForecast(board,widget.entity,"daily").then(rows=>{
    if(!daily.isConnected)return;
    const days=el("div","","wall-days");
    for(const row of rows.slice(0,5)){
      if(!Number.isFinite(Date.parse(row.datetime)))continue;
      const [glyph,label]=weather(row.condition);
      const li=el("div","","wall-day");
      li.append(el("b",dateText(row.datetime,zone,{weekday:"short"})),
        themedWeatherIcon(row.condition,widget,"wall-day-icon"),el("strong",temp(row.temperature)));
      li.title=label;
      if(n(row.precipitation_probability)!==null)li.append(el("small",number(row.precipitation_probability,0)+" % regn"));
      days.append(li);
    }
    daily.replaceChildren(days.childElementCount?days:el("p","Kilden leverer ingen døgnprognose.","wall-muted"));
  });
}

function weatherMeasure(value, unit="") {
  return n(value)===null?"":number(value)+(unit?" "+unit:"");
}

function weatherPanel(title, className) {
  const panel=el("section","","wall-panel "+className);
  panel.append(el("h3",title));
  return panel;
}

export function compassBearing(value) {
  const names=["N","NØ","Ø","SØ","S","SV","V","NV"];
  if(typeof value==="number"&&Number.isFinite(value)&&value>=0&&value<=360)
    return {degrees:value%360,label:names[Math.round(value/45)%8]};
  if(typeof value!=="string")return null;
  const points=["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"];
  const index=points.indexOf(value.trim().toUpperCase().replace(/Ø/g,"E").replace(/V/g,"W"));
  return index<0?null:{degrees:index*22.5,label:points[index].replace(/E/g,"Ø").replace(/W/g,"V")};
}

function windCompass(attrs) {
  const compass=el("div","","wall-wind-compass"),bearing=compassBearing(attrs.wind_bearing);
  for(const [index,label] of ["N","Ø","S","V"].entries()){
    const mark=el("small",label);mark.dataset.point=String(index);compass.append(mark);
  }
  if(bearing){
    const pointer=el("span","▲","wall-wind-pointer");
    pointer.style.transform="rotate("+bearing.degrees+"deg)";
    pointer.setAttribute("aria-hidden","true");compass.append(pointer);
  }
  const speed=weatherMeasure(attrs.wind_speed,attrs.wind_speed_unit);
  const gust=weatherMeasure(attrs.wind_gust_speed,attrs.wind_speed_unit);
  const center=el("div","","wall-wind-center");
  center.append(el("strong",[speed,bearing?.label].filter(Boolean).join(" · ")||"—"));
  if(gust)center.append(el("small","Vindstød "+gust));
  compass.append(center);
  if(bearing)compass.setAttribute("aria-label","Vind fra "+bearing.label+" · "+bearing.degrees+" grader");
  return compass;
}

function moonDetails(now){
  const cycle=29.530588853,reference=Date.UTC(2000,0,6,18,14);
  const age=((+now-reference)/86400000%cycle+cycle)%cycle;
  const phases=["Nymåne","Tiltagende segl","Første kvarter","Tiltagende måne","Fuldmåne","Aftagende måne","Sidste kvarter","Aftagende segl"];
  const glyphs=["🌑","🌒","🌓","🌔","🌕","🌖","🌗","🌘"];
  const index=Math.round(age/cycle*8)%8;
  const lit=Math.round((1-Math.cos(2*Math.PI*age/cycle))*50);
  return el("div",glyphs[index]+" "+phases[index]+" · "+lit+" % belyst (beregnet)","wall-muted");
}
function solarDetails(sun, attrs, zone, now) {
  const rise=Date.parse(attrs.sunrise||sun?.attributes?.next_rising);
  const set=Date.parse(attrs.sunset||sun?.attributes?.next_setting);
  if(!Number.isFinite(rise)&&!Number.isFinite(set))return null;
  const today=dayKey(now,zone);
  const dateLabel=value=>{
    if(!Number.isFinite(value))return "—";
    const clock=timeText(value,zone);
    return dayKey(new Date(value),zone)===today?clock:dateText(value,zone,{weekday:"short"})+" "+clock;
  };
  const solar=el("div","","wall-solar"),arc=el("div","","wall-solar-arc");
  arc.setAttribute("aria-hidden","true");
  if(Number.isFinite(rise)&&Number.isFinite(set)&&rise<set&&dayKey(new Date(rise),zone)===dayKey(new Date(set),zone)){
    const fraction=Math.min(1,Math.max(0,(now-rise)/(set-rise)));
    if(now>=rise&&now<=set){
      const spot=el("span","☀","wall-solar-dot");
      spot.style.left=(100*fraction)+"%";spot.style.bottom=(Math.sqrt(Math.max(0,1-(2*fraction-1)**2))*100)+"%";arc.append(spot);
    }
  }
  solar.append(arc);
  const times=el("div","","wall-solar-times");
  for(const [label,value] of [["Solopgang",rise],["Solnedgang",set]]){
    const time=el("div");time.append(el("small",label),el("strong",dateLabel(value)));times.append(time);
  }
  solar.append(times);
  if(Number.isFinite(rise)&&Number.isFinite(set)&&rise<set&&dayKey(new Date(rise),zone)===dayKey(new Date(set),zone)){
    const minutes=Math.round((set-rise)/60000);
    solar.append(el("small","Dagslængde "+Math.floor(minutes/60)+" t "+minutes%60+" min","wall-muted"));
  }
  return solar;
}

function activeWeatherNotice(hass, widget, entity, now) {
  if(entity!==widget.entity||!widget.weatherWarning)return "";
  const warning=validState(hass,widget.weatherWarning);
  if(!warning||/^(off|none|normal|clear|false|0|no|ingen)$/i.test(String(warning.state).trim()))return "";
  const attrs=warning.attributes||{},expires=Date.parse(attrs.expires||attrs.valid_until),starts=Date.parse(attrs.onset||attrs.valid_from);
  if(Number.isFinite(expires)&&expires<=now||Number.isFinite(starts)&&starts>now)return "";
  const text=[attrs.headline,attrs.title,attrs.description,attrs.message,warning.state]
    .find(value=>typeof value==="string"&&value.trim()&&!/^(on|true|yes|\d+|)$/i.test(value.trim()));
  return text?.trim().slice(0,320)||"";
}

function weatherDetail(root,board,widget,header) {
  const design=widget.design||{};
  widget={...widget,design:{...design,weatherIconPack:design.weatherDetailPack||design.weatherIconPack,weatherBackground:design.weatherDetailBackground||design.weatherBackground}};
  const zone=board._hass.config?.time_zone||"UTC";
  const names=el("div","","wall-tabs wall-weather-tabs");
  names.setAttribute("aria-label","Vælg vejrsted");
  header.insertBefore(names,header.lastChild);
  const ids=Object.keys(board._hass.states).filter(id=>/^weather\.[a-z0-9_]+$/.test(id));
  const sources=[...new Set([widget.entity,...ids].filter(Boolean))].slice(0,6);
  let selected=sources.includes(widget.entity)?widget.entity:sources[0],generation=0;
  async function paint() {
    const current=++generation, entity=selected, state=validState(board._hass,entity), now=new Date();
    const rows=entity===widget.entity&&design.weatherDmi?await requestDmi(board,widget):{};
    if(current!==generation)return;
    const local=localWeather(state?.attributes||{},board._hass,widget.design);
    const {attrs,used}=mergeDmiWeather(local.attrs,rows);
    if(local.used.length)root.append(el("small","Lokale sensorer · "+local.used.join(", "),"wall-muted"));
    const [icon,condition]=weather(state?.state);
    const unit=attrs.temperature_unit||"";
    const temp=value=>n(value)===null?"—":number(value)+unit;
    root.dataset.condition=state?.state||"";
    applyWeatherVisual(root,widget,currentWeatherIconKey(state?.state,board._hass));
    root.replaceChildren();
    for(const control of names.children)control.setAttribute("aria-pressed",String(control.dataset.entity===selected));
    if(!state){
      root.append(el("p",selected?"Vejret er midlertidigt utilgængeligt for dette sted.":"Tilføj en vejrentitet i Home Assistant, fx Met.no.","wall-panel"));
      return;
    }
    const warning=activeWeatherNotice(board._hass,widget,selected,now);
    if(warning){
      const qualifier=board._hass.states[widget.weatherWarning]?.attributes?.friendly_name;
      root.append(el("div","⚠ "+(qualifier?qualifier+" · ":"Vejrvarsel · ")+warning,"wall-weather-alert"));
    }
    const main=el("div","","wall-weather-grid");
    const wind=weatherPanel("Nu & vind","wall-weather-now");
    const windBody=el("div","","wall-weather-now-body"),measured=el("div","","wall-current");
    const reading=el("div");
    reading.append(el("strong",temp(attrs.temperature)),el("span",condition));
    if(n(attrs.apparent_temperature)!==null)reading.append(el("small","Føles som "+temp(attrs.apparent_temperature),"wall-muted"));
    const extremes=el("small","","wall-muted");
    reading.append(extremes);
    measured.append(themedWeatherIcon(currentWeatherIconKey(state?.state,board._hass),widget,"wall-weather-icon"),reading);
    windBody.append(measured,windCompass(attrs));wind.append(windBody);

    const air=weatherPanel("Atmosfære & sol","wall-weather-air"),airBody=el("div","","wall-weather-air-body");
    const metrics=el("dl","","wall-weather-metrics");
    for(const [label,value] of [
      ["☂ Nedbør lige nu",weatherMeasure(attrs.precipitation_rate,"mm/h")],["◒ Luftfugtighed",weatherMeasure(attrs.humidity,"%")],["◉ Lufttryk",weatherMeasure(attrs.pressure,attrs.pressure_unit)],
      ["☀ UV-indeks",weatherMeasure(attrs.uv_index)],["☁ Skydække",weatherMeasure(attrs.cloud_coverage,"%")],
      ["◎ Sigtbarhed",weatherMeasure(attrs.visibility,attrs.visibility_unit)],["♧ Dugpunkt",weatherMeasure(attrs.dew_point,unit)]
    ])if(value){
      const term=el("dt",label),reading=el("dd",value);
      const ratio=label.includes("Luftfugtighed")?n(attrs.humidity):label.includes("Skydække")?n(attrs.cloud_coverage):label.includes("UV-indeks")&&n(attrs.uv_index)!==null?100*n(attrs.uv_index)/11:null;
      if(ratio!==null){const meter=document.createElement("meter");meter.min=0;meter.max=100;meter.value=Math.max(0,Math.min(100,ratio));meter.setAttribute("aria-label",label);reading.append(meter)}
      metrics.append(term,reading);
    }
    if(metrics.childElementCount)airBody.append(metrics);
    const sun=selected===widget.entity&&widget.weatherSun?validState(board._hass,widget.weatherSun):null;
    const solar=solarDetails(sun,attrs,zone,now);
    if(solar)airBody.append(solar);
    if(!design.weatherHideMoon)airBody.append(moonDetails(now));
    if(!airBody.childElementCount)airBody.append(el("p","Kilden leverer ingen atmosfære- eller soldata.","wall-muted"));
    air.append(airBody);
    const hours=weatherPanel("Time for time · næste 48 timer","wall-weather-hours");
    const rain=weatherPanel("Nedbør · næste 48 timer","wall-weather-rain");
    const daily=el("div","","wall-weather-week");
    const chartBody=el("div","Henter prognose…","wall-weather-hours-scroll");
    const rainBody=el("div","Henter prognose…");
    hours.append(chartBody);rain.append(rainBody);
    for(const [panel,hide] of [[wind,design.weatherHideWind],[air,design.weatherHideAir],[hours,design.weatherHideHours],[rain,design.weatherHideRain]])if(!hide)main.append(panel);
    const footer=el("small",(attrs.friendly_name||selected)+(Number.isFinite(Date.parse(state.last_updated))?
      " · Opdateret "+dateText(state.last_updated,zone,{day:"numeric",month:"short"})+" kl. "+timeText(state.last_updated,zone):""),"wall-muted");
    root.append(main);
    if(!design.weatherHideDaily)root.append(el("h3","Op til 10 dages prognose"),daily);
    root.append(footer);
    if(used.length)root.append(dmiAttribution(used,zone));
    for(const [param,label,unit,panel] of [["wind_max","Maks. vind seneste 10 min","m/s",wind],["sun_last1h_glob","Solskin seneste time","min",air],["radia_glob","Solindstråling","W/m²",air],["precip_past10min","Nedbør seneste 10 min","mm",rain]]){
      const row=rows?.[param];
      if(!row||!Number.isFinite(row.value)||!Number.isFinite(Date.parse(row.observed))||Date.now()-Date.parse(row.observed)>7200000)continue;
      const item=el("small","DMI · "+label+": "+(param.startsWith("precip")&&row.value===-.1?"< 0,1":number(row.value))+" "+unit+" · "+timeText(row.observed,zone),"wall-muted");
      item.title="Station "+row.station+" · "+row.distance_km+" km · DMI CC BY 4.0";panel.append(item);
    }
    const measuredRain=rows?.precip_past1h;
    if(measuredRain&&Number.isFinite(measuredRain.value)&&Date.now()-Date.parse(measuredRain.observed)<=7200000&&!design.weatherHideRain){
      rain.append(el("small","DMI · Målt nedbør seneste time: "+(measuredRain.value===-.1?"< 0,1":number(measuredRain.value))+" mm · "+timeText(measuredRain.observed,zone),"wall-muted"));
    }
    const relevant=()=>current===generation&&root.isConnected;
    requestForecast(board,selected,"daily").then(rows=>{
      if(!relevant())return;
      const days=el("div","","wall-days");
      const future=rows.filter(row=>Number.isFinite(Date.parse(row?.datetime))&&dayKey(new Date(row.datetime),zone)>=dayKey(now,zone)).slice(0,10);
      const today=future.find(row=>dayKey(new Date(row.datetime),zone)===dayKey(now,zone));
      if(today)extremes.textContent=[n(today.templow)!==null?"Min "+temp(today.templow):"",
        n(today.temperature)!==null?"Maks "+temp(today.temperature):""].filter(Boolean).join(" / ");
      for(const row of future){
        const [glyph,label]=weather(row.condition),day=el("div","","wall-day");
        day.title=label;
        day.append(el("b",dateText(row.datetime,zone,{weekday:"long"})),themedWeatherIcon(row.condition,widget,"wall-day-icon"),
          el("strong",temp(row.temperature)+(n(row.templow)!==null?" / "+temp(row.templow):"")));
        if(n(row.precipitation_probability)!==null)day.append(el("small",number(row.precipitation_probability,0)+" % nedbør","wall-muted"));
        days.append(day);
      }
      daily.replaceChildren(days.childElementCount?days:el("p","Kilden leverer ingen døgnprognose.","wall-muted"));
    });
    requestForecast(board,selected,"hourly").then(rows=>{
      if(!relevant())return;
      const future=rows.filter(row=>{
        const date=Date.parse(row?.datetime);
        return Number.isFinite(date)&&date>=+now-3600000&&date<+now+172800000;
      }).sort((a,b)=>Date.parse(a.datetime)-Date.parse(b.datetime));
      const points=future.slice(0,48);
      chartBody.replaceChildren(chart(points.map(row=>({
        value:row.temperature,label:timeText(row.datetime,zone),condition:row.condition,
        detail:n(row.precipitation_probability)===null?"":number(row.precipitation_probability,0)+" %",
      })),temp,"weather",widget));
      rainBody.replaceChildren();
      for(const [key,label,unit] of [["precipitation_probability","Sandsynlighed","%"],["precipitation","Nedbørsmængde",attrs.precipitation_unit||""]]){
        const wet=future.filter(row=>n(row[key])!==null);
        if(!wet.length)continue;
        rainBody.append(el("h4",label),chart(wet.map(row=>({value:row[key],label:timeText(row.datetime,zone)})),value=>weatherMeasure(value,unit),"precipitation"));
      }
      if(!rainBody.childElementCount)rainBody.textContent="Kilden har ingen timedata om nedbør.";
    });
  }
  for(const id of sources){
    const control=button(board._hass.states[id]?.attributes?.friendly_name||id,()=>{selected=id;paint()});
    control.dataset.entity=id;names.append(control);
  }
  paint();
  const timer=setInterval(()=>{
    if(!root.isConnected){clearInterval(timer);return}
    if(document.hidden)return;
    if(!document.hidden)paint();
  },300000);
  root.closest("dialog")?.addEventListener("close",()=>clearInterval(timer),{once:true});
}


function priceContent(root,board,widget,detail) {
  const region=widget.priceRegion||"auto",profile=board.newsProfileName();
  const zone=board._hass.config?.time_zone||"UTC";
  const key=profile+"/"+region;
  board.publicPrices??=new Map();
  const cached=board.publicPrices.get(key);
  const request=cached&&Date.now()-cached.time<300000?cached.request:
    board._hass.callWS({type:"tiny_liveboard/wall_prices",region,profile}).catch(()=>({}));
  if(!cached||request!==cached.request){
    board.publicPrices.delete(key);
    while(board.publicPrices.size>=16)board.publicPrices.delete(board.publicPrices.keys().next().value);
    board.publicPrices.set(key,{time:Date.now(),request});
  }
  root.append(el("p","Henter priser…","wall-muted"));
  request.then(({electricity,fuel})=>{
    if(!root.isConnected)return;
    const grid=el("div","","wall-price-grid");
    const energy=el("section","","wall-panel"),tank=el("section","","wall-panel");
    const powerState=validState(board._hass,widget.entity),fuelState=validState(board._hass,widget.fuelEntity);
    const powerUnit=powerState?.attributes?.unit_of_measurement||"kr./kWh";
    const fuelUnit=fuelState?.attributes?.unit_of_measurement||"kr./l";
    const price=(name,value,unit)=>el("strong",name+" · "+money(value)+(n(value)===null?"":" "+unit),"wall-price-value");
    const powerRows=powerState?dataRows(powerState,["raw_today","today","prices"]).map(entry=>({
      value:entry?.value??entry?.price??entry,date:entry?.start??entry?.datetime??entry?.time
    })):electricity?.today||[];
    energy.append(price("El",powerState?.state??electricity?.value,powerUnit));
    if(detail&&electricity?.average!=null&&!powerState)energy.append(el("p","Dagens gennemsnit · "+money(electricity.average)+" kr./kWh","wall-muted"));
    const remaining=powerRows.filter(row=>row.date&&Number.isFinite(Date.parse(row.date))&&Date.parse(row.date)>=Date.now()&&n(row.value)!==null);
    const cheapest=remaining.reduce((best,row)=>!best||Number(row.value)<Number(best.value)?row:best,null);
    if(cheapest)energy.append(el("small","Billigste kommende periode · "+timeText(cheapest.date,zone)+" · "+money(cheapest.value)+" "+powerUnit,"wall-muted"));
    if(powerState)energy.append(el("small",powerState.attributes?.friendly_name||widget.entity,"wall-muted"));
    if(detail)energy.append(el("h3","Prisudvikling i dag"));
    if(powerRows.length||detail)energy.append(chart(powerRows.slice(0,100).map(row=>({
      value:row.value,label:row.date?timeText(row.date,zone):""
    })),money));
    tank.append(price("Blyfri 95",fuelState?.state??fuel?.value,fuelUnit));
    if(fuelState)tank.append(el("small",fuelState.attributes?.friendly_name||widget.fuelEntity,"wall-muted"));
    else if(fuel){
      tank.append(el("small","OK · "+(fuel.name||"Station")+" · "+number(fuel.distance)+" km","wall-muted"));
      const stamp=typeof fuel.updated==="string"&&/(Z|[+-]\d{2}:?\d{2})$/.test(fuel.updated)?Date.parse(fuel.updated):NaN;
      const age=Date.now()-stamp;
      tank.append(el("small",Number.isFinite(stamp)&&age>=0?"Pris opdateret "+dateText(stamp,zone,{day:"numeric",month:"short"})+" kl. "+timeText(stamp,zone)+(age>86400000?" · over 24 timer gammel":""):"Prisens opdateringstid ikke bekræftet","wall-muted"));
      const history=(fuel.history||[]).filter(row=>n(row.value)!==null).sort((a,b)=>a.date.localeCompare(b.date));
      const previous=history.filter(row=>row.date<dayKey(new Date(),zone)).pop();
      if(previous&&n(fuel.value)!==null){
        const difference=Number(fuel.value)-Number(previous.value);
        tank.append(el("small",Math.abs(difference)<.005?"Uændret siden seneste registrerede dag":(difference>0?"+":"")+money(difference)+" kr./l siden "+previous.date,"wall-muted"));
      }
    }else tank.append(el("small","Ingen tilgængelig brændstofpris","wall-muted"));
    if(!powerState)energy.append(el("small","Energinet"+(electricity?.zone?" · "+electricity.zone:"")+" · Spotpris uden afgifter og tariffer","wall-muted"));
    if(detail){
      if(!powerState&&electricity?.quarters?.length)energy.append(el("h3","Spotpris pr. kvarter"),chart(electricity.quarters.map(row=>({value:row.value,label:timeText(row.date,zone)})),money));
      if(!powerState&&electricity?.history?.length)energy.append(el("h3","Seneste 30 dage"),chart(electricity.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
      if(!fuelState&&fuel?.history?.length){
        tank.append(el("h3","Seneste 30 dage"),chart(fuel.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
        tank.append(el("h3","Månedligt gennemsnit"),chart((fuel.months||[]).map(row=>({value:row.value,label:row.date})),money));
      }
      if(!fuelState)tank.append(el("small",fuel?"Kilde: OK · Historik opsamles fra første visning.":"Ingen pris fundet for en OK-station i nærheden.","wall-muted"));
    }
    grid.append(energy,tank);
    root.replaceChildren(grid);
  });
}

function shopLogo(key) {
  const logo=el("img","","wall-store-logo");
  logo.alt="";
  logo.src=new URL("./store-logos/"+key+".png?v=0.1.52",import.meta.url).href;
  logo.onerror=()=>{logo.hidden=true};
  return logo;
}

export function offerPeriod(item) {
  const parse=day=>{
    if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
    const date=new Date(day+"T12:00:00Z");
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===day?date:null;
  };
  const first=parse(item?.valid_from),last=parse(item?.valid_until);
  if(!first||!last||last<first)return "";
  const full=date=>dateText(date,"Europe/Copenhagen",{day:"numeric",month:"short",year:"numeric"});
  return first.getTime()===last.getTime()?full(first):
    (first.getUTCFullYear()===last.getUTCFullYear()?dateText(first,"Europe/Copenhagen",{day:"numeric",month:"short"}):full(first))+" – "+full(last);
}

function mobileQR(label,text,description) {
  const group=el("div","","wall-qr");
  const result=el("div"),show=button(label,async()=>{
    if(result.childElementCount){result.replaceChildren();return}
    show.disabled=true;
    try{
      const value=text();
      if(!value)return;
      const {renderQR}=await import("./qr.js?v=0.1.52");
      if(group.isConnected)result.append(renderQR(value,description),el("small",description));
    }catch(error){result.append(el("small",error instanceof RangeError?error.message:"QR-koden kunne ikke vises."))}
    finally{show.disabled=false}
  });
  group.append(show,result);
  return group;
}

function activeOffer(item,today) {
  if(typeof item?.name!=="string"||!item.name.trim()||typeof item.image!=="string"||
    !["string","number"].includes(typeof item.price)||String(item.price).trim()===""||
    n(item.price)===null||Number(item.price)<0||Number(item.price)>100000||
    !offerPeriod(item)||item.valid_from>today||item.valid_until<today)return null;
  try{
    const url=new URL(item.image);
    if(url.protocol!=="https:"||url.username||url.password||url.pathname==="/")return null;
    return url.href;
  }catch{return null}
}

function shopContent(root,board,widget,expanded) {
  let query="",category="",selection="all",sortMode="default",limit=48;
  const results=new Map(),failedImages=new Set(),pending=new Set(),statuses=new Map();
  const tabs=el("div","","wall-store-tabs"),cards=el("div","","wall-offer-grid"),message=el("p","","wall-muted");
  const sourceStatus=el("p","","wall-muted");sourceStatus.setAttribute("role","status");
  const filters=el("div","","wall-tabs wall-shop-filters");
  const search=el("input","","wall-store-search");
  search.type="search";search.placeholder="Søg efter en vare";search.setAttribute("aria-label","Søg efter en vare");
  const main=el("div","","wall-shop-main");
  const markets=Object.keys(STORES);
  const zone="Europe/Copenhagen";
  let loadedDay=dayKey(new Date(),zone);
  function paint() {
    if(!root.isConnected)return;
    const today=dayKey(new Date(),zone);
    const available=new Map();
    const valid=items=>{
      const seen=new Set();
      return items.flatMap(item=>{
        const image=activeOffer(item,today);
        if(!image||failedImages.has(image))return [];
        const key=JSON.stringify([item.name.trim().toLocaleLowerCase("da-DK"),Number(item.price),item.valid_from,item.valid_until,item.description||""]);
        if(seen.has(key))return [];
        seen.add(key);return [{item,image}];
      });
    };
    for(const key of markets){
      const state=validState(board._hass,widget.offerSources?.[key]);
      const supplied=valid(dataRows(state,["offers","items"]));
      const rows=supplied.length?supplied:valid(results.get(key)||[]);
      if(rows.length)available.set(key,rows);
    }
    if(selection!=="all"&&!available.has(selection))selection="all";
    for(const control of tabs.children){
      const key=control.dataset.shop;
      control.hidden=key==="all"?available.size<2:!available.has(key);
      control.setAttribute("aria-pressed",String(key===selection));
    }
    tabs.hidden=!available.size;
    search.hidden=!available.size;
    const groups=selection==="all"?[...available]:[[selection,available.get(selection)]];
    const rows=groups.flatMap(([key,items])=>items.map((row,index)=>({key,index,...row})));
    rows.sort((a,b)=>a.index-b.index);
    filters.replaceChildren();
    const categories=[...new Set(rows.map(({item})=>item.category).filter(value=>typeof value==="string"&&value.trim()))].sort();
    if(!categories.includes(category))category="";
    if(expanded&&categories.length){
      for(const key of ["",...categories]){
        const choice=button(key||"Alle kategorier",()=>{category=key;paint()});
        choice.setAttribute("aria-pressed",String(category===key));filters.append(choice);
      }
    }
    const matching=rows.filter(({item})=>(!category||item.category===category)&&
      [item.name,item.description].some(text=>typeof text==="string"&&text.toLocaleLowerCase("da-DK").includes(query)));
    if(sortMode==="price")matching.sort((a,b)=>Number(a.item.price)-Number(b.item.price));
    if(sortMode==="expiry")matching.sort((a,b)=>a.item.valid_until.localeCompare(b.item.valid_until));
    cards.replaceChildren();
    for(const {key,item,image} of matching.slice(0,expanded?limit:3)){
      const row=el("article","","wall-offer-row"),product=el("div","","wall-offer-product");
      const brand=el("div","","wall-offer-brand");brand.append(shopLogo(key),el("span",STORES[key]));product.append(brand);
      product.append(el("strong",item.name));
      if(expanded&&typeof item.description==="string")product.append(el("small",item.description.slice(0,160),"wall-muted"));
      if(expanded&&typeof item.note==="string")product.append(el("small",item.note.slice(0,160),"wall-muted"));
      product.append(el("small","Gælder "+offerPeriod(item),"wall-offer-dates"));
      const visual=el("img","","wall-product-image");
      visual.alt="";visual.loading="lazy";visual.referrerPolicy="no-referrer";
      visual.onerror=()=>{if(row.isConnected){failedImages.add(image);paint()}};
      visual.src=image;
      row.append(product,el("b",money(item.price)+" kr."),visual);
      cards.append(row);
    }
    if(expanded&&matching.length>limit)cards.append(button("Vis flere tilbud ("+(matching.length-limit)+")",()=>{limit+=48;paint()}));
    message.hidden=!!matching.length;
    message.textContent=pending.size?"Henter tilbud…":query&&available.size?"Ingen varer matcher søgningen.":
      "Ingen gyldige tilbud med billede lige nu.";
    const issues=[...new Set(statuses.values())];
    sourceStatus.hidden=!issues.length;
    sourceStatus.textContent=issues.map(status=>({
      prej_auth:"Prej-nøglen blev afvist. Kontrollér nøglen i integrationens indstillinger.",
      prej_quota:"Prej har nået sin forespørgselsgrænse. Der prøves automatisk igen.",
      prej_unavailable:"Nogle tilbud fra Prej er midlertidigt utilgængelige."
    })[status]).join(" ");
  }
  async function load(key) {
    if(pending.has(key))return;
    pending.add(key);
    board.wallOffers??=new Map();
    const profile=board.newsProfileName(),cacheKey=profile+"/"+key;
    const previous=board.wallOffers.get(cacheKey);
    const request=previous&&loadedDay===previous.day&&Date.now()-previous.time<300000?previous.request:
      board._hass.callWS({type:"tiny_liveboard/offers",retailer:key,profile}).catch(()=>({items:[]}));
    if(!previous||request!==previous.request){
      if(board.wallOffers.size>=24)board.wallOffers.delete(board.wallOffers.keys().next().value);
      board.wallOffers.set(cacheKey,{time:Date.now(),day:loadedDay,request});
    }
    const result=await request;
    pending.delete(key);
    results.set(key,Array.isArray(result?.items)?result.items:[]);
    if(result?.status)statuses.set(key,result.status);
    else statuses.delete(key);
    paint();
  }
  function select(key) {selection=key;category="";paint()}
  if(expanded){
    const chooseAll=button("Alle butikker",()=>select("all"));chooseAll.dataset.shop="all";tabs.append(chooseAll);
    for(const key of markets){
      const choose=button("",()=>select(key));
      choose.append(shopLogo(key),el("span",STORES[key]));choose.dataset.shop=key;tabs.append(choose);
    }
    search.oninput=()=>{query=search.value.trim().toLocaleLowerCase("da-DK");limit=48;paint()};
    const sort=el("select");sort.setAttribute("aria-label","Sortér tilbud");for(const [value,label] of [["default","Butiksrækkefølge"],["price","Laveste pris"],["expiry","Udløber først"]])sort.add(new Option(label,value));sort.onchange=()=>{sortMode=sort.value;limit=48;paint()};
    main.append(filters,cards,message,sourceStatus);
    root.append(search,sort,tabs,main);
  }else{
    root.append(cards,message);
    if(!board.previewMode)root.append(button("Se alle tilbud",()=>openWallView(board,"wall-offers",widget)));
  }
  for(const key of markets)void load(key);
  // A card can be constructed before being attached to the dashboard.
  queueMicrotask(paint);
  if(expanded||!board.previewMode){
    let updated=Date.now();
    const timer=setInterval(()=>{
      if(!root.isConnected){clearInterval(timer);return}
      if(document.hidden)return;
      const now=Date.now(),today=dayKey(new Date(now),zone);
      if(loadedDay!==today||now-updated>=300000){
        loadedDay=today;updated=now;
        failedImages.clear();
        for(const key of markets)void load(key);
        paint();
      }
    },15000);
    root.closest("dialog")?.addEventListener("close",()=>clearInterval(timer),{once:true});
  }
}

function newsContent(root, board, items, widget, header) {
  const tabs=el("div","","wall-tabs"),list=el("div","","wall-headlines");
  const lead=el("article","","wall-panel wall-news-lead"),more=el("div","","wall-news-more"),reader=el("aside","","wall-panel wall-news-peek");
  const controls=el("div","","wall-news-controls"),search=el("input","","wall-store-search"),status=el("small","","wall-muted");
  search.type="search";search.placeholder="Søg i nyheder";search.setAttribute("aria-label","Søg i nyheder");
  status.setAttribute("role","status");
  const report=text=>{status.textContent=text;status.hidden=!text};
  const profile=board.newsProfileName();
  const api=(action,url="")=>board._hass.callWS({type:"tiny_liveboard/news_archive",profile,action,url});
  const zone=board._hass.config?.time_zone||"UTC";
  const sources=el("select");sources.setAttribute("aria-label","Nyhedskilde");
  let saved=[],filter="",current=null,reading=0,query="",source="";
  let readingSize=18;
  try{readingSize=Math.max(14,Math.min(36,Number(localStorage.getItem("tiny-liveboard-article-size"))||18))}catch{}
  const sourceName=item=>item.publisher||item.source||"";
  const filters=[["","Alle"],["Indland","Indland"],["Udland","Udland"],["Trafik","Vejr & trafik"],["Teknologi","Teknologi"],["Sport","Sport"],["*","Gemte"]];
  const meta=item=>[item.publisher||item.source,item.published?
    dateText(item.published*1000,zone,{day:"numeric",month:"short"})+" "+timeText(item.published*1000,zone):""].filter(Boolean).join(" · ");
  function imageFor(item) {
    if(typeof item.image!=="string")return null;
    try{
      const url=new URL(item.image);
      if(url.protocol!=="https:"||url.username||url.password)return null;
      const image=el("img");image.src=url.href;image.alt="";image.loading="lazy";image.referrerPolicy="no-referrer";
      image.onerror=()=>image.remove();return image;
    }catch{return null}
  }
  function bookmark(item) {
    const marked=saved.some(row=>row.url===item.url);
    const control=button(marked?"★":"☆",async()=>{
      control.disabled=true;
      try{
        const result=await api(marked?"delete":"save",item.url);
        saved=Array.isArray(result?.items)?result.items:(await api("list")).items||[];
        paint();
      }catch{report("Bogmærket kunne ikke opdateres.");control.disabled=false}
    });
    const label=marked?"Fjern bogmærke":"Gem artikel";
    control.setAttribute("aria-label",label);control.title=label;
    return control;
  }
  function peek(item) {
    const generation=++reading;
    reader.replaceChildren(el("h3","Artikel · hurtigvisning"));
    if(!item){reader.append(el("p","Vælg en artikel for at læse den her.","wall-muted"));return}
    const details=el("div","","wall-news-peek-meta");
    details.append(el("small",meta(item),"wall-muted"));
    const actions=el("div","","wall-news-reader-actions");
    const text=el("p",item.body||"Kilden leverer kun overskriften.","wall-news-preview-text");
    const setSize=delta=>{
      readingSize=Math.max(14,Math.min(36,readingSize+delta));
      text.style.fontSize=readingSize+"px";
      if(delta)try{localStorage.setItem("tiny-liveboard-article-size",String(readingSize))}catch{}
    };
    for(const [label,hint,delta] of [["A−","Mindre artikeltekst",-2],["A+","Større artikeltekst",2]]){
      const size=button(label,()=>setSize(delta));size.setAttribute("aria-label",hint);actions.append(size);
    }
    if(item.url)actions.append(bookmark(item));
    details.append(actions);setSize(0);
    reader.append(details,el("h3",item.title),text);
    const original=item.original_url||item.url;
    if(/^https?:\/\//i.test(original||"")){
      const link=el("a","Åbn hos nyhedskilden ↗","wall-button wall-offer-link");
      link.href=original;link.target="_blank";link.rel="noopener noreferrer";reader.append(link,
        mobileQR("Læs på mobil · QR",()=>link.href,"Scan linket til nyhedskilden"));
    }
    if(item.url&&!item.article_complete){
      void board._hass.callWS({type:"tiny_liveboard/news_article",profile,url:item.url}).then(data=>{
        if(generation!==reading||!reader.isConnected)return;
        const body=data?.article||data?.body;
        if(typeof body==="string"&&body!==item.title&&body.length>(item.body||"").length)text.textContent=body;
      },()=>{});
    }
  }
  function paint() {
    const names=[...new Set((filter==="*"?saved:items).map(sourceName).filter(Boolean))].sort();
    if(!names.includes(source))source="";
    sources.replaceChildren(new Option("Alle kilder",""),...names.map(name=>new Option(name,name)));
    sources.value=source;sources.hidden=!names.length;
    tabs.replaceChildren();
    for(const [key,label] of filters){
      const choice=button(label+(key==="*"&&saved.length?" ("+saved.length+")":""),()=>{filter=key;paint()});
      choice.setAttribute("aria-pressed",String(filter===key));tabs.append(choice);
    }
    const token=value=>String(value||"").toLocaleLowerCase("da-DK");
    const matches=(filter==="*"?saved:items.filter(item=>!filter||
      (filter==="Trafik"?/trafik|vejr/i:new RegExp(filter,"i")).test([item.source,item.publisher,...(item.categories||[])].join(" "))))
      .filter(item=>(!source||sourceName(item)===source)&&token([item.title,item.body,item.source,item.publisher].join(" ")).includes(query)).slice(0,40);
    current=matches.find(item=>item===current||(current?.url&&item.url===current.url))||matches[0]||null;
    lead.replaceChildren();more.replaceChildren();
    for(const [index,item] of matches.entries()){
      const card=index===0?lead:el("article","","wall-panel");
      const image=imageFor(item);
      if(image)card.append(image);
      const content=el("div");
      content.append(el("small",meta(item),"wall-muted"));
      const select=button(item.title,()=>{current=item;peek(item)});
      select.classList.add("wall-news-select");
      content.append(select);
      if(item.body)content.append(el("p",item.body.slice(0,index===0?260:115)));
      card.append(content);
      if(item.url)card.append(bookmark(item));
      if(index)more.append(card);
    }
    if(!matches.length)lead.append(el("p","Ingen artikler i denne visning.","wall-muted"));
    peek(current);
  }
  const refresh=button("Opdatér",async()=>{
    refresh.disabled=true;
    report("");
    try{
      const fresh=await board._hass.callWS({type:"tiny_liveboard/news",profile,...(widget.newsFeeds?.length?{feeds:widget.newsFeeds}:{})});
      if(root.isConnected){items=fresh.items||[];paint()}
    }catch{report("Nyhederne kunne ikke opdateres.")}
    finally{refresh.disabled=false}
  });
  search.oninput=()=>{query=search.value.trim().toLocaleLowerCase("da-DK");paint()};
  sources.onchange=()=>{source=sources.value;paint()};
  controls.append(search,sources,refresh);
  header.insertBefore(controls,header.lastElementChild);
  list.append(lead,more,reader);root.append(status,tabs,list);
  status.hidden=true;
  paint();
  void api("list").then(result=>{if(root.isConnected){saved=result.items||[];paint()}},()=>{});
}

function agendaForm(zone, date, profile, board, saved) {
  const toolbar=el("div","","wall-agenda-tools");
  const form=el("form","","wall-agenda-form");
  form.hidden=true;
  const status=el("p","","wall-agenda-status");
  status.setAttribute("role","status");
  const guidance=el("p","","wall-muted");
  guidance.hidden=true;
  const target=el("select"),kind=el("select");
  target.required=true;
  target.setAttribute("aria-label","Kalender");
  kind.setAttribute("aria-label","Type");
  kind.add(new Option("Aftale med klokkeslæt","timed"));
  kind.add(new Option("Heldagsbegivenhed","day"));
  kind.add(new Option("Fødselsdag · årlig","birthday"));
  const field=(type,value="",limit=0)=>{
    const node=el("input");
    node.type=type;
    node.value=value;
    if(limit)node.maxLength=limit;
    return node;
  };
  const title=field("text","",300),start=field("date"),end=field("date");
  const from=field("time","09:00"),to=field("time","10:00");
  const location=field("text","",300),notes=el("textarea");
  notes.maxLength=2000;
  notes.rows=2;
  title.required=start.required=true;
  start.max=end.max="9998-12-30";
  const wrap=(name,node)=>{
    const label=el("label");
    label.append(el("span",name),node);
    return label;
  };
  const lastDay=wrap("Slutdato (sidste dag)",end),starts=wrap("Fra kl.",from),ends=wrap("Til kl.",to);
  function mode() {
    const timed=kind.value==="timed", birthday=kind.value==="birthday";
    lastDay.hidden=birthday;end.required=!birthday;
    starts.hidden=ends.hidden=!timed;from.required=to.required=timed;
    end.min=start.value;
  }
  kind.onchange=mode;
  start.onchange=()=>{if(end.value<start.value)end.value=start.value;mode()};
  const add=button("+ Ny aftale",()=>{
    if(!form.hidden)return;
    start.value=end.value=date();
    if(preferredId)target.value=preferredId;
    status.textContent="";
    form.hidden=false;
    mode();
    title.focus();
  });
  const save=button("Gem i kalender",null);
  save.type="submit";
  const cancel=button("Annuller",()=>{form.reset();form.hidden=true;mode();add.focus()});
  const actions=el("div","","wall-agenda-tools");
  actions.append(save,cancel);
  form.append(wrap("Kalender",target),wrap("Type",kind),wrap("Titel",title),wrap("Startdato",start),lastDay,starts,ends,
    wrap("Sted (valgfrit)",location),wrap("Noter (valgfrit)",notes),actions);
  const local=el("small","Tidszone: "+zone),defaultLabel=el("small");
  const google=el("a","Åbn Google Kalender ↗","wall-button wall-offer-link");
  google.href="https://calendar.google.com/";google.target="_blank";google.rel="noopener noreferrer";
  toolbar.append(add,defaultLabel,local,google);
  let preferredId="";
  let busy=false;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy||!target.value)return;
    const type=kind.value;
    const startDate=start.value, targetId=target.value;
    const until=type==="birthday"?startDate:type==="day"?offsetDay(end.value,1):end.value;
    busy=save.disabled=cancel.disabled=true;
    status.textContent="Gemmer…";
    try{
      await board._hass.callWS({type:"tiny_liveboard/calendar_create",profile,entity:targetId,
        summary:title.value,start:startDate,end:until,start_time:from.value,end_time:to.value,
        all_day:type!=="timed",birthday:type==="birthday",location:location.value,description:notes.value});
      form.reset();form.hidden=true;
      status.textContent="Gemt i kalenderen.";
      saved(type==="birthday"?null:startDate);
      add.focus();
    }catch(error){status.textContent=error?.message||"Kunne ikke gemme. Kontrollér kalenderen, før du prøver igen."}
    finally{busy=false;save.disabled=!target.value;cancel.disabled=false}
  };
  function targets(items,preferred) {
    preferredId=items.some(item=>item.id===preferred)?preferred:"";
    defaultLabel.textContent=preferredId?"Nye aftaler: "+items.find(item=>item.id===preferredId).name:"";
    const selected=target.value,next=items.map(({id,name})=>new Option(name,id));
    if(JSON.stringify([...target.options].map(option=>[option.value,option.text]))!==JSON.stringify(next.map(option=>[option.value,option.text]))){
      target.replaceChildren(...next);
      if(next.some(option=>option.value===selected))target.value=selected;
    }
    save.disabled=busy||!target.value;
    guidance.hidden=!!target.value;
    guidance.textContent="Vælg en kalender med skriveadgang i Studio → Datakilder → Kalender. Hvis kalenderen allerede er valgt, skal du kontrollere Home Assistants skriveadgang og deling i Google.";
    add.disabled=!target.value;
  }
  add.disabled=true;
  return {nodes:[toolbar,form,status,guidance],targets};
}

function agendaMinute(value,zone) {
  const format=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const [hour,minute]=format.format(new Date(value*1000)).split(":").map(Number);
  return hour*60+minute;
}

function agendaTimeGrid(grid,events,start,count,zone,titleOf) {
  const now=new Date(),today=dayKey(now,zone);
  const columns=Array.from({length:count},(_,index)=>{
    const date=offsetDay(start,index);
    const relevant=events.filter(event=>event.startDay<=date&&(event.endDay||event.startDay)>=date);
    const blocks=relevant.filter(event=>!event.allDay&&Number.isFinite(event.when)&&Number.isFinite(event.until))
      .map(event=>{
        const begin=event.startDay<date?0:agendaMinute(event.when,zone);
        const end=(event.endDay||event.startDay)>date?1440:agendaMinute(event.until,zone)||1440;
        return {event, begin, end:Math.max(begin+12,end)};
      }).sort((a,b)=>a.begin-b.begin);
    return {date,relevant,blocks};
  });
  const all=columns.flatMap(column=>column.blocks);
  const low=Math.max(0,Math.floor(Math.min(8*60,...all.map(block=>block.begin))/60)*60);
  const high=Math.min(1440,Math.ceil(Math.max(21*60,...all.map(block=>block.end))/60)*60);
  const scale=minute=>100*(minute-low)/(high-low);
  const sheet=el("div","","wall-agenda-grid");
  sheet.style.setProperty("--calendar-columns",String(count));
  sheet.style.setProperty("--calendar-hour",100*60/(high-low)+"%");
  sheet.style.minWidth=count>1?(58+count*110)+"px":"0";
  const labels=el("div","","wall-agenda-hours-labels");
  labels.append(el("div","","wall-agenda-day-header"),el("div","","wall-agenda-all"));
  const slots=el("div","","wall-agenda-time");
  for(let minute=low;minute<high;minute+=60){
    const stamp=el("span",String(minute/60).padStart(2,"0")+":00");
    stamp.style.top=scale(minute)+"%";slots.append(stamp);
  }
  labels.append(slots);sheet.append(labels);
  for(const column of columns){
    const col=el("section","","wall-agenda-column");
    if(column.date===today)col.classList.add("today");
    const head=el("h3",dateText(column.date+"T12:00:00Z",zone,{weekday:"short",day:"numeric",month:"short"}),"wall-agenda-day-header");
    const fixed=el("div","","wall-agenda-all");
    for(const event of column.relevant.filter(event=>event.allDay)){
      const item=el("div",event.title,"wall-event");item.dataset.tint=String(titleOf(event.entity));
      if(event.holiday)item.classList.add("wall-holiday");
      item.title=event.title;fixed.append(item);
    }
    const body=el("div","","wall-agenda-time");
    const lanes=[];
    for(const block of column.blocks){
      let lane=lanes.findIndex(end=>end<=block.begin);
      if(lane<0)lane=lanes.length;
      lanes[lane]=block.end;block.lane=lane;
    }
    for(const {event,begin,end,lane} of column.blocks){
      const item=el("div","","wall-event wall-agenda-time-block");
      item.dataset.tint=String(titleOf(event.entity));
      const range=timeText(event.when*1000,zone)+"–"+timeText(event.until*1000,zone);
      item.title=range+" · "+event.title+(event.location?" · "+event.location:"");
      item.style.top=scale(begin)+"%";
      item.style.height=Math.max(3,scale(Math.min(end,high))-scale(begin))+"%";
      item.style.left=(lane*100/lanes.length)+"%";
      item.style.width=(100/lanes.length)+"%";
      item.append(el("small",range),el("strong",event.title));
      body.append(item);
    }
    const minute=agendaMinute(+now/1000,zone);
    if(column.date===today&&minute>=low&&minute<=high){
      const line=el("div",timeText(now,zone),"wall-agenda-nowline");
      line.style.top=scale(minute)+"%";body.append(line);
    }
    col.append(head,fixed,body);sheet.append(col);
  }
  grid.replaceChildren(sheet);
}

function agendaContent(root,board,dialog,header) {
  const zone=board._hass.config?.time_zone||"UTC";
  const profile=board.newsProfileName();
  const today=()=>dayKey(new Date(),zone);
  let start=today(),month=start.slice(0,7),generation=0,mode="four",monthButtons=[];
  const omitted=new Set();
  const views=el("div","","wall-tabs wall-agenda-views");
  const sourceControls=el("div","","wall-agenda-sources");
  const visibleCount=()=>mode==="day"?1:mode==="week"?7:4;
  const firstDay=()=>{
    if(mode!=="week")return start;
    const weekday=(new Date(start+"T12:00:00Z").getUTCDay()+6)%7;
    return offsetDay(start,-weekday);
  };
  for(const [key,label] of [["day","Dag"],["four","4 dage"],["week","Uge"],["month","Måned"]]){
    const control=button(label,()=>{mode=key;paint()});
    control.dataset.mode=key;views.append(control);
  }
  header.insertBefore(views,header.lastChild);
  const grid=el("div","","wall-agenda-scroll"),side=el("aside","","wall-agenda-sidebar"),layout=el("div","","wall-agenda");
  const upcoming=el("div","","wall-upcoming");
  const editor=agendaForm(zone,()=>start,profile,board,date=>{
    board.agendaState=null;
    board.refreshAgendaWidgets();
    if(date){start=date;month=date.slice(0,7)}
    paint();
  });
  layout.append(grid,side);root.append(...editor.nodes,layout);
  function paint() {
    for(const control of views.children)control.setAttribute("aria-pressed",String(control.dataset.mode===mode));
    grid.replaceChildren(el("p","Henter kalender…","wall-muted"));
    const first=new Date(month+"-01T12:00:00Z"),next=new Date(first);
    next.setUTCMonth(next.getUTCMonth()+1);
    const goMonth=delta=>{
      const target=new Date(first);target.setUTCMonth(target.getUTCMonth()+delta);
      month=target.toISOString().slice(0,7);start=month+"-01";paint();
    };
    const navigation=el("div","","wall-month-nav");
    const previous=button("‹",()=>goMonth(-1)),following=button("›",()=>goMonth(1));
    previous.setAttribute("aria-label","Forrige måned");following.setAttribute("aria-label","Næste måned");
    navigation.append(previous,el("strong",dateText(first,zone,{month:"long",year:"numeric"})),following);
    const dates=el("div","","wall-month");
    for(const label of ["M","T","O","T","F","L","S"])dates.append(el("small",label));
    for(let i=0;i<(first.getUTCDay()+6)%7;i++)dates.append(el("span"));
    monthButtons=[];
    for(let d=first;d<next;d=new Date(d.getTime()+86400000)){
      const key=d.toISOString().slice(0,10), label=dateText(d,zone,{dateStyle:"full"});
      const select=button(String(d.getUTCDate()),()=>{start=key;paint()});
      select.setAttribute("aria-label",label);
      select.setAttribute("aria-pressed",String(key===start));
      dates.append(select);monthButtons.push([key,select,label]);
    }
    side.replaceChildren(navigation,dates,button("I dag",()=>{start=today();month=start.slice(0,7);paint()}),
      el("h3","Næste begivenheder"),upcoming,sourceControls);
    upcoming.textContent="Henter kalender…";
    void load();
  }
  async function load() {
    const current=++generation;
    const nextMonth=new Date(month+"-01T12:00:00Z");
    nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
    try{
      const rangeStart=firstDay()<month+"-01"?firstDay():month+"-01";
      const result=await board._hass.callWS({type:"tiny_liveboard/calendar",profile,start:rangeStart,
        end:offsetDay(nextMonth.toISOString().slice(0,10),7)});
      if(current!==generation||!dialog.open)return;
      editor.targets(result.writable||[],result.preferred);
      const sourceIds=[...new Set((result.items||[]).map(event=>event.entity).filter(Boolean))].sort();
      const tint=id=>Math.max(0,sourceIds.indexOf(id))%4;
      sourceControls.replaceChildren();
      if(sourceIds.length)sourceControls.append(el("h3","Kalendere"));
      for(const id of sourceIds){
        const label=el("label"),check=el("input");
        check.type="checkbox";check.checked=!omitted.has(id);
        const name=board._hass.states[id]?.attributes?.friendly_name||id;
        label.append(check,el("span",name));sourceControls.append(label);
        check.onchange=()=>{if(check.checked)omitted.delete(id);else omitted.add(id);renderEvents()};
      }
      function renderEvents(){
        const events=(result.items||[]).filter(event=>!omitted.has(event.entity));
        const occurs=(event,day)=>event.startDay<=day&&(event.endDay||event.startDay)>=day;
        for(const [key,select,label] of monthButtons){
          const relevant=events.filter(event=>occurs(event,key));
          select.classList.toggle("wall-has-event",relevant.length>0);
          const holidays=relevant.filter(event=>event.holiday).map(event=>event.title);
          select.classList.toggle("wall-holiday",holidays.length>0);
          select.setAttribute("aria-label",[label,...holidays].join(" · "));
          select.title=holidays.join(", ");
        }
        if(mode==="month"){
          const overview=el("div","","wall-agenda-month-cells");
          for(const label of ["Man","Tir","Ons","Tor","Fre","Lør","Søn"])overview.append(el("strong",label));
          const first=new Date(month+"-01T12:00:00Z");
          for(let index=0;index<(first.getUTCDay()+6)%7;index++)overview.append(el("span"));
          for(const [date] of monthButtons){
            const cell=button(date.slice(-2),()=>{start=date;mode="day";paint()});
            for(const event of events.filter(item=>occurs(item,date)).slice(0,3)){
              const label=el("small",event.title,"wall-event");
              label.dataset.tint=String(tint(event.entity));label.title=event.title;cell.append(label);
            }
            if(date===today())cell.classList.add("today");
            overview.append(cell);
          }
          grid.replaceChildren(overview);
        }else agendaTimeGrid(grid,events,firstDay(),visibleCount(),zone,tint);
        upcoming.replaceChildren();
        for(const event of events.filter(event=>event.until*1000>Date.now()&&(event.endDay||event.startDay)>=start).slice(0,6))
          upcoming.append(el("p",dateText(event.when*1000,zone,{day:"numeric",month:"short"})+" · "+
            (event.holiday?"Helligdag":event.allDay?"Hele dagen":timeText(event.when*1000,zone))+" · "+event.title));
        if(!upcoming.childElementCount)upcoming.textContent="Ingen kommende begivenheder i perioden.";
        if(result.unavailable)upcoming.append(el("p","En valgt kalender er midlertidigt utilgængelig.","wall-muted"));
      }
      renderEvents();
    }catch{
      if(current===generation&&dialog.open)upcoming.textContent="Kalenderen kunne ikke hentes.";
    }
  }
  paint();
  const timer=setInterval(()=>{
    if(!dialog.isConnected||!dialog.open){clearInterval(timer);return}
    if(!document.hidden)void load();
  },120000);
  dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
}

const DEVICE_STATE={on:"Tændt",off:"Slukket",standby:"Standby",playing:"Afspiller",paused:"Sat på pause",idle:"Klar"};
const MEDIA_POWER_ON=128,MEDIA_POWER_OFF=256,MEDIA_SOURCE=2048;

function deviceContent(root,board,widget) {
  const grid=el("div","","wall-device-grid"),notice=el("p","","wall-muted");
  notice.setAttribute("role","status");root.append(grid,notice);
  const pending=new Set(),tiles=new Map();
  function draw() {
    for(const id of widget.wallDevices||[]){
      const current=board._hass.states[id],domain=id.split(".")[0],data=current?.attributes||{};
      const available=current&&!["unavailable","unknown"].includes(current.state);
      const features=Number(data.supported_features)||0;
      const signature=JSON.stringify([current?.state,data.friendly_name,data.source,data.source_list,features,pending.has(id)]);
      if(tiles.get(id)?.signature===signature)continue;
      const card=el("article","","wall-panel wall-device");
      const heading=el("h3",data.friendly_name||id);
      const label=el("p",available?(DEVICE_STATE[current.state]||current.state):"Utilgængelig","wall-device-state");
      card.append(heading,label);
      const send=async(service,args={})=>{
        if(pending.has(id))return;
        pending.add(id);notice.textContent="";draw();
        try{await board._hass.callService(domain,service,{entity_id:id,...args})}
        catch{notice.textContent="Home Assistant kunne ikke ændre "+(data.friendly_name||id)+"."}
        finally{pending.delete(id);if(root.isConnected)draw()}
      };
      if(available){
        const off=["off","standby"].includes(current.state);
        if(domain!=="media_player"||features&(off?MEDIA_POWER_ON:MEDIA_POWER_OFF)){
          const power=button(off?"Tænd":"Sluk",()=>send(off?"turn_on":"turn_off"));
          power.disabled=pending.has(id);card.append(power);
        }
        if(domain==="media_player"&&(features&MEDIA_SOURCE)&&Array.isArray(data.source_list)){
          const sources=el("div","","wall-tabs");
          for(const name of data.source_list.filter(name=>typeof name==="string").slice(0,20)){
            const choose=button(name,()=>send("select_source",{source:name}));
            choose.setAttribute("aria-pressed",String(name===data.source));choose.disabled=pending.has(id);sources.append(choose);
          }
          card.append(sources);
        }
      }
      const previous=tiles.get(id)?.card;
      if(previous)previous.replaceWith(card);else grid.append(card);
      tiles.set(id,{signature,card});
    }
  }
  draw();
  const timer=setInterval(()=>{
    if(!root.isConnected){clearInterval(timer);return}
    if(document.hidden)return;
    if(!document.hidden)draw();
  },2000);
  root.closest("dialog")?.addEventListener("close",()=>clearInterval(timer),{once:true});
}

export function paintWallStatus(root, board, widget, force=false) {
  const zone=board._hass.config?.time_zone||"UTC", state=validState(board._hass,widget.entity);
  const date=new Date(),day=dayKey(date,zone);
  const travel=validState(board._hass,widget.wallTravel), message=validState(board._hass,widget.wallMessage);
  const next=board.agendaState?.items?.find(item=>!item.allDay&&item.when*1000>=+date&&item.when*1000<=+date+90*60000);
  const marker=[Math.floor(date.getTime()/60000),zone,state?.state,state?.attributes?.temperature,next?.when,next?.title,navigator.onLine,board.previewMode,travel?.last_updated,message?.last_updated,...(widget.wallDevices||[]).map(id=>board._hass.states[id]?.state)].join("/");
  if(!force&&root.wallMarker===marker)return;
  root.wallMarker=marker;
  const label=el("span",(dateText(date,zone,{weekday:"long",day:"numeric",month:"short",year:"numeric"})+" · Uge "+weekNumber(day)).toUpperCase(),"wall-date");
  const clock=el("strong",timeText(date,zone),"wall-clock");
  const value=state?.attributes?.temperature;
  const [icon,condition]=weather(state?.state);
  const right=el("div","","wall-status-right");
  if(state)right.append(el("span",[icon,n(value)===null?"":number(value)+(state.attributes.temperature_unit||""),condition].filter(Boolean).join(" "),"wall-status-weather"));
  if(travel)right.append(el("span",[travel.attributes.friendly_name||"Køretid",travel.state,travel.attributes.unit_of_measurement].filter(Boolean).join(" ").slice(0,90),"wall-status-chip travel"));
  if(message&&message.state.trim())right.append(el("span",message.state.slice(0,140),"wall-status-chip"));
  if(!message&&next)right.append(el("span","Næste · "+next.title+" · om "+Math.ceil((next.when*1000-date)/60000)+" min.","wall-status-chip"));
  if(!navigator.onLine)right.append(el("small","Offline"));
  if(!board.previewMode&&widget.wallDevices?.length){
    const devices=button("Hjem & enheder",()=>openWallView(board,"devices",widget));
    devices.classList.add("wall-status-devices");right.append(devices);
  }
  root.replaceChildren(label,clock,right);
}


function radarView(root,board,dialog,header,design={}) {
  const interval=Math.max(200,Math.min(2000,Number(design.radarSpeed)||700));
  const panel=el("section","","tl-radar"), controls=el("div","","tl-radar-controls");
  const viewport=el("div","","tl-radar-viewport"), layer=el("div","","tl-radar-layer");
  const image=el("img"); image.alt="DMI nedbørsradar";image.style.opacity=String((design.radarOpacity??100)/100);
  const marker=el("span","⌂","tl-radar-home"); marker.hidden=true;
  const ns="http://www.w3.org/2000/svg";
  const overlay=document.createElementNS(ns,"svg");overlay.setAttribute("viewBox","0 0 1000 1000");overlay.setAttribute("preserveAspectRatio","none");overlay.classList.add("tl-radar-overlay");overlay.setAttribute("aria-hidden","true");
  layer.append(image,overlay,marker);viewport.append(layer);
  function shape(tag,attrs,label=""){const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,String(value));if(label)node.textContent=label;overlay.append(node);return node}
  function drawMap(meta){
    overlay.replaceChildren();
    for(const line of meta.outlines||[])shape("polyline",{points:line.filter(p=>p.every(Number.isFinite)).map(p=>p.map(v=>v*1000).join(',')).join(' '),fill:'none',stroke:'#c4d5dc','stroke-width':1.5,'vector-effect':'non-scaling-stroke'});
    if(!design.radarHideGrid)for(const line of meta.grid||[])shape("polyline",{points:line.filter(p=>p.every(Number.isFinite)).map(p=>p.map(v=>v*1000).join(",")).join(" "),fill:"none",stroke:"#a7c3d4","stroke-opacity":".3","stroke-width":"1","vector-effect":"non-scaling-stroke"});
    if(!design.radarHideCities)for(const city of meta.cities||[]){const [x,y]=city.point.map(v=>v*1000);if(x<0||x>1000||y<0||y>1000)continue;shape("circle",{cx:x,cy:y,r:3,fill:"#fff"});shape("text",{x:x+7,y:y-5,fill:"#fff","font-size":15,stroke:"#182b3a","stroke-width":3,"paint-order":"stroke"},city.name)}
  }
  let lightningCache=null;
  async function drawLightning(frame,token,meta){
    if(!design.radarLightning)return;
    try{const key=JSON.stringify([meta.projection,meta.bounds]);
      if(!lightningCache||lightningCache.key!==key||Date.now()-lightningCache.time>120000){const request=api("radar_lightning",{scan:frame.id});const entry={key,time:Date.now(),request};lightningCache=entry;request.catch(()=>{if(lightningCache===entry)lightningCache=null})}
      const data=await lightningCache.request;if(closed||token!==generation)return;
      if(data.unavailable)status.textContent+=" · Lyn utilgængelige";else if(data.stale)status.textContent+=" · Ældre lyndata";
      if(data.truncated)status.textContent+=" · Begrænset lyndækning";
      for(const p of data.observations||[]){const age=(Date.parse(frame.datetime)-Date.parse(p.observed))/60000;if(!Number.isFinite(age)||age<0||age>60)continue;shape("circle",{cx:p.x*1000,cy:p.y*1000,r:4,fill:age<10?"#fff":age<30?"#ffe05a":"#ff8b38",stroke:"#222","stroke-width":1})}
    }catch{if(!closed&&token===generation)status.textContent+=" · Lyn utilgængelige"}
  }
  const status=el("p","Henter DMI-radar…","wall-muted");
  const slider=el("input");slider.type="range";slider.min="0";slider.max="0";slider.value="0";
  slider.setAttribute("aria-label","Radartidspunkt");
  let frames=[], index=0, generation=0, playing=false, timer=null, zoom=1, closed=false;
  const cache=new Map(), profile=board.newsProfileName();
  const api=(type,extra={})=>board._hass.callWS({type:"tiny_liveboard/"+type,profile,...extra});
  const play=button("▶ Afspil",()=>{playing?stop():start()});
  let playbackToken=0;
  function stop(){playing=false;playbackToken++;clearTimeout(timer);play.textContent="▶ Afspil"}
  function start(){if(playing||frames.length<2||closed)return;playing=true;play.textContent="Ⅱ Pause";void tick(++playbackToken)}
  async function tick(token){if(!playing||closed||token!==playbackToken||frames.length<2)return;await show((index+1)%frames.length);if(playing&&!closed&&token===playbackToken)timer=setTimeout(()=>tick(token),interval)}
  let panX=0,panY=0,drag=null;
  function transform(){layer.style.transform="translate("+panX+"px,"+panY+"px) scale("+zoom+")"}
  function scale(value){zoom=Math.max(1,Math.min(4,value));if(zoom===1){panX=0;panY=0}transform()}
  viewport.style.touchAction="none";
  viewport.onpointerdown=e=>{if(zoom===1)return;drag=[e.clientX-panX,e.clientY-panY];viewport.setPointerCapture(e.pointerId)};
  viewport.onpointermove=e=>{if(!drag)return;const x=viewport.clientWidth*(zoom-1)/2,y=viewport.clientHeight*(zoom-1)/2;panX=Math.max(-x,Math.min(x,e.clientX-drag[0]));panY=Math.max(-y,Math.min(y,e.clientY-drag[1]));transform()};
  viewport.onpointerup=viewport.onpointercancel=()=>{drag=null};
  async function show(i){
    if(closed||!frames[i])return;
    index=i;slider.value=String(i);const token=++generation, frame=frames[i];
    status.textContent="Henter "+new Date(frame.datetime).toLocaleTimeString("da-DK")+"…";
    try{
      let data=cache.get(frame.id);
      if(!data){data=await api("radar_image",{scan:frame.id});if(closed)return;cache.set(frame.id,data);while(cache.size>12)cache.delete(cache.keys().next().value)}
      if(closed||token!==generation)return;
      if(typeof data.png!=="string"||!data.png)throw Error("Missing PNG");
      image.src="data:image/png;base64,"+data.png;
      drawMap(data.metadata||{});
      void drawLightning(frame,token,data.metadata||{});
      const home=data.metadata?.home;
      marker.hidden=!!design.radarHideHome||!home?.visible;
      if(home?.visible){marker.style.left=100*home.x+"%";marker.style.top=100*home.y+"%"}
      status.textContent="DMI · "+new Date(frame.datetime).toLocaleString("da-DK")+" · Reflektivitet (dBZ)"+(frame.stale?" · Forældede data (DMI utilgængelig)":"");
    }catch{if(!closed&&token===generation){status.textContent="Radarbilledet kunne ikke hentes.";image.removeAttribute("src");overlay.replaceChildren();marker.hidden=true;stop()}}
  }
  async function refresh(){
    stop();const token=++generation;
    try{const data=await api("radar_frames");if(closed||token!==generation)return;
      frames=Array.isArray(data.frames)?data.frames:[];slider.max=String(Math.max(0,frames.length-1));
      if(frames.length){await show(frames.length-1);if(design.radarAutoPlay&&!closed&&!matchMedia('(prefers-reduced-motion: reduce)').matches)start();}else{status.textContent="Ingen radarbilleder tilgængelige.";image.removeAttribute("src");overlay.replaceChildren();marker.hidden=true}
    }catch{if(!closed&&token===generation)status.textContent="DMI-radar er utilgængelig."}
  }
  slider.oninput=()=>{stop();void show(Number(slider.value))};
  const full=button("⛶ Fuldskærm",()=>{panel.classList.toggle("tl-radar-full");full.textContent=panel.classList.contains("tl-radar-full")?"Afslut fuldskærm":"⛶ Fuldskærm"});
  controls.append(play,button("−",()=>scale(zoom-.5)),button("+",()=>scale(zoom+.5)),button("Nulstil",()=>scale(1)),full,button("Opdater",()=>void refresh()));
  const legend=el("div","","tl-radar-legend");
  for(const [dbz,color] of [[5,"#5ab4ff"],[15,"#2d7df0"],[25,"#1ebe73"],[35,"#f5dc2d"],[45,"#f5781e"],[55,"#dc2332"],[65,"#aa2dd2"]]){
    const item=el("span",String(dbz));item.style.borderBottom="5px solid "+color;legend.append(item)
  }
  panel.append(controls,viewport,slider,status,legend);
  root.append(panel);
  const refreshTimer=design.radarAutoRefresh?setInterval(()=>{if(!document.hidden&&!closed)void refresh()},60000*(Number(design.radarRefresh)||5)):null;
  const cleanup=()=>{if(closed)return;dialog.removeEventListener("close",cleanup);closed=true;stop();clearInterval(refreshTimer);generation++;cache.clear();lightningCache=null;image.removeAttribute("src")};
  dialog.addEventListener("close",cleanup,{once:true});
  void refresh();
  return cleanup;
}

export function openWallView(board, kind, widget={}, items=[]) {
  const titles={calendar:"Kalender","wall-weather":"Vejrudsigt","wall-prices":"Priser & statistik · el & benzin",
    "wall-offers":"Ugens tilbud",news:"Nyheder · seneste overskrifter",devices:"Hjem & enheder"};
  const dialog=el("dialog","","news-reader wall-detail");
  const header=el("header");
  const heading=el("h2",titles[kind]);heading.id="wall-detail-title";
  header.append(heading,button("× Luk",()=>dialog.close()));
  dialog.setAttribute("aria-labelledby",heading.id);
  const root=el("div","","wall-view-body");dialog.append(header,root);
  if(!board.wallLayout)dialog.classList.add("wall-modal");
  board.showDashboardDialog(dialog);
  if(kind==="calendar")agendaContent(root,board,dialog,header);
  if(kind==="devices")deviceContent(root,board,widget);
  if(kind==="wall-weather"){
    dialog.classList.add("wall-weather-detail");
    const weatherRoot=el("div"), radarRoot=el("div");radarRoot.hidden=true;root.append(weatherRoot,radarRoot);
    weatherDetail(weatherRoot,board,widget,header);
    let cleanup=null;
    const toggle=button("Radar",()=>{
      const opening=radarRoot.hidden;radarRoot.hidden=!opening;weatherRoot.hidden=opening;toggle.textContent=opening?"Vejrudsigt":"Radar";
      if(opening)cleanup=radarView(radarRoot,board,dialog,header,widget.design||{});
      else{cleanup?.();cleanup=null;radarRoot.replaceChildren()}
    });
    if(!widget.design?.radarHide)header.insertBefore(toggle,header.lastChild);
  }
  if(kind==="wall-prices")priceContent(root,board,widget,true);
  if(kind==="wall-offers")shopContent(root,board,widget,true);
  if(kind==="news")newsContent(root,board,items,widget,header);
}

export function paintWallTile(root,board,widget) {
  if(widget.kind==="wall-status"){paintWallStatus(root,board,widget,true);return}
  root.classList.add("wall-tile-body");
  if(widget.kind==="wall-weather")weatherContent(root,board,widget);
  if(widget.kind==="wall-prices")priceContent(root,board,widget,false);
  if(widget.kind==="wall-offers")shopContent(root,board,widget,false);
}

export const wallCSS = `
.tl-weather-icon{max-width:100%;min-width:0;flex-shrink:1}.tl-weather-icon svg{max-width:100%;max-height:100%}
@media(prefers-reduced-motion:reduce){[data-tl-weather]::before,[data-tl-weather]::after,[data-tl-weather] .tl-weather-icon-motion,[data-tl-weather] .tl-weather-icon-motion *{animation:none!important}}

.tl-radar-overlay{position:absolute;inset:0;width:100%;height:100%;overflow:hidden;pointer-events:none}

.tl-radar{display:grid;gap:12px;padding:12px;color:inherit}.tl-radar-controls,.tl-radar-legend{display:flex;flex-wrap:wrap;gap:8px}.tl-radar-legend span{flex:1;text-align:center}.tl-radar-viewport{overflow:hidden;background:#182b3a;min-height:180px;display:grid;place-items:center}.tl-radar-layer{position:relative;width:fit-content;max-width:100%;transform-origin:center}.tl-radar-layer img{display:block;max-width:100%;max-height:60vh;object-fit:contain}.tl-radar-home{position:absolute;transform:translate(-50%,-50%);background:#fff;color:#111;border-radius:50%;padding:4px 8px;box-shadow:0 0 0 2px #111}.tl-radar input[type=range]{width:100%}.tl-radar-full{position:fixed;inset:0;z-index:10000;background:#101827;overflow:auto;align-content:start}.tl-radar-full .tl-radar-layer img{max-height:75vh}

@media(prefers-reduced-motion:no-preference){
.tl-weather-icon-motion.tl-weather-svg{animation:none}
.tl-weather-icon-motion .tl-wx-ray{animation:tl-wx-glow 3s ease-in-out infinite}
.tl-weather-icon-motion .tl-wx-cloud,.tl-weather-icon-motion .tl-wx-wind{animation:tl-wx-drift 4s ease-in-out infinite alternate}
.tl-weather-icon-motion .tl-wx-rain{animation:tl-wx-fall 1.4s linear infinite}
.tl-weather-icon-motion .tl-wx-snow{animation:tl-wx-snow 3s linear infinite}
.tl-weather-icon-motion .tl-wx-star,.tl-weather-icon-motion .tl-wx-bolt{animation:tl-wx-glow 3s ease-in-out infinite}
[data-tl-visible="false"] .tl-weather-icon-motion *,[data-tl-document-visible="false"] .tl-weather-icon-motion *,[data-tl-performance="static"] .tl-weather-icon-motion *{animation-play-state:paused!important}
[data-tl-performance="eco"] .tl-weather-icon-motion *{animation:none!important}
}
@keyframes tl-wx-glow{50%{opacity:.45}}
@keyframes tl-wx-drift{to{transform:translateX(3px)}}
@keyframes tl-wx-fall{0%{transform:translateY(-3px);opacity:0}40%{opacity:1}100%{transform:translateY(4px);opacity:0}}
@keyframes tl-wx-snow{0%{transform:translate(-2px,-3px);opacity:0}40%{opacity:1}100%{transform:translate(3px,4px);opacity:0}}

.tl-weather-icon[data-pack="soft3d"] svg{filter:drop-shadow(0 2px 2px #0006) drop-shadow(0 -1px 1px #fff5)}
.tl-weather-icon[data-pack="glass"] svg{filter:drop-shadow(0 0 3px #a5d9ff88)}

[data-tl-document-visible="false"]::before,[data-tl-document-visible="false"]::after,[data-tl-document-visible="false"] .tl-weather-icon-motion,
[data-tl-document-visible="false"]::before,[data-tl-document-visible="false"]::after,[data-tl-document-visible="false"] .tl-weather-icon-motion,
[data-tl-visible="false"]::before,[data-tl-visible="false"]::after,[data-tl-visible="false"] .tl-weather-icon-motion,
[data-tl-performance="static"]::before,[data-tl-performance="static"]::after,[data-tl-performance="static"] .tl-weather-icon-motion{animation-play-state:paused!important}
[data-tl-performance="eco"]::after{animation:none!important}
[data-tl-performance="eco"] .tl-weather-icon-motion{animation:none!important}
.wall-weather-hours-scroll .wall-chart{min-width: max(100%, 900px)}

.wall-weather-metrics meter{display:block;width:100%;height:8px;accent-color:#75b9ec}
[data-tl-weather="animated"]::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;opacity:var(--tl-weather-intensity,.65)}
[data-tl-weather="animated"][data-tl-condition="rainy"]::after,[data-tl-weather="animated"][data-tl-condition="pouring"]::after,[data-tl-weather="animated"][data-tl-condition="lightning-rainy"]::after{background:repeating-linear-gradient(110deg,transparent 0 30px,#b6d9ef77 31px 32px,transparent 33px 52px);background-size:104px 104px}
[data-tl-weather="animated"][data-tl-condition="snowy"]::after,[data-tl-weather="animated"][data-tl-condition="snowy-rainy"]::after{background:radial-gradient(circle,#fff 1px,transparent 2px) 0 0/37px 43px,radial-gradient(circle,#fff8 2px,transparent 3px) 12px 9px/71px 67px}
[data-tl-weather="animated"][data-tl-condition="cloudy"]::after,[data-tl-weather="animated"][data-tl-condition="partlycloudy"]::after,[data-tl-weather="animated"][data-tl-condition="fog"]::after,[data-tl-weather="animated"][data-tl-condition="windy"]::after,[data-tl-weather="animated"][data-tl-condition="windy-variant"]::after{background:radial-gradient(ellipse at 30% 35%,#dce8f099,transparent 55%),radial-gradient(ellipse at 80% 65%,#c4d2df88,transparent 60%);background-size:150% 100%}
[data-tl-weather="animated"][data-tl-condition="clear-night"]::after{background:radial-gradient(circle,#fff9 1px,transparent 2px) 0 0/43px 53px}
@media(prefers-reduced-motion:no-preference){
[data-tl-weather="animated"]::after{animation:tl-weather-particles var(--tl-weather-duration,10s) linear infinite;animation-play-state:var(--tl-weather-motion,running)}
[data-tl-weather="animated"]::before{animation-play-state:var(--tl-weather-motion,running)}
}
@keyframes tl-weather-particles{to{background-position:104px 208px,71px 134px}}

.tl-weather-icon svg{display:inline-block;vertical-align:middle;width:calc(1em * var(--tl-icon-scale,1));height:calc(1em * var(--tl-icon-scale,1))}
.tl-weather-icon-motion svg .tl-wx-ray,.tl-weather-icon-motion svg .tl-wx-cloud,.tl-weather-icon-motion svg .tl-wx-wind,.tl-weather-icon-motion svg .tl-wx-rain,.tl-weather-icon-motion svg .tl-wx-snow,.tl-weather-icon-motion svg .tl-wx-star,.tl-weather-icon-motion svg .tl-wx-bolt{animation-duration:var(--tl-icon-duration,3s)}
.tl-weather-icon[data-pack="neon"]{color:#8fdbff;filter:drop-shadow(0 0 5px #49b6fd)}
[data-tl-weather="dynamic"],[data-tl-weather="animated"]{isolation:isolate;position:relative;overflow:hidden}
[data-tl-weather="dynamic"]::before,[data-tl-weather="animated"]::before{content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;opacity:var(--tl-weather-intensity,.65);background:var(--tl-weather-sky,linear-gradient(135deg,#34465b,#758da3))}
[data-tl-condition="sunny"],[data-tl-condition="clear"]{--tl-weather-sky:radial-gradient(circle at 80% 15%,#ffe4a0,transparent 35%),linear-gradient(135deg,#1d69a3,#83c5e8)}
[data-tl-condition="clear-night"]{--tl-weather-sky:radial-gradient(circle at 80% 15%,#dce7ff,transparent 12%),linear-gradient(135deg,#080e29,#263d66)}
[data-tl-condition="rainy"],[data-tl-condition="pouring"],[data-tl-condition="lightning-rainy"]{--tl-weather-sky:repeating-linear-gradient(110deg,transparent 0 24px,#b6d9ef55 25px 27px,transparent 28px 45px),linear-gradient(135deg,#172c45,#526b82)}
[data-tl-condition="snowy"],[data-tl-condition="snowy-rainy"],[data-tl-condition="hail"]{--tl-weather-sky:radial-gradient(circle,#fff9 1px,transparent 3px) 0 0/25px 25px,linear-gradient(135deg,#506d8a,#a8c0d3)}
[data-tl-condition="fog"]{--tl-weather-sky:repeating-linear-gradient(0deg,#aebdc6aa 0 14px,#64768155 35px 50px)}
[data-tl-condition="lightning"]{--tl-weather-sky:linear-gradient(125deg,#15182c,#575c80)}
@media(prefers-reduced-motion:no-preference){
[data-tl-weather="animated"]::before{background-size:140% 140%;animation:tl-weather-sky var(--tl-weather-duration,10s) linear infinite alternate}
.tl-weather-icon-motion{animation:tl-weather-icon 3s ease-in-out infinite}
}
@keyframes tl-weather-sky{from{background-position:0 0}to{background-position:100% 100%}}
@keyframes tl-weather-icon{50%{transform:translateY(-.08em)}}

.board.wall-dashboard{
  --wall-bg:var(--tl-bg,#101827);--wall-surface:var(--tl-surface,#1a293a);--wall-border:#54738c;--wall-text:var(--tl-text,#f2f6fa);--wall-muted:#a8b8c8;
  color:var(--wall-text);background:var(--tl-image,none) center/cover,radial-gradient(ellipse at 48% 5%,var(--wall-surface) 0%,var(--wall-bg) 85%);
  font-family:system-ui,sans-serif;
}
.board.wall-dashboard .camera,.board.wall-dashboard .ha-widget:not([data-kind="news"]):not([data-kind="wall-status"]){
  background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:14px;
}
.board.wall-dashboard .camera{background:#0b1521}
.board.wall-dashboard .camera-display-name{bottom:8px;left:8px;border-radius:20px;padding:7px 12px}
.board.wall-dashboard .camera[data-live="true"] .camera-display-name::after{content:"  ·  LIVE ●";color:#ff6961;font-weight:700}
.board.wall-dashboard .camera[hidden],.board.wall-dashboard .ha-widget[hidden]{display:none!important}
.board.wall-dashboard .ha-widget[data-kind="wall-status"]{border-radius:0;background:var(--wall-surface);border-bottom:1px solid var(--wall-border)}
.wall-status-content{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:12px;align-items:center;padding:0 1.75vw!important;overflow:hidden}
.wall-date{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:clamp(10px,1.3vw,21px);font-weight:650;color:var(--wall-muted)}
.wall-clock{font-size:clamp(20px,3.1vw,56px);font-variant-numeric:tabular-nums;line-height:1}
:host([data-board-theme="frost"]) .board.wall-dashboard{--wall-muted:#465a6d;--wall-border:#829aaf}
:host([data-board-theme="frost"]) .wall-panel .wall-button{color:white}
.wall-status-right{justify-self:end;text-align:right;font-size:clamp(10px,1.2vw,20px)}
.wall-status-right{display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center;gap:6px}
@media(min-width:700px){.wall-status-right{margin-right:var(--wall-toolbar-gutter,0px)}}
.wall-status-right button{font-size:.77em;padding:3px 6px}
.wall-status-chip{border-radius:7px;border:1px solid #6499be;background:#234763;color:white;padding:3px 7px;font-size:.73em;max-width:min(36vw,280px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wall-status-chip.travel{background:#5b3e22;border-color:#a78057}
[data-icon-style="soft"] .wall-weather-icon,[data-icon-style="soft"] .wall-day-icon{filter:drop-shadow(0 3px 4px #0b274e);text-shadow:0 2px 6px #b4cde8}
[data-icon-style="neon"] .wall-weather-icon,[data-icon-style="neon"] .wall-day-icon{color:#8fdbff;filter:drop-shadow(0 0 7px #49b6fd)}
[data-backdrop="true"][data-condition="sunny"],[data-backdrop="true"][data-condition="partlycloudy"]{background:radial-gradient(ellipse at 75% 0%,#e0b65c36,transparent 58%)}
[data-backdrop="true"][data-condition="rainy"],[data-backdrop="true"][data-condition="pouring"],[data-backdrop="true"][data-condition="lightning-rainy"]{background:linear-gradient(130deg,#2386a820,transparent 58%,#5a76ac32)}
[data-backdrop="true"][data-condition="snowy"],[data-backdrop="true"][data-condition="snowy-rainy"]{background:radial-gradient(ellipse at 55% 0%,#b5d4ee42,transparent 68%)}
@media(prefers-reduced-motion:no-preference){[data-backdrop="true"][data-condition="rainy"],[data-backdrop="true"][data-condition="pouring"]{background-size:130% 130%;animation:wall-weather-drift 12s ease-in-out infinite alternate}}
@keyframes wall-weather-drift{from{background-position:0 0}to{background-position:100% 80%}}

.wall-motion-notice{position:absolute;z-index:31;right:2%;bottom:calc(102% - var(--wall-detail-top,0%) - var(--wall-detail-height,94%));display:grid;gap:8px;max-width:90%;padding:12px;border:1px solid #ec8181;background:#492a32;color:#fff4f4;border-radius:10px;box-shadow:0 6px 22px #0007}
.wall-motion-notice div{display:flex;flex-wrap:wrap;gap:6px}

@media(max-width:699px){.wall-status-chip{display:none}}
@media(max-width:460px){.wall-status-weather,.wall-status-devices{display:none}.wall-status-content{gap:4px}}
.wall-device-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:12px}
.wall-device{display:grid;justify-items:start;gap:12px;background:linear-gradient(145deg,#293f54,#182639)}
.wall-device-state{margin:0;border-bottom:1px solid var(--wall-border);width:100%;padding-bottom:8px;color:#afd2ed}

.board.wall-dashboard .widget-title{text-transform:uppercase;font-weight:680;flex:none;font-size:clamp(11px,1.3vw,24px);padding:10px 12px}
.board.wall-dashboard .widget-expandable.widget-titled>.widget-title{padding-inline:12px 48px;min-height:0}
.board.wall-dashboard .widget-fullscreen{left:auto;right:4px;top:3px;min-width:36px;min-height:34px;background:#23374c;border:1px solid var(--wall-border)}
.board.wall-dashboard .camera .capture-tools{top:12px;bottom:auto;right:auto;left:12px;border-radius:24px!important}
.wall-camera-toolbar{position:absolute;top:12px;right:12px;z-index:16;display:flex;gap:6px}
.wall-card-icon{display:none}
.board.wall-dashboard .wall-card-icon{display:inline-flex;color:#9fc4e5;vertical-align:middle;margin-right:8px;--mdc-icon-size:1.04em}
.board.wall-dashboard .camera.wall-camera-inset{box-shadow:0 6px 22px #000b;border:2px solid #a2bfd7;border-radius:10px;overflow:hidden}
.wall-camera-inset .camera-display-name{max-width:calc(100% - 12px);box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none}
.board.wall-dashboard .wall-camera-inset .camera-display-name{left:4px;bottom:4px;padding:4px 7px;font-size:clamp(10px,1vw,15px)}
.wall-camera-inset-swap{position:absolute;inset:0;z-index:18;border:0;background:transparent;color:transparent;cursor:pointer;display:flex;align-items:flex-start;justify-content:flex-end;padding:5px}
.wall-camera-inset-swap::before{content:"⛶";display:block;width:28px;height:28px;margin-left:auto;border-radius:5px;background:#102234e8;color:#fff;text-align:center;line-height:28px;font-size:16px}
.wall-camera-inset-swap:focus-visible{outline:2px solid #a2d8ff;outline-offset:-3px}
.wall-camera-inset-swap[hidden]{display:none}
.wall-camera-toolbar:not(.wall-camera-compact){flex-wrap:wrap;justify-content:flex-end;left:8px;align-items:flex-start}
.wall-camera-toolbar.wall-camera-compact{left:8px;right:8px;top:8px;gap:4px;justify-content:flex-end;align-items:flex-start}
.wall-camera-compact .wall-button,.wall-camera-quality{font-size:clamp(10px,1vw,15px);background:#15263be8}
.wall-camera-compact .wall-button{min-height:36px;padding:4px 8px}
.wall-camera-quality{margin-right:auto;white-space:nowrap;color:#d9e8f4;border-radius:6px;padding:5px 8px}
.wall-camera-quality[hidden]{display:none}
.wall-camera-feedback{background:#15263be8;border-radius:6px;padding:5px 8px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8em}
.wall-camera-feedback:empty,.wall-camera-toolbar:not(.wall-camera-compact) .wall-camera-feedback{display:none}
.wall-agenda-next{display:block;color:#a8d7fc;border-radius:5px;background:#263f55;padding:5px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wall-camera-toolbar[hidden],.wall-camera-toolbar button[hidden]{display:none}
.wall-button{color:inherit;background:#24374a;border:1px solid var(--wall-border,#35495b);border-radius:8px;min-height:36px;padding:4px 12px}
.wall-button[aria-pressed=true]{background:#365571}
.wall-button:focus-visible,.wall-detail a:focus-visible{outline:2px solid #8cc9ff}
.board.wall-dashboard .ha-widget[data-kind="news"]{border-top:1px solid var(--wall-border);font-size:clamp(12px,1.35vw,22px)}
.wall-news-open{color:inherit;font-weight:700;background:var(--wall-surface);border:0;min-height:36px;padding:0 12px;align-self:stretch}
.wall-tile-body{padding:0 12px 10px!important;font-size:clamp(10px,1vw,18px)}
.board.wall-dashboard .widget-agenda{padding:0 12px;font-size:clamp(10px,1vw,18px)}
.board.wall-dashboard .widget-agenda div{border-top:1px solid var(--wall-border);padding:6px 0}
.wall-muted,.wall-panel small{color:var(--wall-muted,#a8b8c8);font-size:.84em}
.wall-detail[open]{position:absolute;z-index:32;inset:auto;top:var(--wall-detail-top);left:0;width:100%!important;
 height:var(--wall-detail-height);max-width:none;max-height:none;box-sizing:border-box;margin:0;
 color:var(--wall-text);background:var(--wall-bg);border:0;border-radius:0;padding:0 1.75%;overflow:auto;
 font-size:clamp(13px,1.2vw,22px)!important;
}
.wall-detail>header{flex-wrap:wrap;position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;justify-content:space-between;
 background:var(--wall-bg);border-bottom:1px solid var(--wall-border);padding:9px 0}
.wall-detail h2,.wall-detail h3,.wall-panel h3{margin:0;text-transform:uppercase}
.wall-detail h2{font-size:1.28em}
.wall-detail h3{font-size:1em}
.wall-view-body{display:grid;gap:12px;padding:12px 0}
.wall-panel,.wall-weather-summary,.wall-day{background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:12px;padding:12px;min-width:0}
.wall-weather-summary,.wall-price-grid,.wall-headlines,.wall-agenda{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.wall-current{display:flex;align-items:center;gap:10px}
.wall-current div{display:grid;gap:2px}
.wall-current strong{font-size:2.55em;line-height:1.08;letter-spacing:-.03em}
.wall-weather-icon{font-size:2.4em}
.wall-conditions{columns:2;list-style:none;padding:0;margin:0}
.wall-conditions li{padding:6px 0;break-inside:avoid}
.wall-weather-detail[open]{background:radial-gradient(ellipse at 63% 0%,#263d55 0%,#101827 62%)}
.wall-weather-detail>header{gap:12px;flex-wrap:wrap;background:#121e2ee8}
.wall-weather-tabs{flex:1}
.wall-weather-tabs button{min-height:42px}
.wall-weather-tabs button[aria-pressed=true]{background:#176995;border-color:#76bbdd}
.wall-weather-alert{color:#ffe0a2;background:#473623;border:1px solid #977545;border-radius:8px;padding:8px 12px;overflow-wrap:anywhere}
.wall-weather-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.wall-weather-grid>.wall-panel{background:linear-gradient(145deg,#26394be8,#172537f2)}
.wall-weather-grid h3{color:#aec8de;margin-bottom:8px}
.wall-weather-hours{grid-column:span 2}
.wall-weather-rain{grid-column:3;grid-row:1/span 2}
.wall-weather-rain>div{display:grid;gap:6px}
.wall-weather-rain p{margin:0}
.wall-rain-number{color:#b4dafa;font-size:1.75em}
.wall-chart-precipitation .wall-plot i{background:#4da2d3}
.wall-weather-now-body,.wall-weather-air-body{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.wall-weather-now-body .wall-current{flex:1 1 152px}
.wall-wind-compass{position:relative;display:grid;place-items:center;flex:0 0 auto;width:clamp(92px,9vw,132px);height:clamp(92px,9vw,132px);
 border:1px solid #6f8da7;border-radius:50%;background:#162739}
.wall-wind-compass>[data-point]{position:absolute;color:#a8bed2;font-size:.57em}
.wall-wind-compass>[data-point="0"]{top:3%;left:46%}
.wall-wind-compass>[data-point="1"]{right:4%}
.wall-wind-compass>[data-point="2"]{bottom:3%;left:46%}
.wall-wind-compass>[data-point="3"]{left:4%}
.wall-wind-pointer{position:absolute;color:#74cbf5;inset:15%;text-align:center;line-height:1;font-size:.75em}
.wall-wind-center{display:grid;text-align:center;line-height:1.1;max-width:76%;gap:3px;z-index:1}
.wall-wind-center strong{font-size:.77em}
.wall-wind-center small{font-size:.55em}
.wall-weather-metrics{display:grid;grid-template-columns:auto auto;gap:4px 8px;align-items:center;margin:0;font-size:.78em}
.wall-weather-metrics dt{color:#b1c6da}
.wall-weather-metrics dd{margin:0}
.wall-solar{min-width:118px;flex:1;text-align:center}
.wall-solar-arc{height:36px;border:2px solid #aeb9d1;border-bottom:0;border-radius:100% 100% 0 0;position:relative;margin:0 10px 6px}
.wall-solar-dot{position:absolute;transform:translate(-50%,50%);color:#ffd281;font-size:1.1em}
.wall-solar-times{display:flex;justify-content:space-between;gap:6px;line-height:1.2}
.wall-solar-times div{display:grid}
.wall-solar-times strong{font-size:.76em}
.wall-weather-hours-scroll{overflow:auto}
.wall-weather-hours .wall-chart{min-width:clamp(330px,49vw,640px)}
.wall-weather-detail .wall-weather-week .wall-days{grid-template-columns:repeat(7,minmax(0,1fr));margin:0}
.wall-weather-detail .wall-day{padding:7px;line-height:1.2}
@media(max-width:950px){
  .wall-weather-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wall-weather-rain{grid-column:span 2;grid-row:auto}
}
@media(max-width:560px){
  .wall-weather-grid{grid-template-columns:minmax(0,1fr)}
  .wall-weather-rain,.wall-weather-hours{grid-column:auto}
  .wall-weather-tabs{order:3;flex:1 1 100%}
  .wall-weather-detail .wall-weather-week .wall-days{grid-template-columns:repeat(2,minmax(0,1fr))}
}

.wall-days{display:grid;grid-template-columns:repeat(auto-fit,minmax(58px,1fr));gap:5px;margin-top:8px}
.wall-day{display:grid;align-content:start;text-align:center;gap:3px;padding:5px}
.wall-day-icon{font-size:1.35em}
.wall-tile-body .wall-weather-summary,.wall-tile-body .wall-price-grid{grid-template-columns:1fr;gap:4px}
.wall-tile-body .wall-panel,.wall-tile-body .wall-weather-summary,.wall-tile-body .wall-day{border:0;padding:0;background:transparent}
.wall-tile-body .wall-days{grid-template-columns:repeat(5,minmax(0,1fr))}
.wall-price-value{display:block;font-size:1.12em;margin-bottom:4px}
.wall-chart{position:relative;display:flex;gap:3px;padding:6px 0;overflow:hidden}
.wall-chart-column{flex:1;min-width:0;text-align:center;display:flex;flex-direction:column;justify-content:end}
.wall-chart-column small{font-size:.65em;white-space:nowrap;overflow:hidden}
.wall-plot{height:clamp(35px,8vh,100px);position:relative;background:repeating-linear-gradient(0deg,#72869a22 0 1px,transparent 1px 25%)}
.wall-plot i{position:absolute;left:10%;width:80%;bottom:0;height:var(--point);background:#55ae7d;border-radius:3px 3px 0 0}
.wall-plot i.peak{background:#ecab4b}
.wall-chart-weather .wall-plot i{background:#507a9e55}
.wall-chart-history .wall-plot i{background:#507a9e25}
.wall-chart-line{position:absolute;inset:auto 0 19px;width:100%;height:clamp(35px,8vh,100px);pointer-events:none}
.wall-chart-weather .wall-chart-line{bottom:32px}
.wall-chart-line polyline{fill:none;stroke:#9ebbd6;stroke-width:2}

.wall-tile-body .wall-plot{height:clamp(24px,4.7vh,65px)}
.wall-tabs{display:flex;flex-wrap:wrap;gap:5px}
.wall-store-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:7px}
.wall-store-tabs button{min-width:0;min-height:64px;display:grid;place-items:center;gap:4px;padding:7px}
.wall-store-tabs[hidden],.wall-store-tabs button[hidden],.wall-store-search[hidden]{display:none}
.wall-store-tabs button[aria-pressed=true]{border-color:#7baedb;background:#2c4962}
.wall-store-logo{object-fit:contain;display:block;width:76px;height:28px;max-width:100%;border-radius:3px}
.wall-store-logo[hidden]{display:none}
.wall-offer-link{display:inline-flex;align-items:center;text-decoration:none}
.wall-store-search{width:min(100%,360px);min-height:42px;padding:6px 12px;box-sizing:border-box;border:1px solid var(--wall-border);border-radius:8px;color:inherit;background:var(--wall-surface);font:inherit}
.wall-shop-main{min-width:0;display:grid;gap:9px}
.wall-shop-filters:empty{display:none}
.wall-detail .wall-offer-grid{grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:10px}
.wall-detail .wall-offer-row{display:grid;align-content:start;grid-template-columns:minmax(0,1fr) minmax(46px,31%);grid-template-rows:auto 1fr;min-height:128px;background:linear-gradient(145deg,#21364a,#172435)}
.wall-detail .wall-offer-product{grid-row:1;grid-column:1/-1}
.wall-offer-brand{display:flex;align-items:center;gap:6px;color:#b1ccdf;font-size:.73em;margin-bottom:4px}
.wall-offer-brand img{width:39px;height:19px}
.wall-detail .wall-offer-row b{grid-column:1;grid-row:2;align-self:center}
.wall-product-image{grid-column:2;grid-row:2;width:100%;height:62px;object-fit:contain}
.wall-qr{display:grid;justify-items:start;gap:5px;margin-top:5px}
.wall-qr canvas{display:block;width:min(100%,210px);height:auto;image-rendering:pixelated;background:#fff;border-radius:4px}
.wall-qr small{display:block;margin-top:3px}

.wall-offer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:8px}
.wall-offer-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:11px;border:1px solid var(--wall-border);background:var(--wall-surface);border-radius:8px;min-width:0}
.wall-offer-product{min-width:0;overflow-wrap:anywhere}
.wall-offer-row b{white-space:nowrap;font-variant-numeric:tabular-nums;color:#f9dd91}
.wall-offer-row small{display:block;margin-top:3px}
.wall-tile-body .wall-offer-grid{grid-template-columns:1fr;gap:0}
.wall-tile-body .wall-offer-row{border:0;border-top:1px solid var(--wall-border);padding:4px 0;border-radius:0}
.wall-tile-body .wall-offer-product strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden}
.wall-tile-body .wall-offer-dates{font-size:.77em;margin-top:1px}
.wall-tile-body .wall-offer-row{display:grid;grid-template-columns:38px minmax(0,1fr) max-content;gap:6px;align-items:center}
.wall-tile-body .wall-product-image{grid-column:1;grid-row:1;width:38px;height:36px}
.wall-tile-body .wall-offer-product{grid-column:2;grid-row:1}
.wall-tile-body .wall-offer-row b{grid-column:3;grid-row:1}
.wall-tile-body .wall-offer-brand{margin-bottom:1px}
.wall-tile-body .wall-offer-brand img{width:24px;height:11px}
.wall-offer-dates{color:#b1ccdf}
.wall-news-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wall-news-controls select{max-width:180px;background:var(--wall-surface);color:inherit;min-height:36px;border:1px solid var(--wall-border);border-radius:8px}
.wall-news-reader-actions{display:flex;align-items:center;gap:4px}
.wall-headlines{align-items:start;grid-template-columns:repeat(3,minmax(0,1fr))}
.wall-news-more{display:grid;gap:8px;max-height:62vh;overflow:auto}
.wall-news-more article{display:grid;grid-template-columns:56px minmax(0,1fr) max-content;gap:5px;padding:7px;align-items:start}
.wall-news-more article img{width:56px;height:53px;object-fit:cover;border-radius:4px}
.wall-news-more article div{grid-column:2}
.wall-news-more article button{padding-inline:6px;min-height:32px}
.wall-news-lead img{display:block;max-height:27vh;width:100%;object-fit:cover;margin-bottom:8px;border-radius:8px}
.wall-headlines article p{margin:5px 0;color:var(--wall-muted);overflow-wrap:anywhere}
.wall-headlines .wall-news-select{padding:0;min-height:32px;width:100%;background:none;border:0;text-align:left;font:inherit;font-weight:650;overflow-wrap:anywhere}
.wall-news-peek{display:grid;gap:8px}
.wall-news-peek h3{overflow-wrap:anywhere}
.wall-news-peek-meta{display:flex;align-items:center;justify-content:space-between}
.wall-news-preview-text{margin:0;max-height:46vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:900px){.wall-headlines{grid-template-columns:repeat(2,minmax(0,1fr))}.wall-news-peek{grid-column:1/-1}}

.wall-agenda-views{flex:1}
.wall-agenda-scroll{overflow:auto;min-width:0}
.wall-agenda-grid{display:grid;grid-template-columns:48px repeat(var(--calendar-columns),minmax(0,1fr));min-height:320px}
.wall-agenda-column,.wall-agenda-hours-labels{display:grid;grid-template-rows:36px 64px minmax(270px,54vh);min-width:0;border-left:1px solid #536a8066;background:#192a3c}
.wall-agenda-column.today,.wall-agenda-month-cells .today{background:#23435b}
.wall-agenda-day-header{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:6px;border-bottom:1px solid #607c9577}
.wall-agenda-all{padding:3px;overflow:auto;min-width:0;border-bottom:1px solid #607c9577;font-size:.75em}
.wall-agenda-all .wall-event{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin:3px 0}
.wall-agenda-time{position:relative;background:repeating-linear-gradient(to bottom,#647e9866 0 1px,transparent 1px var(--calendar-hour))}
.wall-agenda-hours-labels .wall-agenda-time span{position:absolute;font-size:.63em;padding:1px 3px;color:#b1c6da}
.wall-agenda-time .wall-agenda-time-block{position:absolute;margin:0;padding:2px 4px;box-sizing:border-box;overflow:hidden;min-height:17px;font-size:.73em}
.wall-agenda-time-block strong,.wall-agenda-time-block small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wall-agenda-nowline{position:absolute;left:0;right:0;border-top:2px solid #ff756f;color:#ffd9d5;font-size:.62em;pointer-events:none}
.wall-agenda-month-cells{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding-top:4px}
.wall-agenda-month-cells>strong{font-size:.77em;text-align:center}
.wall-agenda-month-cells button{min-width:0;min-height:72px;display:grid;align-content:start;text-align:left;padding:4px;overflow:hidden}
.wall-agenda-month-cells small{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;margin:2px 0;padding:2px 3px;font-size:.65em}
.wall-agenda-sources label{display:flex;align-items:center;gap:4px;font-size:.82em;min-height:30px}
.wall-agenda{grid-template-columns:minmax(0,4fr) minmax(175px,1fr)}
.wall-agenda-days{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.wall-agenda-days .wall-panel{min-height:31vh}
.wall-agenda-days .today{border-color:#5b8db9}
.wall-agenda-sidebar{padding:0 8px;background:var(--wall-surface)}
.wall-month-nav{display:flex;align-items:center;justify-content:space-between}
.wall-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;margin:8px 0}
.wall-month button{min-height:26px;padding:1px;font-size:.8em}
.wall-event{background:#254763;border-left:3px solid #78bdf5;border-radius:5px;margin-top:9px;padding:7px;display:grid;gap:2px;overflow-wrap:anywhere}
.wall-event[data-tint="1"]{background:#493f68;border-color:#ab95ec}
.wall-event[data-tint="2"]{background:#65522f;border-color:#f0bb58}
.wall-event[data-tint="3"]{background:#6e493b;border-color:#ec967a}
.wall-detail.media-gallery .media-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
.wall-gallery-split{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding-bottom:14px}
.wall-gallery-player{align-self:start;position:sticky;top:66px;display:grid;gap:7px}
.wall-gallery-player video,.wall-gallery-player img{width:100%;max-height:60vh;object-fit:contain;background:#0c1622;border-radius:6px}
.wall-gallery-player p:empty{display:none}
.wall-gallery-recent{min-width:0}
.wall-gallery-recent h3{margin:0 0 8px}
.wall-detail.media-gallery .wall-gallery-split .media-grid:not(.media-timeline){display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.wall-detail.media-gallery .media-grid section.wall-media-selected{border-color:#86bfe8;box-shadow:0 0 0 1px #86bfe8}
@media(max-width:720px){.wall-gallery-split{grid-template-columns:minmax(0,1fr)}.wall-gallery-player{position:static}}
.wall-rewind-player{display:grid;gap:6px;max-width:100%;margin:12px auto;width:min(820px,100%)}
.wall-rewind-player video{width:100%;max-height:53vh;background:#050a10;object-fit:contain}
.wall-rewind-timeline{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;align-items:center;margin-bottom:12px}
.wall-rewind-timeline p,.wall-rewind-coverage,.wall-rewind-scale,.wall-rewind-timeline input[type=range]{grid-column:1/-1}
.wall-rewind-range{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.wall-rewind-range output{color:#b6cadd;font-size:.81em}
.wall-rewind-timeline p{margin:0}
.wall-rewind-scale{display:flex;justify-content:space-between;font-size:.73em;color:#aec8de}
.wall-rewind-coverage{position:relative;background:#354b64;height:8px;border-radius:4px;overflow:hidden}
.wall-rewind-coverage i{position:absolute;height:100%;background:#79bdeb}
.wall-rewind-timeline input[type=range]{width:100%;margin:0}
.wall-rewind-events{position:relative;grid-column:1/-1;min-height:32px}
.wall-rewind-events:empty{display:none}
.wall-rewind-events button{position:absolute;transform:translateX(-50%);min-width:28px;min-height:32px;padding:2px;color:#ffd378}
.wall-rewind-speeds{display:flex;flex-wrap:wrap;align-items:center;gap:6px;justify-content:flex-end}
.wall-rewind-speeds button[aria-pressed=true]{background:#365571}
.wall-rewind .wall-rewind-live{background:#a82d32;color:#fff}
.wall-rewind-open .wall-camera-inset{z-index:33!important;pointer-events:none}
.wall-rewind-open .wall-camera-inset-swap{visibility:hidden}
@media(min-width:950px){.wall-rewind-with-inset .wall-rewind-player{margin-left:0;width:69%}
.wall-rewind-open[data-rewind-pip] .wall-camera-inset{top:12%!important;bottom:auto!important;max-height:24%;max-width:26%}
.wall-rewind-open[data-rewind-pip="right"] .wall-camera-inset{left:auto!important;right:2%!important}
.wall-rewind-open[data-rewind-pip="left"] .wall-camera-inset{left:2%!important;right:auto!important}
.wall-rewind-open[data-rewind-pip="left"] .wall-rewind-with-inset .wall-rewind-player{margin-left:auto;margin-right:0}
.wall-rewind-open[data-rewind-pip="hidden"] .wall-camera-inset{visibility:hidden!important}
.wall-rewind-open[data-rewind-pip="custom"] .wall-camera-inset{left:var(--rewind-pip-x,70%)!important;top:var(--rewind-pip-y,12%)!important;right:auto!important;bottom:auto!important}
.wall-pip-grip{position:absolute;top:3px;left:3px;z-index:40;pointer-events:auto;touch-action:none;cursor:grab;background:#102234e8;color:white;border:1px solid #789;border-radius:5px;font-size:12px;padding:5px}
.wall-rewind-preview{grid-column:1/-1;margin:0;max-width:180px;pointer-events:none}
.wall-rewind-preview img{display:block;width:100%;aspect-ratio:16/9;object-fit:contain}
.wall-rewind-preview figcaption{font-size:.75em}
.wall-rewind-preview[hidden]{display:none}

.wall-rewind-open .wall-rewind-timeline{position:relative;z-index:35}
@media(max-height:480px){.wall-rewind-open[data-rewind-pip] .wall-camera-inset{max-height:18%}}}
@media(max-width:949px){.wall-rewind-open .wall-camera-inset{z-index:30!important}}
.wall-rewind-timeline select,.wall-clip-controls input{min-width:0;max-width:100%;min-height:36px;background:#1a293a;color:inherit;border:1px solid #587492;border-radius:6px;padding:4px}
.wall-clip-controls{display:flex;gap:7px;flex-wrap:wrap;align-items:center}
.wall-clip-controls label{display:flex;align-items:center;gap:4px;font-size:.82em}
.wall-clip-controls input{width:5.5em}
.wall-clip-controls p{margin:0}
.wall-clip-controls p:empty{display:none}
.wall-clip-buttons{display:flex;flex-wrap:wrap;gap:4px}
.wall-gallery-controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 0}
.wall-gallery-controls .wall-tabs{margin-right:auto}
.wall-gallery-controls select[hidden]{display:none}
.wall-gallery-controls button[aria-pressed=true]{background:#365571}
.wall-detail.media-gallery .media-grid section{position:relative;background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:10px;overflow:hidden}
.wall-media-type{position:absolute;z-index:1;top:6px;left:6px;background:#102033e8;padding:4px 7px;border-radius:4px;font-size:.73em;pointer-events:none}
.wall-detail.media-gallery .media-grid img,.wall-detail.media-gallery .media-grid video{aspect-ratio:16/9;object-fit:contain}
@media(max-width:700px){
  .wall-detail .wall-weather-summary,.wall-detail .wall-price-grid,.wall-detail .wall-headlines,.wall-agenda{grid-template-columns:1fr}
  .wall-headlines article:first-child{grid-row:auto}
  .wall-agenda-days,.wall-detail.media-gallery .media-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wall-agenda-days .wall-panel{min-height:0}
}
`;
