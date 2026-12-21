import {miniatureArtwork} from "./board-schematic.js?v=0.1.81";
import {profileDay} from "./time-profile-card.js?v=0.1.81";
import {rotationEntries} from "./rotation.js?v=0.1.81";
import {mediaPlayer,mediaAction} from "./media-center.js?v=0.1.81";
import {morningIcon,morningNavigation,morningNavigationCSS} from "./wall-navigation.js?v=0.1.81";
import {mountRadarCard} from "./radar-card.js?v=0.1.81";
import {currentWeather,observationAge,reported,forecastRows,weatherEntity,wantsDmi} from "./weather-data.js?v=0.1.81";
import {cachedRequest} from "./request-cache.js?v=0.1.81";
import {STORES,offerPeriod,shopContent as renderOffers} from "./offers-view.js?v=0.1.81";
export {STORES,offerPeriod};
import {chart} from "./wall-chart.js?v=0.1.81";
import {priceContent} from "./price-view.js?v=0.1.81";
import {weather,currentWeatherIconKey,themedWeatherIcon,applyWeatherVisual} from "./weather-visual.js?v=0.1.81";
export {currentWeatherIconKey,themedWeatherIcon,applyWeatherVisual};
import {n,number,money,validState,el,button,dayKey,offsetDay,weekNumber,timeText,dateText,dataRows} from "./wall-utils.js?v=0.1.81";
export const WALL_KINDS = ["wall-status", "wall-weather", "wall-prices", "wall-offers", "wall-morning-controls", "wall-radar", "wall-time-profiles"];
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

async function requestForecast(board,entity,type){
  if(!/^weather\.[a-z0-9_]+$/.test(entity||"")||!validState(board._hass,entity))return [];
  const rows=await cachedRequest(board,"wallForecasts",entity+"/"+type,()=>new Promise(resolve=>{
    let unsubscribe,finished=false;
    const stop=()=>Promise.resolve().then(()=>unsubscribe?.()).catch(()=>{});
    const complete=rows=>{
      if(finished)return;
      finished=true;clearTimeout(timer);
      resolve(Array.isArray(rows)?rows:[]);
      if(unsubscribe)void stop();
    };
    const timer=setTimeout(()=>complete([]),6500);
    Promise.resolve().then(()=>board._hass.connection.subscribeMessage(event=>complete(event?.forecast),
      {type:"weather/subscribe_forecast",entity_id:entity,forecast_type:type},{resubscribe:false}))
      .then(cancel=>{unsubscribe=cancel;if(finished)void stop()},()=>complete([]));
  }),{limit:12,valid:rows=>rows.length>0,fallback:[]});
  // Recheck at read time too, including cached rows across local midnight.
  return forecastRows(rows,type,board._hass.config?.time_zone||"UTC");
}

async function hourlyForecast(board,widget,entity){
  const provided=await requestForecast(board,entity,"hourly");
  if(provided.length||!wantsDmi(widget)||board.previewMode||board.studioRequested||
    (entity&&entity!=="weather.forecast_home"&&entity!=="weather.home"))return provided;
  const profile=board.newsProfileName();
  const data=await cachedRequest(board,"dmiForecastRequests",profile,async()=>{
    let timer;
    try{
      return await Promise.race([board._hass.callWS({type:"tiny_liveboard/dmi_hourly_forecast",profile}),
        new Promise(resolve=>{timer=setTimeout(()=>resolve({}),11000)})]);
    }finally{clearTimeout(timer)}
  },{ttl:1800000,retry:120000,limit:8,valid:value=>Array.isArray(value?.rows)&&value.rows.length>0});
  if(data?.source!=="DMI"||data.temperature_unit!=="°C"||!Array.isArray(data.rows))return [];
  return forecastRows(data.rows.slice(0,49).filter(row=>Number.isFinite(row?.temperature))
    .map(row=>({datetime:row.datetime,temperature:row.temperature,source:"DMI"})),
    "hourly",board._hass.config?.time_zone||"UTC").filter(row=>Date.parse(row.datetime)>=Date.now());
}
const hourlyTemperature=(row,temp)=>row.source==="DMI"?number(row.temperature)+"°C":temp(row.temperature);

