// Named, data-only starting layouts. The caller owns preview, undo and save.
export const boardTemplates=Object.freeze([
  Object.freeze({id:"camera-agenda",title:"Kamera og kalender",description:"Kameraer i den ene side, aftaler og vejr i den anden."}),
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
  const currentNews=Array.isArray(base.widgets)?base.widgets.find(w=>w?.kind==="news"):null;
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
