const hasOwn=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
const object=value=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value:{};
const get=(row,key)=>hasOwn(row,key)?row[key]:undefined;
const boardId=value=>typeof value==="string"&&/^[0-9a-f]{32}$/.test(value)?value:"";
const minuteOf=value=>typeof value==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value)?
  Number(value.slice(0,2))*60+Number(value.slice(3)):NaN;

export function resolveProfile(base,name){
  const profile=name&&get(object(base.profiles),name);
  return profile&&typeof profile==="object"&&!Array.isArray(profile)?
    {...base,...profile,profiles:base.profiles,_revision:base._revision}:base;
}

// Derived solely from the visibility-filtered HA response. Never use as storage,
// never build new IDs, and never admit a reference to a profile absent in that response.
export function boardReadModel(config){
  const base=object(config),profiles=new Map(),boards=new Map(),screens=new Map();
  const ids=object(base._liveboard_ids),titles=object(base._liveboard_titles);
  for(const [name,value] of Object.entries(object(base.profiles))){
    if(!name||!value||typeof value!=="object"||Array.isArray(value))continue;
    const id=boardId(get(ids,name)),title=id&&get(titles,id);
    profiles.set(name,{name,id,title:typeof title==="string"&&title?title:name});
  }
  for(const [name,id] of Object.entries(ids)){
    const row=profiles.get(name);
    if(row?.id===id&&id&&!boards.has(id))boards.set(id,row);
  }
  const screenFor=name=>{
    if(!screens.has(name))screens.set(name,{fallback:null,rules:[]});
    return screens.get(name);
  };
  for(const [name,profile] of Object.entries(object(base.screens))){
    if(name&&profiles.has(profile))screenFor(name).fallback=profiles.get(profile);
  }
  const schedules=Array.isArray(base.schedules)?base.schedules:[];
  for(const [index,rule] of schedules.entries()){
    if(!rule||typeof rule.screen!=="string"||!rule.screen||!profiles.has(rule.profile)||!Array.isArray(rule.days))continue;
    const start=minuteOf(rule.start),end=minuteOf(rule.end);
    if(!Number.isFinite(start)||!Number.isFinite(end)||start===end)continue;
    const days=rule.days.filter(day=>Number.isInteger(day)&&day>=0&&day<=6);
    if(days.length)screenFor(rule.screen).rules.push({profile:profiles.get(rule.profile),start,end,days,number:index+1});
  }
  const devices=new Map();
  for(const [name,id] of Object.entries(object(base._liveboard_assignments))){
    if(name&&boards.has(id))devices.set(name,boards.get(id));
  }
  return {profiles,boards,screens,devices};
}

// The schedule follows HA wall time, including the missing/repeated hour at DST.
let clockFormatter,clockZone;
export function screenClock(now,zone){
  try{
    if(!clockFormatter||clockZone!==zone){
      clockFormatter=new Intl.DateTimeFormat("en-GB",{timeZone:zone,weekday:"short",hour:"2-digit",
        minute:"2-digit",hourCycle:"h23"});
      clockZone=zone;
    }
    const parts=clockFormatter.formatToParts(now);
    const read=key=>parts.find(p=>p.type===key)?.value;
    const day=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(read("weekday"));
    const minute=Number(read("hour"))*60+Number(read("minute"));
    if(day>=0&&minute>=0&&minute<1440)return {day,minute};
  }catch{/* An invalid time zone leaves the fixed screen assignment in effect. */}
  return null;
}

function ruleMatches({start,end,days},day,minute){
  if(start<end)return days.includes(day)&&minute>=start&&minute<end;
  return (days.includes(day)&&minute>=start)||(days.includes((day+6)%7)&&minute<end);
}

function screenSelection(model,screen,now,zone){
  const row=model.screens.get(screen);
  if(!row)return null;
  const local=row.rules.length&&screenClock(now,zone);
  if(local){
    const rule=row.rules.find(r=>ruleMatches(r,local.day,local.minute));
    if(rule)return {profile:rule.profile,source:"schedule"};
  }
  return row.fallback?{profile:row.fallback,source:"screen"}:null;
}

// Studio uses the same normalized rules and first-match priority as the live screen.
// Split only at boundaries. A rule crossing midnight belongs to its starting day.
export function screenWeek(model,screen,now=new Date(),zone="UTC"){
  const row=model.screens.get(screen);
  if(!row)return null;
  const local=screenClock(now,zone);
  const days=Array.from({length:7},(_,day)=>{
    const edges=new Set([0,1440]);
    for(const rule of row.rules){
      if(rule.days.includes(day))edges.add(rule.start);
      const startDay=rule.start<rule.end?day:(day+6)%7;
      if(rule.days.includes(startDay))edges.add(rule.end);
    }
    const times=[...edges].sort((a,b)=>a-b);
    return times.slice(0,-1).map((start,i)=>{
      const matches=row.rules.filter(rule=>ruleMatches(rule,day,start));
      return {start,end:times[i+1],profile:matches[0]?.profile||row.fallback,
        rules:matches.map(rule=>rule.number)};
    });
  });
  const current=local?days[local.day].find(slot=>slot.start<=local.minute&&local.minute<slot.end):
    {profile:row.fallback,rules:[]};
  return {local,days,current,fallback:row.fallback};
}
export function scheduledProfile(base,screen,now=new Date(),zone="UTC"){
  return screenSelection(boardReadModel(base),screen,now,zone)?.profile.name||"";
}
export function liveboardProfile(base,id){return boardReadModel(base).boards.get(id)?.name||""}
export function liveboardId(base,name){
  const profile=get(object(base.profiles),name);
  return profile&&typeof profile==="object"&&!Array.isArray(profile)?
    boardId(get(object(base._liveboard_ids),name)):"";
}
export function liveboardTitle(base,name){
  const id=liveboardId(base,name),title=id&&get(object(base._liveboard_titles),id);
  return typeof title==="string"&&title?title:name;
}
export function assignedLiveboardProfile(base,device){return boardReadModel(base).devices.get(device)?.name||""}