function requestDmi(board,widget){
  if(!wantsDmi(widget)||board.previewMode||board.studioRequested)return Promise.resolve({});
  return cachedRequest(board,"dmiRequests","observations",async()=>{
    let timer;
    try{
      return await Promise.race([board._hass.callWS({type:"tiny_liveboard/dmi_observations"}),
        new Promise(resolve=>{timer=setTimeout(()=>resolve({}),48000)})]);
    }finally{clearTimeout(timer)}
  },{ttl:600000,limit:1,valid:v=>!!v&&Object.keys(v).length>0});
}
export function localWeather(original,hass,design={}){
  const attrs={...original},used=[];
  const factors={"m/s":1,"km/h":1/3.6,"mph":0.44704,"kn":0.514444,"ft/s":0.3048};
  const pressures={"hPa":1,"mbar":1,"Pa":0.01,"kPa":10,"inHg":33.863886,"mmHg":1.333224};
  const toC=(v,u)=>u==="°C"?v:u==="°F"?(v-32)/1.8:u==="K"?v-273.15:NaN;
  for(const key of ["temperature","humidity","wind_speed","wind_bearing","wind_gust_speed","pressure","uv_index","dew_point","precipitation_rate"]){
    const id=design["weatherSensor_"+key],state=hass.states[id];
    if(!state||["stale","invalid"].includes(observationAge(reported(state))))continue;
    let v=n(state.state);const u=state.attributes?.unit_of_measurement||"";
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
    if(n(attrs[key])!==null||key==="wind_bearing"&&compassBearing(attrs[key]))return;
    const row=rows?.[param];
    if(!row||!Number.isFinite(row.value)||observationAge(row.observed)!=="fresh")return;
    const value=convert(row.value,attrs[unitKey]||defaultUnit);
    if(!Number.isFinite(value)||key==="humidity"&&(value<0||value>100)||
       key==="wind_bearing"&&(value<0||value>360)||key==="pressure"&&value<=0||
       ["visibility","wind_speed"].includes(key)&&value<0)return;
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
  const entity=weatherEntity(board._hass.states,widget.entity);
  const state=validState(board._hass,entity);
  const snapshot=currentWeather(state);
  const local=localWeather(snapshot.attrs,board._hass,widget.design),attrs=local.attrs, zone=board._hass.config?.time_zone||"UTC";
  const unit=attrs.temperature_unit||"";
  const condition=snapshot.condition?weather(snapshot.condition)[1]:snapshot.message;
  const temp=value=>n(value)===null?"—":number(value)+unit;
  const summary=el("div","","wall-weather-summary");
  const current=el("div","","wall-current");
  applyWeatherVisual(root,widget,currentWeatherIconKey(snapshot.condition,board._hass));
  const iconNode=themedWeatherIcon(currentWeatherIconKey(snapshot.condition,board._hass),widget,"wall-weather-icon");
  const value=el("div");value.append(el("strong",temp(attrs.temperature)),el("span",condition));
  if(n(attrs.apparent_temperature)!==null)value.append(el("small","Føles som "+temp(attrs.apparent_temperature)));
  current.append(iconNode,value);summary.append(current);
  const morning=root.closest("[data-morning-summary]");
  if(morning&&snapshot.condition){
    const metrics=el("dl","","wall-morning-metrics");
    const list=[["Vind",attrs.wind_speed,attrs.wind_speed_unit],["Vindstød",attrs.wind_gust_speed,attrs.wind_speed_unit],
      ["Luftfugtighed",attrs.humidity,"%"],["Lufttryk",attrs.pressure,attrs.pressure_unit],
      ["Nedbør",attrs.precipitation,attrs.precipitation_unit],["UV",attrs.uv_index,""]];
    for(const [label,reading,measure] of list){
      if(n(reading)!==null)metrics.append(el("dt",label),el("dd",number(reading)+(measure?" "+measure:"")));
    }
    if(metrics.childElementCount)summary.append(metrics);
  }
  root.append(summary);
  if(snapshot.condition&&snapshot.message)summary.append(el("small",snapshot.message,"wall-muted"));
  if(local.used.length)summary.append(el("small","Lokale sensorer","wall-muted"));
  if(wantsDmi(widget))requestDmi(board,widget).then(rows=>{
    if(!summary.isConnected)return;
    const merged=mergeDmiWeather(attrs,rows);
    if(merged.used.some(row=>row.key==="temperature")){
      value.firstChild.textContent=number(merged.attrs.temperature)+(merged.attrs.temperature_unit||"");
      if(!snapshot.condition)value.children[1].textContent="DMI-måling";
      summary.append(dmiAttribution(merged.used.filter(row=>row.key==="temperature"),zone));
    }
  });
  if(!state&&!wantsDmi(widget)){
    root.append(el("p","Ingen vejrudsigter tilgængelige lige nu.","wall-muted"));
    return;
  }
  const detailed=morning&&board.cfg.widgets?.some(w=>w?.kind==="wall-status"&&w.wallNavigation===true&&board.scheduledVisible(w));
  const forecast=el("div","",detailed?"wall-morning-forecast-grid":""),daily=el("section");
  const heading=(parent,title,rows,message)=>{
    parent.replaceChildren();
    if(title)parent.append(el("h3",title,"wall-morning-forecast-title"));
    parent.append(rows.childElementCount?rows:el("small",message,"wall-muted"));
  };
  if(detailed||!state){
    const hourly=el("section");
    forecast.append(hourly);
    hourlyForecast(board,widget,entity).then(rows=>{
      if(!hourly.isConnected)return;
      const hours=el("div","","wall-days wall-morning-hours");
      for(const row of rows.slice(0,6)){
        const column=el("div","","wall-day");
        const time=el("time",timeText(row.datetime,zone).replace(".",":"));
        time.dateTime=row.datetime;
        column.title=dateText(row.datetime,zone,{weekday:"short",day:"numeric",month:"short"})+" · "+weather(row.condition)[1];
        column.append(time);
        if(row.condition)column.append(themedWeatherIcon(row.condition,widget,"wall-day-icon"));
        column.append(el("strong",hourlyTemperature(row,temp)));
        if(n(row.precipitation_probability)!==null)column.append(el("small",number(row.precipitation_probability,0)+" %"));
        hours.append(column);
      }
      heading(hourly,rows[0]?.source==="DMI"?"DMI · Timeprognose, temperatur":"Timeprognose",hours,"Kilden leverer ingen timeprognose.");
    });
  }
  forecast.append(daily);root.append(forecast);
  requestForecast(board,entity,"daily").then(rows=>{
    if(!daily.isConnected)return;
    const days=el("div","","wall-days"+(detailed?" wall-morning-days":""));
    for(const row of rows.slice(0,morning?7:5)){
      if(!Number.isFinite(Date.parse(row.datetime)))continue;
      const [,label]=weather(row.condition);
      const li=el("div","","wall-day"),time=el("time",dateText(row.datetime,zone,{weekday:"short"}));
      time.dateTime=row.datetime;
      const high=temp(row.temperature),low=n(row.templow)!==null?temp(row.templow):"";
      li.append(time,themedWeatherIcon(row.condition,widget,"wall-day-icon"),el("strong",detailed&&low?high+" / "+low:high));
      li.title=label;
      if(n(row.precipitation_probability)!==null)li.append(el("small",number(row.precipitation_probability,0)+" %"+(detailed?"":" regn")));
      days.append(li);
    }
    heading(daily,morning?"Op til 7 dage":"",days,"Kilden leverer ingen døgnprognose.");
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

function pressureGauge(attrs){
  const raw=n(attrs.pressure),unit=String(attrs.pressure_unit||"").toLowerCase();
  const hpa=unit==="pa"&&raw!==null?raw/100:["hpa","mbar"].includes(unit)?raw:null;
  if(hpa===null||hpa<950||hpa>1050)return null;
  const panel=el("figure","","wall-pressure-gauge");
  const ns="http://www.w3.org/2000/svg";
  const shape=(tag,values)=>{const item=document.createElementNS(ns,tag);
    for(const [key,value] of Object.entries(values))item.setAttribute(key,String(value));return item};
  const image=shape("svg",{viewBox:"0 0 120 62","aria-hidden":"true","preserveAspectRatio":"xMidYMid meet"});
  const arc={d:"M10 55 A50 50 0 0 1 110 55",pathLength:100,fill:"none","stroke-width":7,"stroke-linecap":"round"};
  image.append(shape("path",{...arc,stroke:"#31556f"}),
    shape("path",{...arc,stroke:"#67dfdc","stroke-dasharray":(hpa-950)+" 100"}));
  const caption=el("figcaption");
  caption.append(el("strong",number(hpa)+" hPa"),el("small","Skala 950–1050 hPa"));
  panel.append(image,caption);
  return panel;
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
  // Reuse the radar card on this board. Only the explicit radar button starts animation.
  const source=board.shadowRoot?.querySelector('.ha-widget[data-kind="wall-radar"]:not([hidden]) .tl-radar-card');
  const profile=board.newsProfileName();
  const radar=weatherPanel("Nedbørsradar · DMI","weather-inline-radar");
  const map=el("div","","weather-inline-map");
  radar.append(map);
  const mirror=()=>{
    radar.hidden=!source?.isConnected||!!source.closest("[hidden]")||board.newsProfileName()!==profile;
    map.replaceChildren();
    if(radar.parentElement?.classList.contains("wall-weather-top"))
      radar.parentElement.dataset.columns=String([...radar.parentElement.children].filter(card=>!card.hidden).length);
    if(radar.hidden)return;
    for(const node of source.children)map.append(node.cloneNode(true));
  };
  if(source&&!widget.design?.radarHide){
    const observer=new MutationObserver(mirror);
    observer.observe(source,{subtree:true,childList:true,attributes:true,characterData:true});
    observer.observe(source.closest(".ha-widget"),{attributes:true,attributeFilter:["hidden"]});
    root.closest("dialog")?.addEventListener("close",()=>observer.disconnect(),{once:true});
    mirror();
  }
  const inline=!source&&!widget.design?.radarHide?mountRadarCard(map):null;
  const refreshRadar=()=>void inline?.update(board._hass,profile,board._hass.config?.time_zone||"UTC",
    root.isConnected&&!root.hidden&&board.newsProfileName()===profile);
  root.closest("dialog")?.addEventListener("close",()=>inline?.destroy(),{once:true});
  const design=widget.design||{};
  widget={...widget,design:{...design,weatherIconPack:design.weatherDetailPack||design.weatherIconPack,weatherBackground:design.weatherDetailBackground||design.weatherBackground}};
  const zone=board._hass.config?.time_zone||"UTC";
  const names=el("div","","wall-tabs wall-weather-tabs");
  names.setAttribute("aria-label","Vælg vejrsted");
  header.insertBefore(names,header.lastChild);
  const ids=Object.keys(board._hass.states).filter(id=>/^weather\.[a-z0-9_]+$/.test(id));
  const home=()=>weatherEntity(board._hass.states,widget.entity);
  const sources=[...new Set([home(),...ids].filter(Boolean))].slice(0,6);
  let selected=home(),explicitTab=false,generation=0;
  function paint(rows={},settled=false) {
    const current=++generation, entity=selected, localSource=entity===home();
    if(localSource&&wantsDmi(widget)&&!settled)requestDmi(board,widget).then(value=>{
      if(current===generation&&root.isConnected&&Object.keys(value||{}).length)paint(value,true);
    });
    if(current!==generation||!root.isConnected)return;
    const state=validState(board._hass,entity),now=new Date(),snapshot=currentWeather(state);
    const local=localWeather(snapshot.attrs,board._hass,localSource?widget.design:{});
    const {attrs,used}=mergeDmiWeather(local.attrs,rows);
    const condition=snapshot.condition?weather(snapshot.condition)[1]:snapshot.message;
    const unit=attrs.temperature_unit||"";
    const temp=value=>n(value)===null?"—":number(value)+unit;
    root.dataset.condition=snapshot.condition||"";
    applyWeatherVisual(root,widget,currentWeatherIconKey(snapshot.condition,board._hass));
    root.replaceChildren();
    if(local.used.length)root.append(el("small","Lokale sensorer · "+local.used.join(", "),"wall-muted"));
    for(const control of names.children)control.setAttribute("aria-pressed",String(control.dataset.entity===selected));
    if(snapshot.message)root.append(el("p",used.length?"Aktuelt vejr fra DMI-målinger.":
      selected?snapshot.message:"Ingen aktuelle målinger lige nu. Radar og prognose vises særskilt, når de er tilgængelige.","wall-panel"));
    const warning=activeWeatherNotice(board._hass,widget,selected,now);
    if(warning){
      const qualifier=board._hass.states[widget.weatherWarning]?.attributes?.friendly_name;
      root.append(el("div","⚠ "+(qualifier?qualifier+" · ":"Vejrvarsel · ")+warning,"wall-weather-alert"));
    }
    const main=el("div","","wall-weather-grid"),top=el("div","","wall-weather-top");
    const nowCard=weatherPanel("Vejret nu","wall-weather-now");
    const measured=el("div","","wall-current"),reading=el("div");
    reading.append(el("strong",temp(attrs.temperature)),el("span",snapshot.condition?condition:used.length?"DMI-måling":""));
    if(n(attrs.apparent_temperature)!==null)reading.append(el("small","Føles som "+temp(attrs.apparent_temperature),"wall-muted"));
    const extremes=el("small","","wall-muted");
    reading.append(extremes);
    measured.append(themedWeatherIcon(currentWeatherIconKey(snapshot.condition,board._hass),widget,"wall-weather-icon"),reading);
    nowCard.append(measured);
    const wind=weatherPanel("Vindretning","wall-weather-wind");
    wind.append(windCompass({wind_bearing:attrs.wind_bearing}));
    const bearing=compassBearing(attrs.wind_bearing),windFacts=el("div","","wall-wind-facts");
    if(bearing)windFacts.append(el("strong",bearing.label+" · "+number(bearing.degrees,0)+"°"));
    for(const [label,value] of [["Vind",attrs.wind_speed],["Vindstød",attrs.wind_gust_speed]]){
      const metric=weatherMeasure(value,attrs.wind_speed_unit);
      if(metric)windFacts.append(el("span",label+" "+metric));
    }
    if(!windFacts.childElementCount)windFacts.append(el("small","Ingen tilgængelige vindmålinger","wall-muted"));
    wind.append(windFacts);
    const air=weatherPanel("Vejrdata · atmosfære og sol","wall-weather-air"),airBody=el("div","","wall-weather-air-body");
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
    const pressure=pressureGauge(attrs);
    if(pressure)airBody.append(pressure);
    const sun=localSource?validState(board._hass,widget.weatherSun||(!widget.entity?"sun.sun":"")):null;
    const solar=solarDetails(sun,attrs,zone,now);
    if(solar)airBody.append(solar);
    if(!design.weatherHideMoon)airBody.append(moonDetails(now));
    if(!airBody.childElementCount)airBody.append(el("p","Kilden leverer ingen atmosfære- eller soldata.","wall-muted"));
    air.append(airBody);
    const hours=weatherPanel("Time for time · næste 12 timer","wall-weather-hours");
    const rain=weatherPanel("Nedbør · næste 48 timer","wall-weather-rain");
    const week=weatherPanel("7-dages udsigt","wall-weather-week");
    const daily=el("div"),hourCards=el("div","Henter prognose…","wall-hour-cards");
    const chartBody=el("div","Henter prognose…","wall-weather-hours-scroll");
    const graph=el("details","","wall-weather-temp-graph");
    graph.append(el("summary","Temperaturgraf · op til 48 timer"),chartBody);
    const rainBody=el("div","Henter prognose…");
    hours.append(hourCards,graph);rain.append(rainBody);week.append(daily);
    for(const [panel,hide] of [[nowCard,false],[air,design.weatherHideAir],[wind,design.weatherHideWind]])if(!hide)top.append(panel);
    if(!design.radarHide&&(source||inline)){top.append(radar);if(source)mirror()}
    if(top.childElementCount)main.append(top);
    for(const [panel,hide] of [[hours,design.weatherHideHours],[week,design.weatherHideDaily],[rain,design.weatherHideRain]])if(!hide)main.append(panel);
    const footer=el("small",(attrs.friendly_name||selected||"Vejr")+(Number.isFinite(Date.parse(reported(state)))?
      " · Opdateret "+dateText(reported(state),zone,{day:"numeric",month:"short"})+" kl. "+timeText(reported(state),zone):""),"wall-muted");
    root.append(main);
    refreshRadar();
    root.append(footer);
    if(used.length)root.append(dmiAttribution(used,zone));
    for(const [param,label,unit,panel] of [["wind_max","Maks. vind seneste 10 min","m/s",wind],["sun_last1h_glob","Solskin seneste time","min",air],["radia_glob","Solindstråling","W/m²",air],["precip_past10min","Nedbør seneste 10 min","mm",rain]]){
      const row=rows?.[param];
      if(!row||!Number.isFinite(row.value)||observationAge(row.observed)!=="fresh")continue;
      const item=el("small","DMI · "+label+": "+(param.startsWith("precip")&&row.value===-.1?"< 0,1":number(row.value))+" "+unit+" · "+timeText(row.observed,zone),"wall-muted");
      item.title="Station "+row.station+" · "+row.distance_km+" km · DMI CC BY 4.0";panel.append(item);
    }
    const measuredRain=rows?.precip_past1h;
    if(measuredRain&&Number.isFinite(measuredRain.value)&&observationAge(measuredRain.observed)==="fresh"&&!design.weatherHideRain){
      rain.append(el("small","DMI · Målt nedbør seneste time: "+(measuredRain.value===-.1?"< 0,1":number(measuredRain.value))+" mm · "+timeText(measuredRain.observed,zone),"wall-muted"));
    }
    const relevant=()=>current===generation&&root.isConnected;
    requestForecast(board,selected,"daily").then(rows=>{
      if(!relevant())return;
      const days=el("div","","wall-days"),extra=el("div","","wall-days");
      const future=rows.slice(0,10);
      const today=future.find(row=>dayKey(new Date(row.datetime),zone)===dayKey(now,zone));
      if(today)extremes.textContent=[n(today.templow)!==null?"Min "+temp(today.templow):"",
        n(today.temperature)!==null?"Maks "+temp(today.temperature):""].filter(Boolean).join(" / ");
      for(const [i,row] of future.entries()){
        const [,label]=weather(row.condition),day=el("div","","wall-day");
        day.title=label;
        day.append(el("b",dateText(row.datetime,zone,{weekday:"short"})),
          el("small",dateText(row.datetime,zone,{day:"numeric",month:"short"}),"wall-muted"),
          themedWeatherIcon(row.condition,widget,"wall-day-icon"),
          el("strong",temp(row.temperature)+(n(row.templow)!==null?" / "+temp(row.templow):"")));
        if(n(row.precipitation_probability)!==null)day.append(el("small",number(row.precipitation_probability,0)+" % nedbør","wall-muted"));
        (i<7?days:extra).append(day);
      }
      daily.replaceChildren(days.childElementCount?days:el("p","Kilden leverer ingen døgnprognose.","wall-muted"));
      if(extra.childElementCount){
        const more=el("details","","wall-weather-more-days");
        more.append(el("summary","Se flere dage"),extra);daily.append(more);
      }
    });
    (localSource?hourlyForecast(board,widget,selected):requestForecast(board,selected,"hourly")).then(rows=>{
      if(!relevant())return;
      const future=rows;
      const points=future.slice(0,48);
      hourCards.replaceChildren();
      for(const row of points.slice(0,12)){
        const column=el("div","","wall-hour");
        column.append(el("time",timeText(row.datetime,zone)));
        if(row.condition)column.append(themedWeatherIcon(row.condition,widget,"wall-day-icon"));
        column.append(el("strong",hourlyTemperature(row,temp)));
        if(n(row.precipitation_probability)!==null)column.append(el("small",number(row.precipitation_probability,0)+" % nedbør","wall-muted"));
        hourCards.append(column);
      }
      if(!hourCards.childElementCount)hourCards.textContent="Kilden leverer ingen timeprognose.";
      if(rows[0]?.source==="DMI")
        hourCards.before(el("small","Kilde: DMI · temperatur i °C fra HARMONIE","wall-muted"));
      chartBody.replaceChildren(chart(points.map(row=>({
        value:row.temperature,label:timeText(row.datetime,zone),condition:row.condition,
        detail:n(row.precipitation_probability)===null?"":number(row.precipitation_probability,0)+" %",
      })),rows[0]?.source==="DMI"?value=>number(value)+"°C":temp,"weather",widget));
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
    const control=button(board._hass.states[id]?.attributes?.friendly_name||id,()=>{explicitTab=true;selected=id;paint()});
    control.dataset.entity=id;names.append(control);
  }
  let previous;
  const refresh=()=>{
    if(!root.isConnected){clearInterval(timer);return}
    if(document.hidden||root.hidden)return;
    if(!explicitTab)selected=home();
    refreshRadar();
    const key=board.wallTileKey?.({...widget,entity:selected})??Math.floor(Date.now()/60000);
    if(key!==previous){previous=key;void paint()}
  };
  const timer=setInterval(refresh,5000);
  refresh();
  root.closest("dialog")?.addEventListener("close",()=>clearInterval(timer),{once:true});
}


function shopContent(root,board,widget,expanded){return renderOffers(root,board,widget,expanded,()=>openWallView(board,"wall-offers",widget))}
const DEVICE_STATE={on:"Tændt",off:"Slukket",standby:"Standby",playing:"Afspiller",paused:"Sat på pause",idle:"Klar"};
const MEDIA_POWER_ON=128,MEDIA_POWER_OFF=256,MEDIA_SOURCE=2048;

// A detail view only controls players explicitly selected on the current board.
function playerBar(dialog,board){
  if(board.previewMode||board.studioRequested)return;
  const user=board._hass.user?.id,profile=board.activeProfile;
  const bar=el("section","","wall-player-bar");
  const picker=el("select"),title=el("strong"),cover=el("img"),controls=el("div","","wall-tabs"),status=el("output");
  const metadata=el("div","","wall-player-metadata"),description=el("small");
  const track=el("div","","wall-player-track"),progress=el("progress"),position=el("span"),duration=el("span");
  progress.setAttribute("aria-label","Rapporteret afspilningsposition");
  track.hidden=true;track.append(position,progress,duration);metadata.append(title,description);
  cover.alt="";cover.onerror=()=>{cover.hidden=true};
  picker.setAttribute("aria-label","Afspiller på tavlen");
  bar.append(cover,metadata,picker,controls,status,track);
  const players=()=>{
    if(user!==board._hass.user?.id||profile!==board.activeProfile||board._hass.connection?.connected===false||
        board.previewMode||board.studioRequested)return [];
    const ids=new Set();
    for(const w of board.cfg.widgets||[]){
      if(!["wall-status","wall-morning-controls"].includes(w?.kind)||w.removed||!board.scheduledVisible(w))continue;
      for(const id of w.wallDevices||[])ids.add(id);
    }
    return [...ids].map(id=>mediaPlayer(board._hass,id)).filter(Boolean);
  };
  let busy=false,signature="";
  async function send(id,action,value){
    if(busy||!dialog.open||!bar.isConnected||!players().some(p=>p.id===id))return;
    busy=true;status.textContent="";draw();
    try{await mediaAction(board._hass,id,action,value)}
    catch{status.textContent="Kunne ikke betjene afspilleren."}
    finally{busy=false;if(dialog.open)draw()}
  }
  function draw(){
    const rows=players(),p=rows.find(p=>p.id===picker.value)||rows.find(p=>p.pause)||rows[0];
    const media=p?.available&&board._hass.states?.[p.id]?.attributes;
    const total=media?.media_duration,at=media?.media_position;
    const showTrack=Number.isFinite(total)&&total>0&&Number.isFinite(at)&&at>=0&&at<=total;
    const pretty=value=>Math.floor(value/60)+":"+String(Math.floor(value%60)).padStart(2,"0");
    track.hidden=!showTrack;
    if(showTrack){progress.max=total;progress.value=at;position.textContent=pretty(at);duration.textContent=pretty(total)}
    else{progress.removeAttribute("value");position.textContent=duration.textContent=""}
    const key=JSON.stringify([rows,p?.id,busy]);
    if(key===signature)return;
    signature=key;bar.hidden=!p;
    if(!p){picker.replaceChildren();controls.replaceChildren();title.textContent="";cover.removeAttribute("src");return}
    picker.replaceChildren(...rows.map(row=>new Option(row.name,row.id)));
    picker.value=p.id;picker.disabled=busy;
    title.textContent=p.title||p.name;
    description.textContent=[p.artist,p.source,p.status].filter(Boolean).join(" · ");
    cover.hidden=!p.cover;
    if(p.cover)cover.src=p.cover;else cover.removeAttribute("src");
    const cmd=(label,action)=>{
      const b=button(label,()=>send(p.id,action));
      b.disabled=busy;return b;
    };
    controls.replaceChildren();
    if(p.pause)controls.append(cmd("Ⅱ Pause","media_pause"));
    if(p.play)controls.append(cmd("▶ Afspil","media_play"));
    if(p.setVolume){
      const slider=el("input");
      slider.type="range";slider.min="0";slider.max="100";slider.value=p.volume;
      slider.setAttribute("aria-label","Lydstyrke");slider.disabled=busy;
      const level=el("span",p.volume+" %");
      slider.oninput=()=>level.textContent=slider.value+" %";
      slider.onchange=()=>send(p.id,"volume_set",Number(slider.value));
      controls.append(slider,level);
    }else if(p.stepVolume)controls.append(cmd("Lyd −","volume_down"),cmd("Lyd +","volume_up"));
  }
  picker.onchange=()=>{status.textContent="";draw()};
  if(dialog.dataset.wallKind==="devices")dialog.querySelector(".wall-view-body").prepend(bar);
  else dialog.append(bar);
  draw();
  const timer=setInterval(()=>{if(!dialog.isConnected||!dialog.open)clearInterval(timer);else draw()},1500);
  dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
}

function deviceContent(root,board,widget) {
  const overview=el("div","","wall-control-overview"),links=el("nav"),summary=el("section","","wall-panel wall-control-board");
  const side=el("aside","","wall-control-side"),mini=el("div","","wall-control-mini");
  links.setAttribute("aria-label","Visninger på tavlen");
  mini.setAttribute("role","img");
  mini.setAttribute("aria-label","Skitse af synlige kort på den aktive tavle");
  side.setAttribute("aria-label","Automatik og skærmstatus");
  const canEdit=()=>board._hass?.user?.is_admin===true&&!board.previewMode&&!board.studioRequested&&board.cfg.kiosk!=="yes";
  let prior="",planKey="",planConfig,plan;
  const refresh=()=>{
    void board.automaticBoardSelection; // Reuse the current visibility-filtered model, never request more data.
    const model=board.boardModel;
    const active=model?.profiles.get(board.activeProfile);
    const types={"wall-status":"Status","wall-weather":"Vejr","wall-radar":"Radar","wall-prices":"Energi",
      "wall-offers":"Tilbud","wall-morning-controls":"Hurtigvalg",calendar:"Kalender",clock:"Ur",news:"Nyheder"};
    const boxes=(board.cfg.widgets||[]).filter(w=>w&&!w.removed&&board.scheduledVisible(w))
      .map(w=>[w.title||types[w.kind]||"Kort",w.kind,w]);
    for(const id of ["c0","c1"])if(board.mainVisible(id)&&board.cfg.layout?.[id]&&
      (board.cfg["camera"+id[1]]||board.cameraURL(+id[1])))boxes.push(["Kamera "+(+id[1]+1),"camera",board.cfg.layout[id]]);
    const now=new Date(),params=new URLSearchParams(location.search);
    const screen=params.get("screen")||"",device=board.registeredDeviceId;
    const zone=board._hass.config?.time_zone||"UTC";
    const key=[screen,zone,Math.floor(+now/60000)].join("|");
    if(planKey!==key||planConfig!==board.baseConfig){
      planKey=key;planConfig=board.baseConfig;
      plan=screen&&model?.screens.get(screen)?.rules.length?profileDay(model,screen,now,zone):null;
    }
    const scoped=field=>{
      const values=board.baseConfig?.[field];
      return device&&values&&Object.prototype.hasOwnProperty.call(values,device)?values[device]:null;
    };
    const rotation=scoped("rotations"),events=scoped("event_rules");
    const rotationCards=rotation?.enabled===true&&model?rotationEntries(model,rotation.entries).slice(0,8):[];
    const eventCount=Array.isArray(events)?events.filter(rule=>rule?.enabled===true&&model?.boards.has(rule.boardId)).length:0;
    const connected=board._hass.connection?.connected;
    const stage=board.shadowRoot?.querySelector(".stage");
    const ratio=stage?.clientWidth>0&&stage?.clientHeight>0?stage.clientWidth/stage.clientHeight:16/9;
    const snapshot=JSON.stringify([active?.title,board.activeProfile,board.manualBoardProfile,board.eventActive,
      board.rotationActive,connected,board.automaticBoardSelection?.source,key,plan,rotationCards,eventCount,Boolean(device),canEdit(),ratio,
      boxes.map(([label,kind,w])=>[label,kind,w.x,w.y,w.w,w.h])]);
    if(snapshot===prior)return;
    prior=snapshot;
    mini.replaceChildren();
    mini.style.setProperty("--wall-mini-ratio",String(ratio));
    for(const [label,kind,w] of boxes){
      if(![w.x,w.y,w.w,w.h].every(Number.isFinite))continue;
      const tile=el("span","","wall-control-tile");
      tile.dataset.kind=kind;
      tile.title=label;
      const drawing=miniatureArtwork(root.ownerDocument,kind);
      if(drawing)tile.append(drawing);
      tile.append(el("small",label));
      Object.assign(tile.style,{left:w.x+"%",top:w.y+"%",width:w.w+"%",height:w.h+"%"});
      mini.append(tile);
    }
    const title=el("header","","wall-control-board-heading");
    title.append(el("h3","Aktivt LiveBoard · "+(active?.title||board.activeProfile||"Standardvisning")));
    if(canEdit())title.append(button("Redigér i Studio",()=>{
      if(!canEdit()||!root.isConnected)return;
      root.closest("dialog")?.close();board.openStudio();
    }));
    summary.replaceChildren(title);
    const source=board.manualBoardProfile?"Manuelt valg":board.eventActive?"Hændelse":board.rotationActive?"Rotation":
      board.automaticBoardSelection?.source==="schedule"?"Tidsplan":"Fast visning";
    summary.append(el("p",source,"wall-control-mode"));
    if(mini.children.length)summary.append(mini);
    const fact=(title,copy,items=[])=>{
      const card=el("section","","wall-panel wall-control-fact");
      card.append(el("h3",title),el("p",copy));
      if(items.length){
        const list=el("ul");
        for(const [label,current] of items){
          const li=el("li",label);
          if(current)li.setAttribute("aria-current","true");
          list.append(li);
        }
        card.append(list);
      }
      return card;
    };
    const clock=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
    side.replaceChildren(fact("TimeSwitch",plan?"Ugeplan for denne skærm":"Ingen ugeplan på dette skærmlink",
      (plan?.rows||[]).slice(0,8).map(slot=>[(slot.profile?.title||"Standardvisning")+" · "+clock(slot.start)+"–"+clock(slot.end),
        slot.start<slot.end?slot.start<=plan.minute&&plan.minute<slot.end:slot.start<=plan.minute||plan.minute<slot.end])),
      fact("Rotation",board.rotationActive?"Kører nu":rotationCards.length?"Konfigureret · kører ikke nu":"Ingen aktiv rotation",
        rotationCards.map(row=>[(model.profiles.get(row.profile)?.title||row.profile)+" · "+row.durationMs/1000+" sek.",board.rotationActive&&row.profile===board.activeProfile])),
      fact("EventSwitch",board.eventActive?"Hændelsesvisning aktiv":eventCount?eventCount+" aktive regler · afventer hændelse":"Ingen aktive regler"),
      fact("Denne skærm",connected===false?"Offline":connected===true?"Forbundet til Home Assistant":"Forbindelse ukendt",
        [[device?"Registreret":"Ikke registreret",false]]));
  };
  for(const [id,title] of [["home","Overblik"],["camera","Kameraer"],["wall-weather","Vejr"],["news","Nyheder"],
    ["calendar","Kalender"],["wall-offers","Tilbud"],["wall-prices","Energi"]]){
    if(morningRoutes(board).has(id))links.append(button(title,()=>{
      const route=morningRoutes(board).get(id);
      if(!route)return;
      root.closest("dialog")?.close();route();
    }));
  }
  overview.append(links,summary,side);root.append(overview);
  const grid=el("div","","wall-device-grid"),notice=el("p","","wall-muted");
  notice.setAttribute("role","status");root.append(grid,notice);
  const pending=new Set(),tiles=new Map();
  function draw() {
    refresh();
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
        const state=board._hass?.states?.[id],allowed=Array.isArray(widget.wallDevices)&&widget.wallDevices.includes(id);
        if(pending.has(id)||!allowed||!root.isConnected||!root.closest("dialog")?.open||
          board.previewMode||board.studioRequested||board._hass.connection?.connected===false||
          !board.cfg.widgets?.includes(widget)||!board.scheduledVisible(widget)||
          !state||["unknown","unavailable"].includes(state.state))return;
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

function morningRoutes(board){
  const routes=new Map();
  if(board.previewMode||!board._hass)return routes;
  routes.set("home",()=>board.closeDetailDialogs());
  const camera=["c0","c1"].find(id=>{
    const i=Number(id.slice(1));
    return board.mainVisible(id)&&board.cfg.elementSettings?.[id]?.fullscreen!==false&&
      !!(board.cfg["camera"+i]||board.cameraURL(i));
  });
  if(camera)routes.set("camera",()=>{
    if(board.mode!==camera)board.focus(camera);
  });
  for(const [index,entry] of (board.cfg.widgets||[]).slice(0,22).entries()){
    const kind=entry?.kind;
    if(!entry||routes.has(kind)||!board.scheduledVisible(entry))continue;
    if(kind==="wall-status"&&entry.wallNavigation===true&&entry.wallDevices?.some(id=>board._hass.states[id])){
      routes.set("devices",()=>openWallView(board,"devices",entry));
    }else if(kind==="news"&&entry.morningNews!==true){
      // Reuse the current ticker's own filtered headlines, never another profile's data.
      routes.set(kind,()=>board.shadowRoot.querySelector(
        '.ha-widget[data-widget-index="'+index+'"] .wall-news-open')?.click());
    }else if(entry.fullscreen&&["wall-weather","wall-offers","wall-prices","calendar"].includes(kind)){
      routes.set(kind,()=>openWallView(board,kind,board.wallWidget(entry)));
    }
  }
  return routes;
}

export function paintWallStatus(root, board, widget, force=false) {
  if(widget.wallNavigation===true){
    const read=()=>({
      available:new Set(morningRoutes(board).keys()),
      current:board.shadowRoot.querySelector("dialog.wall-detail[open]")?.dataset.wallKind||
        (["c0","c1"].includes(board.mode)?"camera":"home"),
      quality:!navigator.onLine||board._hass.connection?.connected===false?"Offline":
        board._hass.connection?.connected===true?"Online":"",
    });
    const go=key=>{
      const action=morningRoutes(board).get(key);
      if(!action)return;
      board.closeDetailDialogs();
      if(key!=="camera"&&["c0","c1"].includes(board.mode))board.focus(board.mode);
      action();
      const dialog=board.shadowRoot.querySelector("dialog.wall-detail[open]");
      dialog?.addEventListener("close",()=>root.morningRefresh?.(),{once:true});
    };
    root.classList.add("morning-nav");
    if(!root.morningRefresh)root.morningRefresh=morningNavigation(root,read,go);
    else root.morningRefresh();
    return;
  }
  if(root.morningRefresh){
    root.morningRefresh=null;
    root.wallMarker=null;
    root.classList.remove("morning-nav");
  }
  const zone=board._hass.config?.time_zone||"UTC", state=validState(board._hass,widget.entity);
  const date=new Date(),day=dayKey(date,zone);
  const travel=validState(board._hass,widget.wallTravel), message=validState(board._hass,widget.wallMessage);
  const next=board.agendaState?.items?.find(item=>!item.allDay&&item.when*1000>=+date&&item.when*1000<=+date+90*60000);
  const mist=root.classList.contains("wall-status-with-profiles");
  const sun=validState(board._hass,"sun.sun");
  const quality=!navigator.onLine||board._hass.connection?.connected===false?"Offline":
    board._hass.connection?.connected===true?"Online":"";
  const liveProfile=board.previewMode?"":board.activeProfile||"";
  const marker=[Math.floor(date.getTime()/60000),zone,state?.state,reported(state),sun?.state,
    sun?.attributes?.next_rising,sun?.attributes?.next_setting,quality,liveProfile,state?.attributes?.temperature,next?.when,next?.title,navigator.onLine,board.previewMode,travel?.last_updated,message?.last_updated,...(widget.wallDevices||[]).map(id=>board._hass.states[id]?.state)].join("/");
  if(!force&&root.wallMarker===marker)return;
  root.wallMarker=marker;
  const label=el("span",mist?dateText(date,zone,{weekday:"short",day:"numeric",month:"short",year:"numeric"}):
    (dateText(date,zone,{weekday:"long",day:"numeric",month:"short",year:"numeric"})+" · Uge "+weekNumber(day)).toUpperCase(),"wall-date");
  const clock=el("strong",mist?timeText(date,zone).replace(".",":"):timeText(date,zone),"wall-clock");
  const snapshot=currentWeather(state),value=snapshot.attrs.temperature;
  const [icon,condition]=weather(currentWeatherIconKey(snapshot.condition,board._hass));
  const right=el("div","","wall-status-right");
  if(mist){
    const brand=el("div","","morning-nav-brand wall-mist-brand");
    brand.append(morningIcon(root.ownerDocument,"home-outline"));
    const text=el("div");text.append(el("strong","Tiny LiveBoard"),el("small","INFOTAVLE"));brand.append(text);
    const solar=el("div","","wall-mist-sun");
    for(const [key,glyph,name] of [["next_rising","↑","Næste solopgang"],["next_setting","↓","Næste solnedgang"]]){
      const time=Date.parse(sun?.attributes?.[key]);
      if(!Number.isFinite(time))continue;
      const sameDay=dayKey(new Date(time),zone)===day;
      const item=el("span",glyph+" "+(sameDay?"":dateText(time,zone,{weekday:"short"})+" ")+timeText(time,zone));
      item.title=name;item.setAttribute("aria-label",name+" "+item.textContent.slice(2));solar.append(item);
    }
    const status=el("div","","wall-mist-status");
    if(quality){const label=el("span",quality,"morning-nav-status");label.dataset.online=String(quality==="Online");status.append(label)}
    if(liveProfile){
      const title=board.cfg?._liveboard_titles?.[board.cfg._liveboard_ids?.[liveProfile]];
      status.append(el("span",typeof title==="string"&&title?title:liveProfile,"wall-mist-profile"));
    }
    if(!board.previewMode&&widget.wallDevices?.length)status.append(button("Hjem & enheder",()=>openWallView(board,"devices",widget)));
    root.replaceChildren(brand,label,clock,solar,status);
    return;
  }
  if(snapshot.condition)right.append(el("span",[icon,n(value)===null?"":number(value)+(state.attributes.temperature_unit||""),condition].filter(Boolean).join(" "),"wall-status-weather"));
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


const fullscreenBrand={
  "wall-offers":["Tilbud og energi","cart-outline"],
  "wall-prices":["Energi og priser","lightning-bolt-outline"],
  news:["Nyheder og kalender","newspaper-variant-outline"],
  devices:["Kontrolcenter","home-automation"],
  "wall-weather":["Vejrcenter","weather-partly-cloudy"],
};
function detailHeader(dialog,header,heading,close,board,kind){
  const branding=fullscreenBrand[kind];
  if(!branding){header.append(heading,close);return}
  header.classList.add("wall-full-header");
  const title=el("div","","wall-full-identity"),text=el("div");
  const label=el("small","Tiny LiveBoard · "+branding[0]);
  text.append(label,heading);
  title.append(morningIcon(header.ownerDocument,branding[1]),text);
  const clock=el("div","","wall-full-clock"),time=el("time"),date=el("small");
  clock.append(time,date);header.append(title,clock,close);
  const update=()=>{
    if(!dialog.open)return;
    const now=new Date(),zone=board._hass.config?.time_zone||"UTC";
    time.dateTime=now.toISOString();
    time.textContent=timeText(now,zone).replace(".",":");
    date.textContent=dateText(now,zone,{weekday:"short",day:"numeric",month:"short"});
  };
  queueMicrotask(update);
  const timer=setInterval(update,15000);
  dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
}

export function openWallView(board, kind, widget={}, items=[]) {
  const titles={calendar:"Kalender","wall-weather":"Vejrudsigt","wall-radar":"DMI nedbørsradar","wall-prices":"Priser & statistik · el & benzin",
    "wall-offers":"Ugens tilbud",news:"Nyheder · seneste overskrifter",devices:"Kontrolcenter · hjem og enheder"};
  const dialog=el("dialog","","news-reader wall-detail");
  dialog.dataset.wallKind=kind;
  const header=el("header");
  const heading=el("h2",titles[kind]);heading.id="wall-detail-title";
  detailHeader(dialog,header,heading,button("× Luk",()=>dialog.close()),board,kind);
  dialog.setAttribute("aria-labelledby",heading.id);
  const root=el("div","","wall-view-body");dialog.append(header,root);
  if(!board.wallLayout)dialog.classList.add("wall-modal");
  board.showDashboardDialog(dialog);
  if(["devices","news","wall-offers","wall-prices"].includes(kind))playerBar(dialog,board);
  const loadDetail=(loader,render)=>{root.replaceChildren(el("p","Indlæser…","wall-muted"));loader().then(module=>{if(!dialog.open||!root.isConnected)return;root.replaceChildren();render(module)}).catch(()=>{if(dialog.open&&root.isConnected)root.replaceChildren(el("p","Visningen kunne ikke indlæses.","wall-muted"),button("Prøv igen",()=>loadDetail(loader,render)))})};
  if(kind==="calendar")loadDetail(()=>import("./agenda-view.js?v=0.1.81"),m=>m.agendaContent(root,board,dialog,header));
  if(kind==="devices")deviceContent(root,board,widget);
  if(kind==="wall-radar")loadDetail(()=>import("./radar-view.js?v=0.1.81"),m=>m.radarView(root,board,dialog,header,widget.design||{}));
  if(kind==="wall-weather"){
    dialog.classList.add("wall-weather-detail");
    const weatherRoot=el("div"), radarRoot=el("div");radarRoot.hidden=true;root.append(weatherRoot,radarRoot);
    weatherDetail(weatherRoot,board,widget,header);
    let cleanup=null,radarGeneration=0;
    const toggle=button("Radar",async()=>{
      const opening=radarRoot.hidden;radarRoot.hidden=!opening;weatherRoot.hidden=opening;toggle.textContent=opening?"Vejrudsigt":"Radar";
      const token=++radarGeneration;
      if(opening){radarRoot.replaceChildren(el("p","Indlæser radar…","wall-muted"));try{const {radarView}=await import("./radar-view.js?v=0.1.81");if(token!==radarGeneration||!dialog.open||radarRoot.hidden)return;radarRoot.replaceChildren();cleanup=radarView(radarRoot,board,dialog,header,widget.design||{})}catch{if(token===radarGeneration&&dialog.open)radarRoot.replaceChildren(el("p","Radar kunne ikke indlæses. Skift tilbage og prøv igen.","wall-muted"))}}
      else{cleanup?.();cleanup=null;radarRoot.replaceChildren()}
    });
    if(!widget.design?.radarHide)header.insertBefore(toggle,header.lastChild);
  }
  if(kind==="wall-prices")priceContent(root,board,widget,true);
  if(kind==="wall-offers"){
    const prices=board.cfg?.widgets?.find(w=>w?.kind==="wall-prices"&&board.scheduledVisible(w)&&!w.hidden&&!w.removed&&w.fullscreen!==false);
    const store=el("section","","economy-store"),summary=el("aside","","economy-summary");
    root.classList.add("economy-view");
    if(prices)root.classList.add("with-energy");
    root.append(store,summary);
    let shop=null,energy=null,signature="";
    const live=()=>dialog.open&&root.isConnected;
    const priced=(value,unit)=>n(value)===null?"Ikke tilgængelig":money(value)+(unit?" "+unit:"");
    const renderSummary=()=>{
      if(!live())return;
      const key=JSON.stringify([shop,energy]);if(key===signature)return;signature=key;
      const facts=el("dl");
      const add=(name,value)=>facts.append(el("dt",name),el("dd",value));
      add("Butiksvalg",shop?.selection||"Alle butikker");
      if(shop?.category)add("Kategori",shop.category);
      add("Viste tilbud med billede",shop?.visible?String(shop.visible):
        shop?.pending||shop?.matched?"Henter…":shop?"0":"Afventer");
      if(prices&&board.cfg.widgets?.includes(prices)&&board.scheduledVisible(prices)){
        add(energy?.own?"Elpris fra valgt kilde":"Spotpris"+(energy?.zone?" · "+energy.zone:""),
          energy?priced(energy.current,energy.unit):"Afventer");
        if(energy?.quarters)add("Gns. · "+energy.quarters+(energy.quarters===1?" kvarter":" kvarterer"),priced(energy.average,"kr./kWh"));
        add("Blyfri 95 · senest vist",energy?priced(energy.fuel,energy.fuelUnit):"Afventer");
      }
      summary.replaceChildren(el("h3","Husholdningsøkonomi"),facts);
    };
    renderOffers(store,board,widget,true,undefined,data=>{shop=data;renderSummary()});
    renderSummary();
    if(prices){
      const aside=el("aside","","economy-prices");
      aside.append(el("h3","Energi og brændstof"));
      store.classList.add("with-prices");root.append(aside);
      const jump=(text,destination)=>{
        const link=button(text,()=>{
          destination.tabIndex=-1;
          destination.focus({preventScroll:true});
          destination.scrollIntoView({block:"start"});
        });
        link.classList.add("economy-jump");return link;
      };
      store.insertBefore(jump("Se energi og priser ↓",aside),store.querySelector(".wall-shop-main"));
      aside.prepend(jump("↑ Tilbage til tilbud",store));
      priceContent(aside,board,prices,true,data=>{energy=data;renderSummary()});
    }
    if(!board.previewMode&&board.mediaButton)header.insertBefore(board.mediaButton(),header.lastChild);
  }
  if(kind==="news")loadDetail(()=>import("./news-view.js?v=0.1.81"),m=>m.newsContent(root,board,items,widget,header));
}

export function paintWallTile(root,board,widget) {
  if(widget.kind==="wall-status"){paintWallStatus(root,board,widget,true);return}
  root.classList.add("wall-tile-body");
  if(widget.kind==="wall-weather")weatherContent(root,board,widget);
  if(widget.kind==="wall-prices")priceContent(root,board,widget,false);
  if(widget.kind==="wall-offers")shopContent(root,board,widget,false);
}

export const wallCSS = morningNavigationCSS + `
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
.wall-status-with-profiles:not(.morning-nav){grid-template-columns:max-content minmax(0,1.3fr) max-content minmax(0,1fr) minmax(0,1.2fr);gap:clamp(5px,.9vw,16px);
  padding-inline-end:calc(max(6px,.75vw) + var(--wall-toolbar-gutter,0px))!important}
.wall-mist-sun,.wall-mist-status{display:flex;align-items:center;justify-content:center;min-width:0;gap:6px;flex-wrap:wrap;font-size:clamp(10px,1vw,16px)}
.wall-mist-sun{color:var(--wall-text);font-variant-numeric:tabular-nums}
.wall-mist-status{justify-content:flex-end}
.wall-mist-profile{border:1px solid var(--tl-accent);padding:3px 8px;border-radius:14px;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wall-mist-status button{font-size:.84em;min-height:30px}
@media(max-width:850px){
  .wall-status-with-profiles:not(.morning-nav){grid-template-columns:minmax(0,1fr) auto minmax(0,.8fr)}
  .wall-mist-brand,.wall-mist-sun,.wall-mist-status button{display:none}
}
@media(max-width:460px){
  .wall-status-with-profiles:not(.morning-nav){grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto;
    align-content:center;justify-items:start;gap:4px;padding-right:calc(var(--wall-toolbar-gutter,0px) + 3px)!important}
  .wall-status-with-profiles .wall-date{max-width:100%;white-space:normal;line-height:1.13}
  .wall-status-with-profiles .wall-clock{font-size:clamp(18px,5.1vw,26px)}
  .wall-mist-status{display:none}
}
.wall-control-overview{display:grid;grid-template-columns:clamp(128px,16%,232px) minmax(0,1.8fr) minmax(0,1fr);gap:10px;align-items:start}
.wall-control-mini{position:relative;width:100%;max-width:calc(44vh * var(--wall-mini-ratio,1.778));aspect-ratio:var(--wall-mini-ratio,1.778);margin:6px auto 0;background:#081423;overflow:hidden;border:1px solid #347ba0;border-radius:8px;box-sizing:border-box}
.wall-control-tile{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;
  border-radius:5px;border:1px solid #45b9e8;overflow:hidden;background:linear-gradient(125deg,#174663,#0b2538);color:#eafaff}
.wall-control-tile[data-kind=camera]{background:linear-gradient(145deg,#163d59,#102134)}
.wall-control-tile[data-kind=news]{border-color:#9c88fa;background:#282051}
.wall-control-tile[data-kind=calendar],.wall-control-tile[data-kind=wall-morning-controls]{border-color:#42e3b6;background:#0b373c}
.wall-control-tile svg{width:80%;height:65%;min-height:0;color:#a8e7ff;pointer-events:none}
.wall-control-tile path{fill:none;stroke:currentColor;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round}
.wall-control-tile small{font-size:clamp(7px,.8vw,13px);line-height:1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wall-control-overview nav,.wall-control-side{display:grid;gap:6px;align-content:start;min-width:0}
.wall-control-overview .wall-panel{min-width:0;background:radial-gradient(ellipse at 80% 130%,#105067,#07182a 65%);color:#eafaff;padding:10px;border:1px solid #347ba0}
.wall-control-overview h3{margin:0;font-size:clamp(15px,1.32vw,23px);overflow-wrap:anywhere}
.wall-control-board-heading{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.wall-control-board-heading button,.wall-control-overview nav button{min-height:44px}
.wall-control-mode,.wall-control-fact p{margin:4px 0;color:#bddef6;font-size:clamp(12px,1.02vw,17px)}
.wall-control-fact ul{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),1fr));gap:4px;margin:6px 0 0;padding:0;list-style:none}
.wall-control-fact li{border:1px solid #406a8c;border-radius:5px;line-height:1.2;font-size:clamp(11px,.88vw,15px);padding:4px;overflow-wrap:anywhere}
.wall-control-fact li[aria-current]{background:#075e86;border-color:#76eaff}
.wall-detail[data-wall-kind=devices] .wall-player-bar{position:static;order:1}
.wall-detail[data-wall-kind=devices] .wall-view-body{align-content:start}
.wall-detail[data-wall-kind=devices] .wall-device-grid{order:2}
.wall-detail[data-wall-kind=devices] .wall-view-body>p[role="status"]{order:3}
.wall-player-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;position:sticky;bottom:0;z-index:3;padding:10px;background:linear-gradient(110deg,#142c4e,#071429);border:1px solid #427bb0;border-radius:12px;color:#edfbff}
.wall-player-bar[hidden],.wall-player-bar [hidden],.wall-player-bar output:empty{display:none}
.wall-player-metadata{flex:1 1 120px;min-width:0;max-width:100%}
.wall-player-metadata strong,.wall-player-metadata small{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wall-player-metadata small{color:#c6def2;font-size:.81em}
.wall-player-track{display:flex;align-items:center;gap:8px;flex:1 0 100%;min-width:0;font-size:.8em;font-variant-numeric:tabular-nums}
.wall-player-track progress{flex:1;min-width:0;height:9px;accent-color:#68e0db}
.wall-player-bar .wall-button{min-height:44px}
.wall-player-bar .wall-tabs{align-items:center}
.wall-detail .wall-player-bar img{flex:none;width:48px;height:48px;object-fit:contain;background:var(--wall-surface,#0a2133);border-radius:6px}
.wall-player-bar select{max-width:min(100%,190px);min-height:44px;background:#10273a;color:white;border:1px solid #4487b9;border-radius:7px}
.wall-player-bar input{width:clamp(90px,15vw,260px);min-height:40px;accent-color:#5ce8ff}
@media(max-width:950px){
  .wall-control-overview{grid-template-columns:minmax(0,1fr)}
  .wall-control-side{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wall-control-mini{max-width:min(550px,calc(48vh * var(--wall-mini-ratio,1.778)))}
  .wall-control-overview nav{display:flex;overflow-x:auto}
  .wall-control-overview nav button{flex:none}
  .wall-player-bar{position:static;gap:6px}
}
@media(max-width:460px){.wall-control-side{grid-template-columns:minmax(0,1fr)}}
.wall-device-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(280px,100%),1fr));gap:12px}
.wall-device{display:grid;justify-items:start;gap:12px;background:linear-gradient(145deg,#293f54,#182639)}
.wall-device-state{margin:0;border-bottom:1px solid var(--wall-border);width:100%;padding-bottom:8px;color:#afd2ed}

.board.wall-dashboard .widget-title{text-transform:uppercase;font-weight:680;flex:none;font-size:clamp(11px,1.3vw,24px);padding:10px 12px}
.board [data-morning-summary]>.widget-title{white-space:normal;overflow-wrap:anywhere;line-height:1.15;text-transform:none;color:#f1fbff;background:linear-gradient(110deg,#14374d,#0a2133);border-bottom:1px solid #377993}
.board [data-morning-summary]>.widget-content{overscroll-behavior:contain}
.board [data-morning-summary][data-kind=calendar]>.widget-content{padding:5px 8px 8px}
.board [data-morning-summary] .agenda-date{display:block;color:#aacce1;font-size:.82em;margin:0 4px 4px}
.board [data-morning-summary] .wall-agenda-open{appearance:none;display:inline-block;max-width:100%;margin:1px 4px 5px;padding:4px 7px;font:inherit;font-size:.82em;white-space:normal;overflow-wrap:anywhere;color:#dff7ff;background:#18384f;border:1px solid #467e9c;border-radius:6px;cursor:pointer}
.board [data-morning-summary] .widget-agenda{padding:0 2px}
.board [data-morning-summary] .widget-agenda .agenda-row{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);align-items:start;gap:8px;margin:3px 0;padding:5px 7px;border:1px solid #295974;border-radius:7px;background:#0a1e2d}
.board [data-morning-summary] .agenda-row time{min-width:0;color:#a8e8fd;font-weight:700;font-variant-numeric:tabular-nums}
.board [data-morning-summary] .agenda-row span,.board [data-morning-summary] .agenda-row time{overflow-wrap:anywhere}
.board [data-morning-summary] .wall-tile-body{padding:6px 8px 8px!important}
.board [data-morning-summary] .wall-weather-summary,.board [data-morning-summary] .wall-price-grid{grid-template-columns:repeat(auto-fit,minmax(min(126px,100%),1fr));align-items:start;gap:6px}
.board [data-morning-summary] .wall-morning-metrics{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,auto);gap:3px 5px;margin:0;font-size:.86em;line-height:1.25;color:#d2edff}
.board [data-morning-summary] .wall-morning-metrics dt,.board [data-morning-summary] .wall-morning-metrics dd{margin:0;min-width:0;overflow-wrap:anywhere}
.board [data-morning-summary] .wall-morning-metrics dd{text-align:right;font-variant-numeric:tabular-nums}
.board [data-morning-summary] .wall-morning-forecast-title{margin:5px 0 3px;font-size:1em}
.wall-morning-forecast-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(202px,100%),1fr));gap:5px;margin-top:6px;align-items:start}
.wall-morning-forecast-grid>section{min-width:0;padding:4px;border:1px solid #397392;border-radius:8px;background:#10273a}
.board [data-morning-summary] .wall-morning-forecast-grid .wall-morning-hours,.board [data-morning-summary] .wall-morning-forecast-grid .wall-morning-days{
  grid-template-columns:repeat(auto-fit,minmax(min(30px,100%),1fr));gap:3px;margin-top:1px}
.wall-morning-forecast-grid .wall-day{font-size:.77em;padding:3px 1px!important}
.wall-morning-forecast-grid .wall-day time{font-weight:650;font-variant-numeric:tabular-nums}
.wall-morning-forecast-grid .wall-morning-hours time{font-size:clamp(8px,.67vw,12px);white-space:nowrap;letter-spacing:-.02em}
.wall-morning-forecast-grid .wall-day strong{font-size:1em;line-height:1.13}
.wall-morning-forecast-grid .wall-day-icon{font-size:1.25em}
.wall-morning-forecast-grid .wall-morning-forecast-title{margin-top:0!important}

.board [data-morning-summary] .wall-days{grid-template-columns:repeat(auto-fit,minmax(min(39px,100%),1fr));gap:4px}
.board [data-morning-summary] .wall-day,.board [data-morning-summary] .wall-price-grid>.wall-panel{padding:4px;border:1px solid #295974;border-radius:7px;background:#0a1e2d;overflow-wrap:anywhere}
.board [data-morning-summary] .wall-price-grid>.wall-panel>*{min-width:0;max-width:100%;overflow-wrap:anywhere}
.board [data-morning-summary] .wall-price-grid>.wall-panel small{display:block;line-height:1.26;margin-top:3px}
.board [data-morning-summary] .wall-price-value{color:#d1f6c6}
@media(max-width:600px){
  .board [data-morning-summary] .wall-tile-body{padding:4px!important}
  .board [data-morning-summary] .wall-price-grid{grid-template-columns:repeat(auto-fit,minmax(min(74px,100%),1fr))}
  .board [data-morning-summary] .wall-price-value{line-height:1.2}
  .board [data-morning-summary] .agenda-date{margin-bottom:2px}
  .board [data-morning-summary] .agenda-row{gap:4px}
  .board [data-morning-summary] .wall-day{padding:3px 2px;gap:2px;line-height:1.15}
  .board [data-morning-summary] .wall-day-icon{font-size:1.05em}


  .board [data-morning-summary] .wall-morning-metrics,.board [data-morning-summary] .agenda-row{font-size:.9em}
}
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
.morning-card-host{height:100%;min-height:0;padding:0!important;overflow:hidden}
.board.wall-dashboard .ha-widget[data-news-view="morning"]{border:0}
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
.wall-detail>header.wall-full-header{gap:7px 12px;background:linear-gradient(110deg,var(--wall-surface,#0a1e35),var(--wall-bg,#081524));
  padding:6px 9px;border-bottom-color:var(--tl-accent,#65bcff)}
.wall-full-identity{flex:1 1 195px;min-width:0;display:flex;align-items:center;gap:8px}
.wall-full-identity>div{min-width:0;overflow-wrap:anywhere}
.wall-full-identity .morning-icon{height:clamp(21px,2.1vw,36px);width:clamp(21px,2.1vw,36px);color:var(--tl-accent,#71cfff)}
.wall-full-identity small,.wall-full-clock small{display:block;font-size:.76em;color:var(--wall-muted)}
.wall-full-identity h2{text-transform:none;line-height:1.13}
.wall-full-clock{min-width:max-content;border-left:1px solid var(--wall-border);padding-inline-start:8px;text-align:right}
.wall-full-clock time{font-weight:750;font-size:1.36em;font-variant-numeric:tabular-nums}
.wall-full-header>button:last-child{min-height:44px}
@media(max-width:600px){
  .wall-detail>header.wall-full-header{gap:4px 6px}
  .wall-full-identity{flex:1 1 130px}
  .wall-full-clock small{display:none}
}
.wall-pressure-gauge{display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:6px;margin:0;
  padding:4px 5px;border:1px solid #365c74;border-radius:8px;background:#102638}
.wall-pressure-gauge svg{width:100%;height:auto;max-height:54px}
.wall-pressure-gauge figcaption{min-width:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.wall-pressure-gauge figcaption>*{display:block}
@media(max-width:600px){.wall-pressure-gauge{grid-template-columns:75px minmax(0,1fr)}}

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
.wall-weather-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start}
.wall-weather-top{grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(204px,100%),1fr));gap:10px;align-items:stretch}
.wall-weather-grid>.wall-panel,.wall-weather-top>.wall-panel{min-width:0;background:linear-gradient(145deg,#11304ae8,#091827f2);border:1px solid #347893;box-shadow:inset 0 0 16px #057ca42b}
.wall-weather-top>.wall-weather-now{background:radial-gradient(ellipse at 38% 36%,#214967 0%,#10273d 44%,#081724 100%);display:flex;flex-direction:column}
.wall-weather-now .wall-current{flex:1;align-self:stretch;justify-content:center;min-height:145px;margin:0}
.wall-weather-now .wall-current strong{font-size:clamp(34px,4.7vw,85px);line-height:1;text-shadow:0 0 18px #42c7ff70}
.wall-weather-now .wall-weather-icon{font-size:clamp(33px,4.4vw,82px);flex:none}
.wall-weather-wind .wall-wind-compass{margin:8px auto 10px;width:clamp(108px,10vw,160px);height:clamp(108px,10vw,160px)}
.wall-wind-facts{display:flex;justify-content:center;gap:6px;flex-wrap:wrap;text-align:center;font-size:.81em}
.wall-wind-facts span{padding:3px 6px;border:1px solid #285878;border-radius:6px}
.weather-inline-map{height:clamp(150px,22vh,258px);display:grid;grid-template-rows:minmax(0,1fr) auto;gap:4px;text-align:center}
.weather-inline-map svg{width:100%;height:100%;min-height:0}
.weather-inline-radar[hidden]{display:none}
.wall-weather-grid .wall-current strong{color:#eefaff}
.wall-weather-grid h3{color:#c6e7fa;margin-bottom:8px}
.wall-weather-rain{grid-column:1/-1}
.wall-weather-rain>div{display:grid;gap:6px}
.wall-weather-rain p{margin:0}
.wall-rain-number{color:#b4dafa;font-size:1.75em}
.wall-hour-cards{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px}
.wall-hour{display:grid;gap:3px;text-align:center;border:1px solid #295d78;border-radius:6px;background:#0b283b;padding:5px 2px;font-size:.77em;overflow-wrap:anywhere}
.wall-hour time{color:#dbe7f6;font-variant-numeric:tabular-nums}
.wall-weather-temp-graph,.wall-weather-more-days{margin-top:8px}
.wall-weather-temp-graph summary,.wall-weather-more-days summary{cursor:pointer;color:#c3e9fa;font-size:.82em;min-height:30px}
@media(min-width:1051px){
  .wall-weather-top[data-columns="4"]{grid-template-columns:1.15fr .85fr .8fr 1.2fr}
}
.wall-chart-precipitation .wall-plot i{background:#4da2d3}
.wall-weather-air-body{display:grid;align-content:start;gap:7px}
.wall-weather-air-body .wall-weather-metrics{grid-template-columns:minmax(0,1fr) auto}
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
.wall-weather-detail .wall-day{padding:5px;line-height:1.2;overflow-wrap:anywhere;border:1px solid #295d78;border-radius:6px;background:#0b283b}
@media(max-width:950px){
  .wall-weather-top{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wall-weather-detail .wall-weather-week .wall-days{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media(max-width:650px){
  .wall-weather-grid,.wall-weather-top{grid-template-columns:minmax(0,1fr)}
  .wall-hour-cards{grid-template-columns:repeat(4,minmax(0,1fr))}
  .wall-weather-tabs{order:3;flex:1 1 100%}
  .wall-weather-detail .wall-weather-week .wall-days{grid-template-columns:repeat(3,minmax(0,1fr))}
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
.economy-store{display:grid;align-content:start;min-width:0;gap:12px;grid-template-columns:repeat(2,minmax(0,1fr))}
.economy-store .wall-store-tabs,.economy-store .wall-shop-main{grid-column:1/-1}
.economy-store .wall-store-tabs{grid-row:1;grid-template-columns:repeat(auto-fit,minmax(min(103px,100%),1fr))}
.economy-store select{width:100%;min-width:0;min-height:44px;background:#10273a;color:#f1faff;border:1px solid #347093;border-radius:8px;padding:4px 10px}
.economy-view .economy-jump{grid-column:1/-1;min-height:44px;margin-bottom:6px}
@media(min-width:1000px){.economy-view .economy-jump{display:none}}
.economy-store .wall-store-tabs button[aria-pressed=true]{color:white;border-color:#82f9a6;background:linear-gradient(130deg,#027759,#04362b);box-shadow:inset 0 0 12px #04ff9155}
.economy-prices,.economy-summary{min-width:0;padding:10px;border:1px solid #29787e;border-radius:12px;background:linear-gradient(140deg,#07323b,#061525);color:#e5fff7}
.economy-prices .wall-price-grid{grid-template-columns:minmax(0,1fr)}
.economy-prices .wall-chart-history polyline{stroke:#65e8b3;stroke-width:2.4}
.economy-prices h3,.economy-summary h3{margin:0 0 8px;overflow-wrap:anywhere}
.economy-prices .wall-price-value,.economy-summary dd{color:#91ffb4}
.economy-summary dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,max-content);gap:0 7px;margin:0;font-size:.81em}
.economy-summary dt,.economy-summary dd{margin:0;padding:6px 0;border-top:1px solid #32727888;overflow-wrap:anywhere}
.economy-summary dd{text-align:right;font-weight:650;max-width:145px}
.wall-detail .economy-store .wall-product-image{width:100%;height:clamp(64px,12vh,132px);object-fit:contain;grid-column:1/-1;grid-row:1;align-self:start;background:#0a1a2a;border-radius:6px}
.wall-detail .economy-store .wall-offer-product{grid-row:2;grid-column:1/-1;min-width:0;overflow-wrap:anywhere}
.wall-detail .economy-store .wall-offer-row b{grid-column:1/-1;grid-row:3;justify-self:start;background:#b62028;color:white;border:1px solid #ff9599;border-radius:10px;padding:4px 8px}
.wall-detail .economy-store .wall-offer-row{grid-template-rows:auto 1fr auto;min-width:0;background:linear-gradient(145deg,#103247,#071522);color:#f3fbff}
.wall-detail .economy-store .wall-offer-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
@media(min-width:1000px){
  .economy-view{grid-template-columns:minmax(0,1fr) minmax(180px,23%);align-items:start}
  .economy-view.with-energy{grid-template-columns:minmax(190px,23%) minmax(0,1fr) minmax(155px,19%)}
  .economy-store{grid-column:1;grid-row:1}
  .economy-store.with-prices{grid-column:2}
  .economy-prices{grid-column:1;grid-row:1}
  .economy-summary{grid-column:-2/-1;grid-row:1}
  .wall-detail .economy-store .wall-offer-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
}
@media(min-width:1240px){
  .wall-detail .economy-store .wall-offer-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media(max-width:600px){
  .economy-store{grid-template-columns:minmax(0,1fr)}
  .economy-store .wall-store-tabs{display:flex;overflow-x:auto}
  .economy-store .wall-store-tabs button{flex:none}
  .economy-store .wall-store-tabs[hidden]{display:none}
}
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
.wall-tile-body.morning-offer-shelf .wall-offer-grid{display:grid;grid-template-columns:repeat(4,minmax(74px,1fr));gap:5px;overflow:auto;overscroll-behavior-x:contain}
.wall-tile-body.morning-offer-shelf .wall-offer-row{display:flex;flex-direction:column;align-items:stretch;min-width:0;gap:3px;padding:4px;
  border:1px solid #447393;border-radius:8px;background:linear-gradient(145deg,#183d59,#0b2238);color:#eff9ff}
.morning-offer-shelf .wall-offer-product{display:grid;gap:2px;margin:0;text-align:center;min-width:0}
.morning-offer-shelf .wall-offer-brand{font-size:.77em;justify-content:center;line-height:1.13}
.morning-offer-shelf .wall-offer-brand img{max-width:16px;max-height:13px;object-fit:contain}
.wall-tile-body.morning-offer-shelf .wall-product-image{order:-1;width:100%;height:clamp(39px,5.8vh,67px);object-fit:contain;
  border-radius:5px;background:#f0f3f7}
.wall-tile-body.morning-offer-shelf .wall-offer-product strong{display:block;max-height:3em;font-size:.81em;line-height:1.13;overflow-wrap:anywhere}
.morning-offer-shelf .wall-offer-dates{font-size:.65em;color:#bbd7e8;line-height:1.12}
.morning-offer-shelf .wall-offer-row>b{align-self:center;padding:2px 6px;border-radius:11px;background:#b40e36;color:white;
  font-size:.85em;font-variant-numeric:tabular-nums;white-space:nowrap;margin-top:auto}
.morning-offer-pages:not([hidden]){display:flex;align-items:center;justify-content:center;gap:8px;font-size:.83em}
.morning-offer-pages button{padding:1px 9px;min-height:27px}
.morning-offer-pages button:disabled{opacity:.5}
@media(max-width:600px){
  .wall-tile-body.morning-offer-shelf .wall-offer-grid{grid-template-columns:repeat(4,minmax(124px,1fr));scroll-snap-type:x proximity}
  .wall-tile-body.morning-offer-shelf .wall-offer-row{display:grid;grid-template-columns:34px minmax(0,1fr);grid-template-rows:auto auto;
    gap:0 4px;align-items:center;padding:1px 3px;scroll-snap-align:start}
  .wall-tile-body.morning-offer-shelf .wall-product-image{grid-column:1;grid-row:1/3;min-width:0;height:26px}
  .morning-offer-shelf .wall-offer-product{grid-column:2;grid-row:1;text-align:left}
  .morning-offer-shelf .wall-offer-brand{justify-content:flex-start}
  .morning-offer-shelf .wall-offer-product small{display:none}
  .morning-offer-shelf .wall-offer-row>b{grid-column:2;grid-row:2;margin:0;justify-self:start;padding:1px 4px}
  .morning-offer-pages button{min-height:22px}
}

.wall-tile-body .wall-offer-brand{margin-bottom:1px}
.wall-tile-body .wall-offer-brand img{width:24px;height:11px}
.wall-offer-dates{color:#b1ccdf}
.news-layout>details{order:5}
.news-center{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;align-items:start}
.news-source-list{display:none}
.news-agenda{min-width:0;overflow-wrap:anywhere}
.news-agenda h3{margin:0 0 8px}
.news-agenda-status{margin:4px 0 8px;font-size:.74em}
.news-agenda-group{margin:8px 0 0;border:1px solid #69549188;border-radius:8px;overflow:hidden}
.news-agenda-group h4{margin:0;padding:6px 8px;background:#233256;color:#f1e7ff;font-size:.84em}
.news-agenda-group p{margin:0;padding:7px 8px;font-size:.79em;border-top:1px solid #446080}
.news-event{display:grid;grid-template-columns:minmax(42px,max-content) minmax(0,1fr);align-items:baseline;gap:6px}
.news-event time{padding:2px 4px;border:1px solid #8065b2;border-radius:5px;color:#f5ebff;font-size:.91em;max-width:105px;overflow-wrap:anywhere}
.news-event span{min-width:0;overflow-wrap:anywhere}
.news-event-single{grid-template-columns:minmax(0,1fr)}
.news-week-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;padding:4px}
.news-week-day{min-width:0;display:grid;justify-items:center;gap:3px;padding:4px 1px;border-radius:4px;background:#1a2c48;font-size:clamp(8px,.72vw,12px);overflow-wrap:anywhere}
.news-week-day span{color:#ca9eff;letter-spacing:-.08em}
.news-center .wall-panel{border-color:#695491}
@media(min-width:1050px){
  .news-center{grid-template-columns:minmax(135px,14%) minmax(0,1fr)}
  .news-center.with-calendar{grid-template-columns:minmax(135px,14%) minmax(0,1fr) minmax(215px,27%)}
  .news-source-list{display:grid;gap:6px;max-height:62vh;overflow:auto}
  .news-source-list button{display:flex;align-items:center;text-align:left;justify-content:space-between;gap:5px;min-width:0;overflow-wrap:anywhere}
  .news-source-list button[aria-pressed=true]{background:linear-gradient(120deg,#49278a,#172749);border-color:#bd98ff;color:#fff}
  .wall-news-controls select{display:none}
}
.wall-news-controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.wall-news-controls select{max-width:180px;background:var(--wall-surface);color:inherit;min-height:36px;border:1px solid var(--wall-border);border-radius:8px}
.wall-news-reader-actions{display:flex;align-items:center;gap:4px}
.news-center .wall-headlines{min-width:0;align-items:start;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.wall-news-featured{grid-column:1/-1;min-width:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.wall-news-featured[data-count="1"]{grid-template-columns:minmax(0,1fr)}
.wall-news-featured[data-count="2"]{grid-template-columns:repeat(2,minmax(0,1fr))}
.wall-news-featured article{margin:0;min-width:0;display:grid;align-content:start;gap:4px;padding:8px;background:linear-gradient(145deg,#18294a,#0c192c)}
.wall-news-featured img,.wall-news-peek img.wall-news-reader-photo{display:block;width:100%;height:clamp(90px,18.5vh,204px);min-width:0;object-fit:contain;object-position:center;background:#09172a;border-radius:7px}
.wall-news-featured[data-count="1"] img{height:clamp(112px,26vh,230px)}
.wall-news-featured article>.wall-button{justify-self:end}
.wall-news-recent{min-width:0}
.wall-news-recent h3{margin:0 0 7px}
.wall-news-more{display:grid;gap:6px;max-height:42vh;overflow:auto}
.wall-news-more article{margin:0;grid-auto-rows:auto;display:grid;grid-template-columns:56px minmax(0,1fr);gap:5px;padding:6px;align-items:start}
.wall-news-more article img{width:56px;height:53px;object-fit:contain;background:var(--wall-surface,#0a2133);border-radius:4px}
.wall-news-more article>div{grid-column:2;min-width:0}
.wall-news-more article>button{grid-column:2;justify-self:end;padding-inline:6px;min-height:32px}
.wall-headlines article p{margin:5px 0;color:var(--wall-muted);overflow-wrap:anywhere;font-size:.79em}
.wall-headlines .wall-news-select{padding:2px 3px;min-height:36px;width:100%;background:none;border:0;text-align:left;font:inherit;font-weight:650;overflow-wrap:anywhere}
.wall-headlines .wall-news-select[aria-pressed="true"]{color:#e6d1ff;box-shadow:inset 3px 0 #b88dff;padding-inline-start:8px}
.wall-news-peek{display:grid;gap:6px;min-width:0}
.wall-news-peek h3{overflow-wrap:anywhere;margin:0}
.wall-news-peek img.wall-news-reader-photo{height:clamp(72px,12vh,132px)}
.wall-news-peek-meta{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.wall-news-preview-text{margin:0;max-height:32vh;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
@media(max-width:700px){
  .news-center .wall-headlines{grid-template-columns:minmax(0,1fr)}
  .wall-news-featured[data-count]:not([data-count="1"]){grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:83%;overflow:auto;scroll-snap-type:x proximity;padding-bottom:4px}
  .wall-news-featured article{scroll-snap-align:start}
  .wall-news-peek{grid-row:2;scroll-margin-top:12px}
}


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
