import { themedWeatherIcon, applyWeatherVisual } from "./weather-visual.js?v=0.1.81";
export const componentNames={c0:"Forhave",c1:"Baghave"};
const weekdays=["Søn","Man","Tir","Ons","Tor","Fre","Lør"];
const timePattern=/^([01]\d|2[0-3]):[0-5]\d$/;
const minuteOf=value=>Number(value.slice(0,2))*60+Number(value.slice(3));
const formatters=new Map();

export function localSlot(zone,date=new Date()){
  if(!formatters.has(zone)){
    try{formatters.set(zone,new Intl.DateTimeFormat("en-GB",{timeZone:zone,weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}))}
    catch{return localSlot("UTC",date)}
  }
  const values=Object.fromEntries(formatters.get(zone).formatToParts(date).map(part=>[part.type,part.value]));
  const day=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(values.weekday);
  return {day,minute:Number(values.hour)*60+Number(values.minute)};
}

export function elementVisible(element,slot){
  if(element?.hidden)return false;
  if(!element?.schedule?.length)return true;
  return element.schedule.some(({days,from,to})=>{
    if(!Array.isArray(days)||!timePattern.test(from)||!timePattern.test(to)||from===to)return false;
    const start=minuteOf(from),end=minuteOf(to);
    if(start<end)return days.includes(slot.day)&&slot.minute>=start&&slot.minute<end;
    return days.includes(slot.day)&&slot.minute>=start||days.includes((slot.day+6)%7)&&slot.minute<end;
  });
}

