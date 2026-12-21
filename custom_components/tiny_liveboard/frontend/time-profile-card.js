import {boardReadModel,screenWeek,screenClock} from "./board-layout.js?v=0.1.81";

const format=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
const weekdays=["søndag","mandag","tirsdag","onsdag","torsdag","fredag","lørdag"];

// Step to effective boundaries in elapsed minutes. At a clock change, visit
// the transition itself before considering later slots (skipped/repeated hour).
function nextChange(week,now,zone){
  if(week.days.every(day=>day.every(slot=>slot.profile===week.current.profile)))return null;
  let local=week.local,elapsed=0,offset=0;
  const read=m=>screenClock(new Date(+now+m*60000),zone);
  while(elapsed<15*1440){
    const {day,minute}=local;
    const slot=week.days[day].find(s=>s.start<=minute&&minute<s.end);
    if(slot.profile!==week.current.profile)return {...slot,start:minute,day,offset,elapsed};
    let step=slot.end-minute;
    const normal=(next,n)=>next.day*1440+next.minute===(day*1440+minute+n)%10080;
    let target=read(elapsed+step);
    if(!normal(target,step)){
      let lo=0;
      while(step-lo>1){
        const mid=Math.floor((lo+step)/2);
        if(normal(read(elapsed+mid),mid))lo=mid;
        else step=mid;
      }
      target=read(elapsed+step);
    }
    elapsed+=step;
    offset+=(target.day-day+7)%7;
    local=target;
  }
  return null;
}
function remaining(minutes){
  const h=Math.floor(minutes/60),m=minutes%60;
  return [h&&h+" t",m&&m+" min"].filter(Boolean).join(" ");
}

// Use exactly the effective intervals from Studio, including first-match priority.
export function profileDay(model,screen,now,zone){
  const week=screenWeek(model,screen,now,zone);
  if(!week?.local)return null;
  const {day,minute}=week.local;
  const slots=[];
  for(const slot of week.days[day]){
    const prior=slots[slots.length-1];
    if(prior&&prior.profile===slot.profile)prior.end=slot.end;
    else slots.push({...slot});
  }
  const next=nextChange(week,now,zone);
  // Only fold matching ends of a recurring overnight rule in the list.
  // Keep the 00–24 bar and the next change based on the unmodified schedule.
  const first=slots[0],last=slots[slots.length-1];
  const rule=model.screens.get(screen).rules.find(r=>r.number===first.rules[0]);
  const tomorrow=week.days[(day+1)%7][0];
  const fold=slots.length>1&&rule&&rule.start>rule.end&&last.rules[0]===rule.number&&
    first.end===rule.end&&last.start===rule.start&&tomorrow.rules[0]===rule.number&&tomorrow.end===rule.end;
  const rows=fold?[...slots.slice(1,-1),{...last,end:first.end}]:slots;
  return {slots,rows,minute,current:week.current.profile,next};
}

function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
const label=p=>p?.title||"Standardvisning";
export function paintTimeProfiles(body,board,now=new Date()){
  const screen=new URLSearchParams(location.search).get("screen")||"";
  const zone=board._hass.config?.time_zone||"UTC";
  const edit=board._hass.user?.is_admin===true&&!board.previewMode&&!board.studioRequested&&board.cfg.kiosk!=="yes";
  const params=new URLSearchParams(location.search);
  const fixed=!!(board.profileOverride||params.get("profile")||params.get("board"));
  const mode=board.manualBoardProfile?"Manuelt valg":fixed?"Fast visning":board.eventActive?"Hændelse":board.rotationActive?"Rotation":"";
  const key=JSON.stringify([screen,zone,edit,mode,board.activeProfile,Math.floor(+now/60000),body.clientWidth<260,body.clientHeight<330]);
  if(body.planKey===key&&body.planBase===board.baseConfig)return;
  body.planKey=key;body.planBase=board.baseConfig;
  const model=boardReadModel(board.baseConfig);
  const plan=profileDay(model,screen,now,zone);
  const card=node("section",null,"time-profiles");
  card.classList.toggle("condensed",body.clientWidth<260||body.clientHeight<330);
  const header=node("strong","Tidsstyrede profiler");
  card.append(header);
  if(!plan||!model.screens.get(screen)?.rules.length){
    card.append(node("p",screen?"Ingen tilgængelig ugeplan for skærmen.":"Åbn tavlen med et skærmlink fra TimeSwitch."));
  }else{
    const rows=node("div",null,"profile-slots"),bar=node("div",null,"profile-track");
    const ticks=node("div",null,"profile-ticks");
    for(const t of ["00","06","12","18","24"])ticks.append(node("span",t));
    const colors=["#5978d9","#25bfd9","#eca844","#bc82ea"];
    const choices=new Map();
    for(const slot of plan.rows){
      if(!choices.has(slot.profile))choices.set(slot.profile,colors[choices.size%colors.length]);
      const color=choices.get(slot.profile);
      const row=node("div",null,"profile-slot");
      row.style.setProperty("--slot",color);
      const copy=node("div");
      copy.append(node("b",label(slot.profile)),node("small",format(slot.start)+" – "+format(slot.end)));
      const glyph=node("span",null,"profile-glyph");
      const hour=slot.start/60;
      const night=hour<5||hour>=22;
      const sun=hour>=9&&hour<17;
      glyph.setAttribute("aria-hidden","true");
      glyph.innerHTML='<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">'+
        (night?'<path fill="#aecbff" stroke="#f4fbff" d="M20 3a17 17 0 1 0 16 24A17 17 0 0 1 20 3Z"/>':
        (sun?'<circle cx="20" cy="20" r="10" fill="#ffca42"/><path d="M20 34v4M6 20H2m36 0h-4M7 33l3-3m20 0 3 3"/>':
        '<path fill="#ffb02c" d="M9 25a11 11 0 0 1 22 0Z"/><path d="M3 26h34M7 31h26M13 36h14"/>')+
        '<path d="M20 2v4M7 7l3 3m20 0 3-3"/>')+'</svg>';
      row.append(glyph,copy);
      const active=slot.start<slot.end?slot.start<=plan.minute&&plan.minute<slot.end:
        slot.start<=plan.minute||plan.minute<slot.end;
      if(active){
        row.setAttribute("aria-current","time");
        row.append(node("span","✓"));
      }
      rows.append(row);
    }
    for(const slot of plan.slots){
      const segment=node("i");
      segment.style.background=choices.get(slot.profile);
      segment.style.width=(slot.end-slot.start)/14.4+"%";
      bar.append(segment);
    }
    const cursor=node("i",null,"profile-cursor");
    cursor.style.left=plan.minute/14.4+"%";bar.append(cursor);
    const instant=node("b",format(plan.minute),"profile-now");
    instant.style.left="clamp(28px, "+(plan.minute/14.4)+"%, calc(100% - 28px))";
    bar.append(instant);
    const info=node("div",null,"profile-info");
    const actual=model.profiles.get(board.activeProfile);
    info.append(node("b","Vises nu · "+label(actual)));
    if(mode)info.append(node("small",mode));
    if(actual!==plan.current)info.append(node("small","Planlagt · "+label(plan.current)));
    const n=plan.next;
    info.append(node("small",n?"Næste i planen · "+label(n.profile)+" "+(n.offset?weekdays[n.day]+" ":"")+format(n.start):"Ingen planlagte skift"));
    if(n)info.append(node("div",(mode?"Planen skifter om ":"Skift om ")+remaining(n.elapsed),"profile-countdown"));
    card.append(rows,ticks,bar,info);
  }
  if(edit){
    const link=node("a","Redigér tidsplan");
    link.href="/tiny-liveboard-studio?timeswitch=1&plan="+encodeURIComponent(screen);
    card.append(link);
  }
  body.replaceChildren(card);
}