const selected=(row,source)=>row?{profile:row.name,boardId:row.id,source}:
  {profile:"",boardId:"",source:"default"};

export function devicePlanKey(device){
  return typeof device==="string"&&/^[0-9a-f]{32}$/.test(device)?"device-"+device:"";
}

export function selectBoardProfile(model,{
  studio=false,override="",profile="",board="",screen="",device="",auto=false,
  width=0,height=0,now=new Date(),zone="UTC",
}={}){
  if(studio)return selected(null);
  // An explicit legacy name, even if stale or unauthorized, still goes to the
  // default instead of silently overriding the user's request with another board.
  if(override||profile)return selected(model.profiles.get(override||profile),override?"override":"profile");
  const direct=model.boards.get(board);
  if(direct)return selected(direct,"board");
  const devicePlan=devicePlanKey(device);
  const ownPlan=devicePlan&&screenSelection(model,devicePlan,now,zone);
  if(ownPlan)return selected(ownPlan.profile,ownPlan.source);
  const legacy=screen&&!/^device-[0-9a-f]{32}$/.test(screen)&&screenSelection(model,screen,now,zone);
  if(legacy)return selected(legacy.profile,legacy.source);
  const assignment=model.devices.get(device);
  if(assignment)return selected(assignment,"device");
  if(auto){
    const portrait=height>width,short=Math.min(width,height);
    const name=short<600?(portrait?"Telefon stående":"Telefon liggende"):
      short<1000?(portrait?"Tablet stående":"Tablet liggende"):portrait?"Tablet stående":"TV 16-9";
    return selected(model.profiles.get(name),"format");
  }
  return selected(null);
}
export function defaultBoardBoxes(width,height,cameras){
  if(width<=0||height<=0)return {};
  const boxes={c0:{x:1,y:1,w:47,h:44},c1:{x:1,y:46,w:47,h:44}};
  return Object.fromEntries(cameras.map(id=>[id,boxes[id]]));
}

export function fitCameraStack(boxes, visible, tickers, below=[]){
  const first=boxes.c0,second=boxes.c1;
  if(!first||!second||Math.abs(first.x-second.x)>2||Math.abs(first.w-second.w)>2||
    first.y>=second.y||first.y+first.h*.5>=second.y)return boxes;
  if(!visible.length)return boxes;
  const bottom=Math.min(100,...[...tickers.filter(bar=>bar.y>=50||bar.y+bar.h>=98),...below].filter(bar=>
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

// A portrait stack may have a calendar below it. Only grow into unused space.
export function fitBoardCameras(boxes,visible,widgets){
  // A collapsed Studio preview has no measured camera rectangles yet.
  if(!visible.length||visible.some(id=>!boxes[id]))return boxes;
  const tickers=widgets.filter(row=>row.kind==="news");
  const lowerEdge=Math.max(...Object.values(boxes).map(box=>box.y+box.h));
  const below=widgets.filter(row=>row.kind!=="news"&&row.y>=lowerEdge);
  const fitted=fitCameraStack(boxes,visible,tickers,below);
  let result=fitted;
  for(const id of visible){
    const box=fitted[id];
    const bottom=Math.min(box.y+box.h,...tickers.filter(row=>row.y>box.y&&
      row.x<box.x+box.w&&row.x+row.w>box.x).map(row=>row.y));
    if(bottom<box.y+box.h){
      if(result===fitted)result={...fitted};
      result[id]={...box,h:bottom-box.y};
    }
  }
  return result;
}

export function nightFilter(config,now,zone){
  const brightness=Number(config.nightBrightness);
  if(!Number.isFinite(brightness)||brightness<=0||brightness>=100)return "";
  const from=minuteOf(config.nightStart??"22:00"),to=minuteOf(config.nightEnd??"07:00");
  if(!Number.isFinite(from)||!Number.isFinite(to)||from===to)return "";
  const minute=screenClock(now,zone)?.minute;
  if(!Number.isFinite(minute))return "";
  const active=from<to?minute>=from&&minute<to:minute>=from||minute<to;
  return active?"brightness("+Math.max(20,Math.round(brightness))+"%)":"";
}


// A deliberately nested camera in a saved wall layout is an inset, not a
// third stream or fullscreen mode. Partial overlaps and equal boxes are not PiP.
export function overviewCameraInset(boxes, visible){
  if(visible.length!==2)return null;
  const [a,b]=visible;
  const inner=(small,large)=>small&&large&&
    [small.x,small.y,small.w,small.h,large.x,large.y,large.w,large.h].every(Number.isFinite)&&
    small.w>0&&small.h>0&&small.w<=large.w*.55&&small.h<=large.h*.65&&
    small.x>large.x&&small.y>large.y&&
    small.x+small.w<large.x+large.w&&small.y+small.h<large.y+large.h;
  return inner(boxes[b],boxes[a])?{primary:a,secondary:b}:
    inner(boxes[a],boxes[b])?{primary:b,secondary:a}:null;
}
