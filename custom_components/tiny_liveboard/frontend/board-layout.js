const hasOwn=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
export function resolveProfile(base,name){const profile=name&&hasOwn(base.profiles||{},name)?base.profiles[name]:null;return profile&&typeof profile==="object"&&!Array.isArray(profile)?{...base,...profile,profiles:base.profiles,_revision:base._revision}:base}
export function scheduledProfile(base,screen,now=new Date(),zone="UTC"){
 const fallback=hasOwn(base.screens||{},screen)?base.screens[screen]:"";
 let parts;try{parts=new Intl.DateTimeFormat("en-GB",{timeZone:zone,weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now)}catch{return fallback}
 const get=k=>parts.find(p=>p.type===k)?.value;
 const day=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(get("weekday")),minute=Number(get("hour"))*60+Number(get("minute"));
 const parse=v=>typeof v==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):NaN;
 for(const rule of Array.isArray(base.schedules)?base.schedules:[]){
 if(!rule||rule.screen!==screen||!hasOwn(base.profiles||{},rule.profile)||!Array.isArray(rule.days))continue;
 const a=parse(rule.start),b=parse(rule.end);if(!Number.isFinite(a)||!Number.isFinite(b)||a===b)continue;
 if(a<b?rule.days.includes(day)&&minute>=a&&minute<b:(rule.days.includes(day)&&minute>=a)||(rule.days.includes((day+6)%7)&&minute<b))return rule.profile;
 }return fallback;
}
// IDs select an already-authorized legacy profile; never grant access on their own.
export function liveboardProfile(base,id){
  if(typeof id!=="string"||! /^[0-9a-f]{32}$/.test(id))return "";
  return Object.entries(base._liveboard_ids||{}).find(([name,key])=>
    id===key&&hasOwn(base.profiles||{},name))?.[0]||"";
}
export function liveboardId(base,name){
  const ids=base._liveboard_ids||{};
  return hasOwn(base.profiles||{},name)&&hasOwn(ids,name)&&/^[0-9a-f]{32}$/.test(ids[name])?ids[name]:"";
}
export function liveboardTitle(base,name){
  const id=liveboardId(base,name),titles=base._liveboard_titles||{};
  return id&&hasOwn(titles,id)&&typeof titles[id]==="string"&&titles[id]?titles[id]:name;
}
export function assignedLiveboardProfile(base,device){
  const assignments=base._liveboard_assignments||{};
  return device&&hasOwn(assignments,device)?liveboardProfile(base,assignments[device]):"";
}
export function defaultBoardBoxes(width,height,cameras){
  if(width<=0||height<=0)return {};
  const boxes={c0:{x:1,y:1,w:47,h:44},c1:{x:1,y:46,w:47,h:44}};
  return Object.fromEntries(cameras.map(id=>[id,boxes[id]]));
}

export function fitCameraStack(boxes, visible, tickers){
  const first=boxes.c0,second=boxes.c1;
  if(!first||!second||Math.abs(first.x-second.x)>2||Math.abs(first.w-second.w)>2||
    first.y>=second.y||first.y+first.h*.5>=second.y)return boxes;
  if(!visible.length)return boxes;
  const bottom=Math.min(100,...tickers.filter(bar=>(bar.y>=50||bar.y+bar.h>=98)&&
    visible.some(id=>bar.x<boxes[id].x+boxes[id].w&&bar.x+bar.w>boxes[id].x)).map(bar=>bar.y));
  const top=first.y,gap=Math.max(0,Math.min(1,second.y-first.y-first.h));
  const available=Math.max(0,bottom-top-gap);
  const height=Math.max(0,(available-gap*(visible.length-1))/visible.length);
  return {...boxes,...Object.fromEntries(visible.map((id,index)=>[id,{
    ...boxes[id],y:top+index*(height+gap),h:height
  }]))};
}

export function cameraInsetBox(width,height,area,ratio=16/9){
  const areaHeight=height*(area.bottom-area.top)/100;
  if(width<=0||areaHeight<=0)return null;
  const aspect=Number.isFinite(ratio)&&ratio>0?ratio:16/9;
  const margin=Math.min(16,width*.025,areaHeight*.06);
  const insetWidth=Math.min(390,width*.26,areaHeight*.38*aspect);
  return {
    x:100-100*(insetWidth+margin)/width,
    y:area.bottom-100*(insetWidth/aspect+margin)/height,
    w:100*insetWidth/width,
    h:100*insetWidth/aspect/height,
  };
}

export function scaleWidget(box,requested,bottomAnchored=false){
  const before=box.design?.contentScale??100;
  const maxHeight=bottomAnchored?100:100-box.y;
  const minFactor=Math.max(3/box.w,3/box.h);
  const maxFactor=Math.min((100-box.x)/box.w,maxHeight/box.h);
  const factor=Math.max(minFactor,Math.min(maxFactor,requested/before));
  const h=box.h*factor;
  return {w:box.w*factor,h,y:bottomAnchored?100-h:box.y,scale:Math.max(25,Math.min(300,before*factor))};
}

export function withLayoutDefaults(config){
  const options=config.elementSettings||{};
  const elementSettings=Object.fromEntries(["c0","c1"].map(id=>[
    id, {locked:!config.layout,...options[id]}
  ]));
  if(config.dockNews==="no")return {...config,elementSettings};
  const color=/^#[0-9a-f]{6}$/i.test(config.newsColor||"")?config.newsColor:"#174e85";
  const speed=Math.max(5,Math.min(300,Number(config.newsSpeed)||60));
  const ticker={kind:"news",title:"Nyhedsbjælke",x:0,y:92,w:100,h:8,z:24,
    locked:true,newsClock:true,newsCalendar:true,newsIcon:true,newsName:false,
    newsSpeed:speed,design:{background:color,clockBackground:"#102c47",radius:0}};
  return {...config,elementSettings,dockNews:"no",widgets:[...(config.widgets||[]),ticker]};
}
export function boardScale(width,height,requested=100){
  const configured=Math.max(.9,Math.min(1.5,(Number(requested)||100)/100));
  const automatic=Math.max(.9,Math.min(1.3,Math.min(width/1280,height/720)));
  return Math.max(.9,Math.min(1.8,configured*automatic));
}
