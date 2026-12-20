import {designPresetValues} from "./themes.js?v=0.1.78";
// Named, data-only starting layouts. The caller owns preview, undo and save.
export const boardTemplates=Object.freeze([
  Object.freeze({id:"camera-agenda",title:"Kamera og kalender",description:"Kameraer i den ene side, aftaler og vejr i den anden."}),
  Object.freeze({id:"morning-dk",title:"Dansk morgenoverblik",description:"Stort hovedkamera med billede-i-billede, vejr og separat radar samt nyheder i egen række."}),
  Object.freeze({id:"morning-mist",title:"Dansk morgendis",description:"To lige store kameraer, statuslinje med ur og vejr ved siden af. Nyheder i egen række."}),
  Object.freeze({id:"today",title:"Dagens overblik",description:"Ur, aftaler og vejr, uden at vise kameraer."}),
  Object.freeze({id:"agenda-focus",title:"Kalender i fokus",description:"Stor kalender med plads til ur og vejret."}),
  Object.freeze({id:"weather-focus",title:"Vejr i fokus",description:"Stor vejrudsigt med ur og mindre kalender."}),
  Object.freeze({id:"photo-frame",title:"Digital billedramme",description:"Brug lokale billeder uden Google. Vælg billedkortet og indsæt én /local/-sti pr. linje i Indhold."}),
]);

const validId=(value,pattern)=>typeof value==="string"&&pattern.test(value)?value:"";
const box=(x,y,w,h)=>({x,y,w,h});
const row=(kind,title,position,extra)=>({kind,title,...position,z:2,...extra});
const cameraSlots=["c0","c1"];
const clock=pos=>row("clock","Dato og ur",pos,{clockDate:true,clockSeconds:false});
const calendar=pos=>row("calendar","Kalender",pos,{fullscreen:true});
const radar=pos=>row("wall-radar","Nedbørsradar",pos,{fullscreen:true});
const weather=(pos,entity)=>row("wall-weather","Vejrudsigt",pos,{entity,fullscreen:true});

function newsRow(previous){
  const source=previous&&typeof previous==="object"?previous:{};
  const feeds=Array.isArray(source.newsFeeds)?source.newsFeeds
    .filter(feed=>typeof feed==="string"&&feed.length<=64).slice(0,20):[];
  return row("news","Nyheder",box(0,93,100,7),{
    z:24,locked:true,newsClock:false,newsCalendar:false,
    newsFeeds:feeds,newsDirection:["left","right","none"].includes(source.newsDirection)?source.newsDirection:"left",
    newsSpeed:Number.isFinite(source.newsSpeed)?Math.max(5,Math.min(300,source.newsSpeed)):60,
  });
}

function hasCamera(base,id){
  const slot=id==="c0"?0:1;
  const settings=base.elementSettings?.[id];
  const camera=validId(base["camera"+slot],/^camera\.[a-z0-9_]{1,120}$/);
  const stream=base["stream"+slot];
  const configured=!!camera||(typeof stream==="string"&&stream.trim().length>0)||
    (typeof base.go2rtc==="string"&&base.go2rtc.trim()&&
     typeof base["streamName"+slot]==="string"&&base["streamName"+slot].trim());
  return configured&&base.visibility?.[id]!==false&&!settings?.hidden&&!settings?.removed;
}

export function buildBoardTemplate(id,base={},options={}){
  if(!boardTemplates.some(template=>template.id===id))return null;
  base=base??{};options=options??{};
  const portrait=options.orientation==="portrait";
  const wx=validId(options.weatherEntity,/^weather\.[a-z0-9_]{1,120}$/);
  const currentNews=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="news"&&w.morningNews!==true):null;
  if(id==="morning-dk"||id==="morning-mist")
    return morningBoard(base,portrait,wx,currentNews,options.includeNews!==false,id==="morning-mist");
  const includeNews=options.includeNews===true||id!=="photo-frame"&&
    (options.includeNews!==false&&(!!currentNews||base.dockNews==="yes"));
  const bottom=includeNews?91:98;
  const active=id==="camera-agenda"?cameraSlots.filter(slot=>hasCamera(base,slot)):[];
  // Both camera rectangles must exist in the layout schema, even when hidden.
  let layout={c0:box(2,12,46,22),c1:box(52,12,46,22)},widgets=[];
  if(id==="photo-frame"){
    const previous=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="image"&&w.frameImages):null;
    widgets=[row("image","",box(0,0,100,includeNews?bottom:100),{
      fullscreen:true,frameImages:previous?.frameImages||"",frameSeconds:previous?.frameSeconds||30,
      imageFit:previous?.imageFit||"contain",
    })];
  }else if(active.length&&portrait){
    const each=active.length===2?24:42;
    active.forEach((slot,index)=>{layout[slot]=box(2,12+index*(each+2),96,each)});
    const start=12+active.length*(each+2);
    widgets=[clock(box(2,1,96,9)),calendar(box(2,start,62,bottom-start)),
      weather(box(66,start,32,bottom-start),wx)];
  }else if(active.length){
    const height=active.length===2?38:bottom-12;
    active.forEach((slot,index)=>{layout[slot]=box(2,11+index*(height+2),49,height)});
    widgets=[clock(box(2,1,96,8)),calendar(box(53,11,45,46)),weather(box(53,59,45,bottom-59),wx)];
  }else{
    const focus=id==="weather-focus"?weather:calendar;
    const secondary=id==="weather-focus"?calendar:weather;
    if(portrait){
      const split=id==="today"||id==="camera-agenda"?52:66;
      widgets=[clock(box(2,1,96,12)),focus(box(2,15,96,split-15),wx),
        secondary(box(2,split+2,96,bottom-split-2),wx)];
    }else{
      const split=id==="today"||id==="camera-agenda"?60:76;
      widgets=[clock(box(2,1,96,12)),focus(box(2,15,split-2,bottom-15),wx),
        secondary(box(split+2,15,96-split,bottom-15),wx)];
    }
  }
  if(includeNews)widgets.push(newsRow(currentNews));
  return {layout,widgets,dockNews:"no",visibility:{c0:active.includes("c0"),c1:active.includes("c1")}};
}

