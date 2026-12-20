import {el} from "./wall-utils.js?v=0.1.78";
const WEATHER = {
  sunny: ["☀", "Sol"], clear: ["☀", "Klart"], "clear-night": ["☾", "Klart"],
  partlycloudy: ["🌤", "Delvist skyet"], cloudy: ["☁", "Overskyet"],
  rainy: ["🌧", "Regn"], pouring: ["🌧", "Kraftig regn"], snowy: ["❄", "Sne"],
  "snowy-rainy": ["❄", "Slud"], fog: ["≋", "Tåge"], lightning: ["⚡", "Torden"],
  "lightning-rainy": ["⚡", "Torden og regn"], hail: ["❄", "Hagl"],
  windy: ["≋", "Blæst"], "windy-variant": ["≋", "Blæst"]
};
export const weather = key => key==="partlycloudy-night"?["☁️🌙","Delvist skyet"]:Object.prototype.hasOwnProperty.call(WEATHER,key)?WEATHER[key]: ["", key === "exceptional" ? "Usædvanligt vejr" : "Vejr ikke tilgængeligt"];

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
  else if(Object.prototype.hasOwnProperty.call(WEATHER,key)||key==="partlycloudy-night"){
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