export const timeProfileCSS=`
.ha-widget[data-kind="wall-time-profiles"]>.widget-content{padding:0;overflow:auto}
.time-profiles{box-sizing:border-box;min-height:100%;display:flex;flex-direction:column;gap:12px;padding:14px;color:#eefaff;background:linear-gradient(145deg,#0e2d45,#041421);font:clamp(13px,1.08vw,20px)/1.25 system-ui;overflow-wrap:anywhere}
.time-profiles strong{font-size:1.16em;padding-bottom:8px;border-bottom:1px solid #33789b}
.profile-slots{display:grid;grid-auto-rows:minmax(58px,1fr);gap:8px;flex:1}
.profile-slot{display:flex;align-items:center;gap:12px;border:1px solid #276582;border-radius:12px;padding:6px 12px;background:#071b30}
.profile-slot::before{content:"";flex:none;width:12px;height:12px;border-radius:50%;background:var(--slot);box-shadow:0 0 12px var(--slot)}
.profile-slot[aria-current]{background:linear-gradient(100deg,#005893,#063554);border-color:#65ecff;box-shadow:inset 0 0 14px #08bdff66}
.profile-glyph{display:block;color:#ffca42;width:clamp(28px,2.8vw,48px);flex:none}
.profile-glyph svg{display:block;width:100%;filter:drop-shadow(0 1px 5px #5da7d7)}
.time-profiles:not(.condensed) .profile-slot b{font-size:1.32em}
.time-profiles:not(.condensed) .profile-slot small{font-size:1em}
.time-profiles:not(.condensed) .profile-slots{grid-auto-rows:minmax(64px,1fr);margin-left:17px;border-left:1px solid #6395bd;padding-left:17px}
.time-profiles:not(.condensed) .profile-slot{position:relative}
.time-profiles:not(.condensed) .profile-slot::before{position:absolute;left:-24px}
.time-profiles:not(.condensed) .profile-ticks{margin-top:32px}
.profile-now{position:absolute;white-space:nowrap;font-variant-numeric:tabular-nums;bottom:calc(100% + 24px);transform:translateX(-50%);border-radius:16px;background:#effbff;color:#081833;font:600 13px system-ui;padding:2px 6px}
.condensed .profile-now,.condensed .profile-glyph{display:none}
.profile-slot>span:last-child{margin-left:auto;color:#99ffff;font-size:1.4em}
.time-profiles small{display:block;color:#c1def3;margin-top:3px}
.profile-track,.profile-ticks{display:flex;justify-content:space-between}
.profile-ticks{font-size:.82em;margin-bottom:-6px}
.profile-track{position:relative;min-height:12px;border-radius:4px}
.profile-cursor{width:3px;position:absolute;top:-4px;bottom:-4px;background:white;box-shadow:0 0 4px #000}
.profile-countdown{font-size:1.08em;font-weight:650;color:#85f6ff;margin-top:5px;font-variant-numeric:tabular-nums}
.profile-info{padding:10px;border-radius:10px;background:#0e3853}
.time-profiles a{align-self:center;color:#fff;text-decoration:none;padding:12px 15px;border:1px solid #4394b2;border-radius:9px}
.time-profiles.condensed{padding:7px;gap:6px;font-size:13px}
.condensed .profile-slots{grid-auto-rows:minmax(42px,auto);gap:4px}
.condensed .profile-slot{gap:7px;padding:4px}
.condensed .profile-ticks{margin-bottom:0}
.condensed .profile-info{order:-1;padding:5px}
.condensed strong{order:-2;padding-bottom:3px}
`;