// References 1 and 11. Never revive hidden or removed camera sources.
function morningBoard(base,portrait,wx,news,includeNews,mist){
  const active=cameraSlots.filter(id=>hasCamera(base,id));
  const layout={c0:box(1,11,22,34),c1:box(24,11,22,34)};
  const previous=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="wall-status"):null;
  const previousQuick=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="wall-morning-controls"):null;
  const previousNews=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="news"&&w.morningNews===true):null;
  const wallDevices=Array.isArray(previous?.wallDevices)?previous.wallDevices.filter(id=>
    validId(id,/^(?:switch|light|input_boolean|media_player)\.[a-z0-9_]{1,120}$/)).slice(0,8):[];
  const widgets=[row("wall-status","",box(0,0,100,9),{entity:wx,z:20,wallNavigation:!mist,wallDevices})];
  const bottom=includeNews?92:99;
  const prices=pos=>row("wall-prices","Energi og brændstof",pos,{fullscreen:true});
  const offers=pos=>row("wall-offers","Ugens tilbud",pos,{fullscreen:true});
  if(portrait){
    if(active.length===2&&!mist){
      layout[active[0]]=box(1,11,98,27);
      layout[active[1]]=box(65,24,32,12);
    }else{
      active.forEach((id,i)=>{layout[id]=box(1+i*50,11,active.length===1?98:48,26)});
    }
    const y=active.length?39:11;
    widgets.push(weather(box(1,y,mist?98:48,55-y),wx),calendar(box(1,56,48,17)),
      prices(box(51,56,48,17)),offers(box(1,74,58,bottom-74)),clock(box(61,74,38,bottom-74)));
    if(!mist)widgets.push(radar(box(51,y,48,55-y)));
  }else if(mist){
    active.forEach((id,i)=>{layout[id]=box(1+i*31,11,active.length===1?61:30,34)});
    const x=active.length?63:1;
    widgets.push(weather(box(x,11,99-x,34),wx),calendar(box(1,46,46,23)),
      prices(box(48,46,51,23)),offers(box(1,70,64,bottom-70)),clock(box(66,70,33,bottom-70)));
  }else{
    if(active.length)layout[active[0]]=box(1,11,36,35);
    if(active.length===2)layout[active[1]]=box(23,29,13,15);
    const x=active.length?38:1;
    widgets.push(weather(box(x,11,68-x,35),wx),radar(box(69,11,30,35)),calendar(box(1,47,45,22)),
      prices(box(47,47,52,22)),offers(box(1,70,64,bottom-70)),clock(box(66,70,33,bottom-70)));
  }
  if(!mist){
    const quickDevices=Array.isArray(previousQuick?.wallDevices)?previousQuick.wallDevices.filter(id=>
      validId(id,/^(?:light|switch|fan|input_boolean|button|input_button|sensor|climate|media_player|cover|alarm_control_panel)\.[a-z0-9_]{1,120}$/)).slice(0,8):wallDevices;
    const labels=box=>row("wall-morning-controls","",box,{wallDevices:quickDevices});
    const headlines=box=>({...newsRow(previousNews||news),...box,title:"",z:2,locked:false,morningNews:true});
    const clockCard=widgets.find(w=>w.kind==="clock"),offerCard=widgets.find(w=>w.kind==="wall-offers");
    clockCard.title="";
    const calendarCard=widgets.find(w=>w.kind==="calendar"),priceCard=widgets.find(w=>w.kind==="wall-prices");
    if(portrait){
      Object.assign(calendarCard,box(1,56,48,14));
      Object.assign(priceCard,box(51,56,48,14));
      Object.assign(offerCard,box(51,71,48,12));
      Object.assign(clockCard,box(51,84,48,bottom-84));
      if(includeNews)widgets.push(headlines(box(1,71,48,12)));
      widgets.push(labels(box(1,includeNews?84:71,48,bottom-(includeNews?84:71))));
    }else{
      Object.assign(calendarCard,box(1,47,27,22));
      Object.assign(priceCard,box(69,47,30,22));
      Object.assign(offerCard,box(34,70,31,bottom-70));
      if(includeNews)widgets.push(headlines(box(29,47,39,22)));
      else Object.assign(calendarCard,box(1,47,67,22));
      widgets.push(labels(box(1,70,32,bottom-70)));
    }
  }
  if(includeNews)widgets.push(newsRow(news));
  return {layout,widgets,dockNews:"no",theme:designPresetValues("neonBlue"),
    visibility:{c0:active.includes("c0"),c1:active.includes("c1")}};
}