const fonts={system:"system-ui",sans:"Arial, sans-serif",serif:"Georgia, serif",mono:"monospace"};
const colorPattern=/^(?:#[0-9a-f]{3,8}|rgba?\([\d.,% ]+\))$/i;
const validColor=v=>typeof v==="string"&&colorPattern.test(v)&&CSS.supports("color",v);
const pixels=v=>typeof v==="number"?v+"px":"";
export function applyElementDesign(el,settings={},content=null){
  const d=settings.design||{};
  const background=validColor(d.background)?d.background:"";
  const end=validColor(d.gradient)?d.gradient:"";
  if(background){
    el.style.setProperty("--element-bg",end?"linear-gradient(135deg,"+background+","+end+")":background);
    el.style.setProperty("--element-bg-opacity",d.backgroundOpacity===undefined?"1":String(d.backgroundOpacity/100));
  }else{
    el.style.removeProperty("--element-bg");el.style.removeProperty("--element-bg-opacity");
  }
  el.classList.toggle("element-designed",!!background);
  el.style.color=validColor(d.textColor)?d.textColor:"";
  el.style.setProperty("--element-content-opacity",d.contentOpacity===undefined?"":String(d.contentOpacity/100));
  el.style.setProperty("--element-content-padding",pixels(d.padding));
  el.style.fontFamily=fonts[d.font]||"";
  el.style.fontSize=pixels(d.fontSize);
  el.style.setProperty("--element-content-scale",Number.isFinite(d.contentScale)?String(d.contentScale/100):"");
  el.style.fontWeight=d.fontWeight?String(d.fontWeight):"";
  el.style.borderColor=validColor(d.borderColor)?d.borderColor:"";
  el.style.borderWidth=pixels(d.borderWidth);
  el.style.borderStyle=d.borderWidth?"solid":"";
  el.style.borderRadius=pixels(d.radius);
  el.style.boxShadow=d.shadow?"0 6px 22px #0008":"";
  el.style.textAlign=d.align||"";
  el.style.setProperty("--element-icon-size",pixels(d.iconSize));
  el.style.setProperty("--element-icon-color",validColor(d.iconColor)?d.iconColor:"");
  el.style.setProperty("--element-margin",pixels(d.margin));
  el.style.setProperty("--element-gap",pixels(d.gap));
  if(content){
    content.style.opacity=d.contentOpacity===undefined?"":String(d.contentOpacity/100);
    content.style.padding=pixels(d.padding);
    content.style.alignContent=d.vertical||"";
  }
}
const designFields=[
 ["background","Baggrund · HEX eller RGBA","color"],["gradient","Gradientens slutfarve","color"],
 ["backgroundOpacity","Baggrundens synlighed (%)",0,100],["contentOpacity","Indholdets synlighed (%)",0,100],
 ["textColor","Tekstfarve","color"],["font","Skrifttype",["system","sans","serif","mono"]],
 ["fontSize","Skriftstørrelse (px)",10,120],["fontWeight","Skrifttykkelse",100,900],
 ["iconSize","Ikonstørrelse (px)",10,120],["iconColor","Ikonfarve","color"],
 ["borderColor","Kantfarve","color"],["borderWidth","Kant (px)",0,20],["radius","Hjørneradius (px)",0,100],
 ["padding","Indvendig margen (px)",0,60],["margin","Udvendig margen (px)",0,60],["gap","Afstand (px)",0,60],
 ["align","Vandret justering",["left","center","right"]],["vertical","Lodret justering",["start","center","end"]],
 ["shadow","Skygge","check"],["dividers","Skillelinjer","check"]
];

export function details(label){
  const el=document.createElement("details"),summary=document.createElement("summary");
  summary.textContent=label;
  el.append(summary);
  return el;
}

export function designEditor(widget,onChange,hass){
  const section=details("Design");
  const groups=new Map();
  const group=name=>{if(!groups.has(name)){const panel=details(name);panel.open=false;panel.style.cssText="min-width:0;max-width:100%;box-sizing:border-box";groups.set(name,panel);section.append(panel)}return groups.get(name)};
  const category=key=>key.startsWith("weatherSensor_")||key==="weatherDmi"?"Datakilder og sensorer":key.startsWith("radar")?"Radar og lyn":key.startsWith("weatherHide")||key.startsWith("weatherDetail")?"Detaljevisning":key.startsWith("weather")?"Vejrtema og animation":/^(headline|description|source|timestamp|clockBackground)/.test(key)?"Nyhedsvisning":"Generelt design";
  const update=(key,value)=>{
    const design={...widget.design};
    if(value==="")delete design[key];else design[key]=value;
    onChange("design",design);
  };
  if(widget.kind==="wall-weather"){
    const themes=document.createElement("fieldset");
    const legend=document.createElement("legend");legend.textContent="Vejrtema";themes.append(legend);
    for(const [key,name,sample] of [["classic","Klassisk","☀ ☁ 🌧 ❄ ⚡ ☾"],["line","Kontur","☼ ☁ ♧ ❄ ϟ ☾"],["color","Farver","☀️ ☁️ 🌧️ ❄️ ⛈️ 🌙"],["neon","Neon",""],["soft3d","Soft 3D",""],["mono","Monochrome",""],["glass","Glass",""]]){
      const button=document.createElement("button");button.type="button";
      const preview=document.createElement("span");preview.style.cssText="display:flex;flex-wrap:wrap;gap:4px;font-size:24px;padding:8px;color:"+(key==="neon"?"#8fdbff":"inherit");
      for(const condition of ["sunny","cloudy","rainy","snowy","lightning","clear-night"])preview.append(themedWeatherIcon(condition,{design:{...widget.design,weatherIconPack:key}}));
      if(key==="neon")preview.style.textShadow="0 0 7px #49b6fd";
      button.append(preview,document.createTextNode(name));button.setAttribute("aria-pressed",String((widget.design?.weatherIconPack||"classic")===key));
      button.onclick=()=>{update("weatherIconPack",key);for(const b of themes.querySelectorAll("button"))b.setAttribute("aria-pressed",String(b===button))};themes.append(button);
    }
    group("Vejrtema og animation").append(themes);
    const previewBox=document.createElement("div"),select=document.createElement("select"),demo=document.createElement("div");
    previewBox.style.cssText="display:grid;gap:8px";demo.style.cssText="min-height:110px;border-radius:12px;padding:12px;display:grid;place-content:center;text-align:center;font-size:28px";
    select.setAttribute("aria-label","Simuler vejrbaggrund");
    for(const [key,name] of [["sunny","Sol"],["cloudy","Skyer"],["rainy","Regn"],["snowy","Sne"],["lightning-rainy","Torden"],["fog","Tåge"],["clear-night","Nat"],["windy","Blæst"]])select.add(new Option(name,key));
    const refresh=()=>{const design={...widget.design,weatherBackground:widget.design?.weatherBackground||"animated"};applyWeatherVisual(demo,{design},select.value);demo.replaceChildren(themedWeatherIcon(select.value,{design}),document.createTextNode("18°"))};
    select.onchange=refresh;previewBox.append(select,demo);group("Vejrtema og animation").append(previewBox);refresh();
    section.addEventListener("change",refresh);
  }
  const fields=widget.kind==="wall-weather"?[
    ...designFields,["weatherSensor_temperature","Lokal sensor · temperatur","sensor"],["weatherSensor_humidity","Lokal sensor · luftfugtighed","sensor"],["weatherSensor_wind_speed","Lokal sensor · vindhastighed","sensor"],["weatherSensor_wind_bearing","Lokal sensor · vindretning","sensor"],["weatherSensor_wind_gust_speed","Lokal sensor · vindstød","sensor"],["weatherSensor_pressure","Lokal sensor · lufttryk","sensor"],["weatherSensor_uv_index","Lokal sensor · UV-indeks","sensor"],["weatherSensor_dew_point","Lokal sensor · dugpunkt","sensor"],["weatherSensor_precipitation_rate","Lokal sensor · nedbørsintensitet","sensor"],["weatherDmi","Suppler med DMI-observationer (forespørger efter et afrundet område)","check"],["weatherIconAnimated","Animer vejrikoner","check"],
    ["weatherBackground","Vejrbaggrund",["none","dynamic","animated"]],
    ["weatherIconColor","Vejrikon · farve","color"],
    ["weatherIconScale","Vejrikon · størrelse (%)",50,180],
    ["weatherIconSpeed","Vejrikon · animationshastighed (%)",0,100],
    ["weatherIntensity","Vejreffektens intensitet (%)",0,100],
    ["weatherSpeed","Animationshastighed (%)",0,100],
    ["weatherDetailPack","Fuldskærm · ikonstil",["classic","line","color","neon","soft3d","mono","glass"]],
    ["weatherDetailBackground","Fuldskærm · baggrund",["none","dynamic","animated"]],
    ["weatherPerformance","Ydelse",["auto","eco","static"]],
    ["weatherHideWind","Skjul nu & vind","check"],["weatherHideAir","Skjul atmosfære & sol","check"],
    ["weatherHideHours","Skjul timeprognose","check"],["weatherHideRain","Skjul nedbør","check"],
    ["weatherHideDaily","Skjul døgnprognose","check"],["weatherHideMoon","Skjul månefase","check"],
    ["radarHide","Skjul radar","check"],["radarHideHome","Skjul boligmarkering","check"],["radarHideGrid","Skjul koordinatnet","check"],["radarHideCities","Skjul bynavne","check"],["radarLightning","Vis DMI-lyn","check"],
    ["radarAutoPlay","Radar · automatisk afspilning","check"],["radarAutoRefresh","Radar · automatisk opdatering","check"],
    ["radarOpacity","Radar · gennemsigtighed (%)",10,100],["radarSpeed","Radar · billedinterval (ms)",200,2000],["radarRefresh","Radar · opdateringsinterval (min.)",5,30]
  ]:widget.kind==="news"?[
    ...designFields.filter(([key])=>key!=="radius"),
    ["clockBackground","Ur og dato · baggrund","color"],
    ...[["headline","Overskrift"],["description","Beskrivelse"],["source","Kilde"],["timestamp","Tidspunkt"]]
      .flatMap(([key,label])=>[[key+"Color",label+" · farve","color"],[key+"Size",label+" · størrelse (px)",10,120]])
  ]:designFields;
  for(const [key,name,type,max] of fields){
    const label=document.createElement("label");
    label.textContent=name;
    const input=document.createElement(Array.isArray(type)||type==="sensor"?"select":"input");
    if(Array.isArray(type)){
      input.add(new Option("Følg tema",""));
      for(const value of type)input.add(new Option(value,value));
      input.value=widget.design?.[key]||"";
    }else if(type==="check"){
      input.type="checkbox";input.checked=key==="weatherDmi"?
        widget.design?.[key]===true||(widget.design?.[key]!==false&&!widget.entity):!!widget.design?.[key];
    }else if(type==="sensor"){
      input.add(new Option("Automatisk · vejrintegration",""));
      const selected=widget.design?.[key]||"";
      const sensors=Object.entries(hass?.states||{}).filter(([id])=>id.startsWith("sensor.")).sort((a,b)=>String(a[1].attributes?.friendly_name||a[0]).localeCompare(String(b[1].attributes?.friendly_name||b[0]),"da"));
      for(const [id,state] of sensors)input.add(new Option((state.attributes?.friendly_name||id)+" · "+id,id));
      if(selected&&!sensors.some(([id])=>id===selected))input.add(new Option(selected+" (utilgængelig)",selected));
      input.value=selected;
    }else if(type==="color"){
      input.placeholder="#223344 eller rgba(34,51,68,0.8)";
      input.value=widget.design?.[key]||"";
      const picker=document.createElement("input");
      picker.type="color";picker.setAttribute("aria-label",name+" · farvevælger");
      if(/^#[a-f0-9]{6}$/i.test(input.value))picker.value=input.value;
      picker.oninput=()=>{input.value=picker.value;input.setCustomValidity("");update(key,picker.value)};
      label.append(picker);
    }else{
      input.type="number";input.min=type;input.max=max;
      input.value=widget.design?.[key]??"";
    }
    input.onchange=()=>{
      if(type==="color"){
        input.setCustomValidity(input.value&&!validColor(input.value)?"Brug HEX, RGB eller RGBA.":"");
        if(!input.reportValidity())return;
      }
      if(!input.reportValidity())return;
      update(key,type==="check"?input.checked:input.type==="number"&&input.value!==""?Number(input.value):input.value);
    };
    input.style.maxWidth="100%";input.style.minWidth="0";
    label.style.minWidth="0";label.style.overflowWrap="anywhere";
    label.append(input);group(category(key)).append(label);
  }
  return section;
}

export function scheduleEditor(widget,onChange,redraw){
  const section=details("Tidsstyring");
  const hint=document.createElement("small");
  hint.textContent="Uden intervaller er elementet altid synligt. Intervaller følger Home Assistants tidszone.";
  section.append(hint);
  const schedule=widget.schedule||[];
  schedule.forEach((rule,index)=>{
    const row=document.createElement("fieldset");
    const change=patch=>onChange("schedule",(widget.schedule||schedule).map((value,i)=>i===index?{...value,...patch}:value));
    for(const [key,title] of [["from","Fra"],["to","Til"]]){
      const label=document.createElement("label"),input=document.createElement("input");
      input.type="time";input.value=rule[key];label.textContent=title;
      input.onchange=()=>{
        if(!timePattern.test(input.value)||input.value===rule[key==="from"?"to":"from"]){
          input.value=rule[key];return;
        }
        change({[key]:input.value});
        rule=widget.schedule[index];
      };
      label.append(input);row.append(label);
    }
    for(const [day,name] of weekdays.entries()){
      const label=document.createElement("label"),input=document.createElement("input");
      input.type="checkbox";input.checked=rule.days.includes(day);
      input.onchange=()=>{
        const days=input.checked?[...rule.days,day]:rule.days.filter(x=>x!==day);
        if(!days.length){input.checked=true;return}
        change({days});rule=widget.schedule[index];
      };
      label.append(input,document.createTextNode(name));row.append(label);
    }
    const del=document.createElement("button");del.textContent="Fjern interval";
    del.onclick=()=>{onChange("schedule",(widget.schedule||schedule).filter((_,i)=>i!==index));redraw()};
    row.append(del);section.append(row);
  });
  const add=document.createElement("button");add.textContent="Tilføj tidsinterval";
  add.disabled=schedule.length>=8;
  add.onclick=()=>{onChange("schedule",[...(widget.schedule||schedule),{from:"08:00",to:"22:00",days:[0,1,2,3,4,5,6]}]);redraw()};
  section.append(add);
  return section;
}
