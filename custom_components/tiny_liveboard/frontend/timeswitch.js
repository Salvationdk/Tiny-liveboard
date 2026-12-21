import {boardReadModel,screenWeek} from "./board-layout.js?v=0.1.80";

const weekOrder=[1,2,3,4,5,6,0];
const names=["Søndag","Mandag","Tirsdag","Onsdag","Torsdag","Fredag","Lørdag"];
const colors=["#69caff","#93dfa8","#fbb573","#c8a7ff","#ff8faa","#56dbcc","#f4db6a"];
const clock=minute=>String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
const element=(tag,text,className)=>{
  const node=document.createElement(tag);
  if(text!=null)node.textContent=text;
  if(className)node.className=className;
  return node;
};
const button=(text,action)=>{
  const control=element("button",text);
  control.type="button";control.onclick=action;
  return control;
};

// Use the last server configuration. Never include a local device layout or
// an unfinished profile when only the shared screen assignments should change.
export function scheduleUpdate(base,screenText,ruleText){
  const screens=JSON.parse(screenText),schedules=JSON.parse(ruleText);
  const has=(map,key)=>typeof key==="string"&&Object.prototype.hasOwnProperty.call(map,key);
  const time=value=>typeof value==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if(!screens||typeof screens!=="object"||Array.isArray(screens)||Object.keys(screens).length>100||
    !Array.isArray(schedules)||schedules.length>100)throw Error("plan");
  for(const [id,name] of Object.entries(screens)){
    if(!/^[a-zA-Z0-9_-]{1,64}$/.test(id))throw Error("screen");
    if(!has(base.profiles||{},name))throw Error("profile");
  }
  for(const rule of schedules){
    if(!rule||!has(screens,rule.screen)||!time(rule.start)||!time(rule.end)||rule.start===rule.end||
      !Array.isArray(rule.days)||!rule.days.length||rule.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error("rule");
    if(!has(base.profiles||{},rule.profile))throw Error("profile");
  }
  return {type:"tiny_liveboard/save",expected_revision:base._revision??0,config:{...base,screens,schedules}};
}

export const timeSwitchCSS=`
.studio-week{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;line-height:1.35}
.studio-week .week-badge{display:grid;gap:3px;border-inline-start:3px solid var(--tl-accent);padding:8px 10px;background:#819cbe1a}
.studio-week .week-badge strong{font-size:17px}
.studio-week .week-days{display:grid;gap:3px}
.editor .week-days button,.studio-week .week-axis{display:grid;grid-template-columns:30px minmax(0,1fr);gap:6px;align-items:center;width:100%;margin:0;padding:4px 8px;box-sizing:border-box}
.editor .week-days button{min-height:40px;border:1px solid transparent;text-align:left;background:#819cbe1a;color:inherit}
.editor .week-days button[aria-pressed=true]{border-color:var(--tl-accent);outline:none}
.editor .week-days button:focus-visible{outline:2px solid var(--tl-accent)}
.studio-week .week-axis small{grid-column:2;display:flex;justify-content:space-between;font-variant-numeric:tabular-nums}
.week-track{display:flex;position:relative;height:34px;border-radius:6px;overflow:hidden;background:#819cbe50;min-width:0}
.week-track>span{box-sizing:border-box;min-width:0;flex:none;display:grid;align-content:center;overflow:hidden;border-right:1px solid #082038;color:#041627;white-space:nowrap;font-size:12px;line-height:1.15;text-align:center}
.week-track>span.week-default{background:#283f5b!important;color:#fff}
.week-track b,.week-track small{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
.week-track small{font-size:11px;color:inherit}
.week-track>span[data-overlap]{background-image:repeating-linear-gradient(120deg,transparent 0 4px,#141f3722 4px 7px)}
.studio-week .week-badge{border-radius:8px;background:linear-gradient(120deg,#10436b,#071929);color:#effcff}
.studio-week .week-badge strong{color:#8cecff}
@media(max-width:600px){.week-track small{display:none}.week-track b{font-size:11px}}
.week-track [data-overlap]{background-image:repeating-linear-gradient(120deg,transparent 0 4px,#141f3777 4px 7px)}
.week-track i{position:absolute;height:100%;width:2px;background:#d3fbff;box-shadow:0 0 5px #42c8ee;pointer-events:none}
.week-track>span{box-shadow:inset 0 0 0 1px #def3ff55}
.studio-week .week-badge{grid-template-columns:minmax(0,1fr) auto;align-items:center}
.studio-week .week-badge small{grid-column:1/-1}
.studio-week .week-badge>span{color:#c8e3f7}
@media(max-width:600px){.week-axis small>span:nth-child(even){display:none}}
.studio-week .week-interval{display:grid;grid-template-columns:9px auto minmax(0,1fr);gap:7px;align-items:baseline;margin:6px 0;font-size:13px;font-variant-numeric:tabular-nums}
.week-interval i{height:9px;border-radius:50%}
.week-interval small{display:block}
.studio-week .week-times{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(114px,100%),1fr));gap:5px}
.studio-week .week-checks{display:flex;flex-wrap:wrap;gap:4px;margin:6px 0}
.editor .week-checks label{display:grid;justify-items:center;gap:0;min-width:36px;min-height:44px;margin:0;padding:2px;border-radius:6px;background:#819cbe1a}
.editor .studio-week :is(input,select){min-height:40px}
.editor .studio-week input[type=checkbox]{min-height:0}
.studio-week .week-error{border-inline-start:3px solid #fc9e53;padding-inline-start:8px}
`;

function reason(slot){
  if(!slot.rules.length)return "Fast skærmvalg";
  const [first,...rest]=slot.rules;
  return "Regel "+first+(rest.length?" har forrang for "+rest.join(", "):"");
}

// The overview predicts the selected screen URL, never the state of a device
// that might be offline or displaying an explicit board link instead.
function overview(host,week,zone,view){
  const {local,current,days}=week;
  const palette=new Map();
  const color=slot=>{
    if(!slot.rules.length)return "#819cbe80";
    const key=slot.profile.name;
    if(!palette.has(key))palette.set(key,colors[palette.size%colors.length]);
    return palette.get(key);
  };
  if(view.day==null)view.day=local?.day??1;
  const badge=element("div",null,"week-badge");
  badge.append(element("small",local?"Planlagt nu · "+clock(local.minute)+" · "+zone:"Ukendt tidszone · fast valg"),
    element("strong",current.profile?.title||"Standardvisning"),element("span",reason(current)));
  const axis=element("div",null,"week-axis"),ticks=element("small");
  for(const time of ["00","03","06","09","12","15","18","21","24"])ticks.append(element("span",time));
  axis.append(ticks);
  const rows=element("div",null,"week-days"),details=element("div");
  const showDay=day=>{
    view.day=day;
    for(const row of rows.children)row.setAttribute("aria-pressed",String(Number(row.dataset.day)===day));
    details.replaceChildren(element("strong",names[day]));
    for(const slot of days[day]){
      const line=element("div",null,"week-interval"),dot=element("i");
      dot.style.backgroundColor=color(slot);
      const title=element("span",slot.profile?.title||"Standardvisning");
      title.append(element("small",reason(slot)));
      line.append(dot,element("span",clock(slot.start)+"–"+clock(slot.end)),title);
      details.append(line);
    }
  };
  for(const day of weekOrder){
    const row=button(names[day].slice(0,2),()=>showDay(day));
    row.dataset.day=day;
    row.setAttribute("aria-label","Vis "+names[day].toLowerCase());
    const track=element("span",null,"week-track");
    track.setAttribute("aria-hidden","true");
    for(const slot of days[day]){
      const band=element("span");
      band.style.width=((slot.end-slot.start)/14.4)+"%";
      band.style.backgroundColor=color(slot);
      if(!slot.rules.length)band.className="week-default";
      const title=slot.profile?.title||"Standardvisning";
      const time=clock(slot.start)+"–"+clock(slot.end);
      band.title=title+" · "+time;
      // Short intervals remain proportional. The selected day lists every interval below.
      if(slot.end-slot.start>=180)band.append(element("b",title),element("small",slot.end-slot.start<360?clock(slot.start):time));
      if(slot.rules.length>1)band.dataset.overlap="true";
      track.append(band);
    }
    if(local?.day===day){
      const marker=element("i");
      marker.style.left=local.minute/14.4+"%";
      track.append(marker);
    }
    row.append(track);rows.append(row);
  }
  showDay(view.day);
  host.replaceChildren(badge,axis,rows,details);
  if(days.some(slots=>slots.some(slot=>slot.rules.length>1))){
    host.append(element("small","Skravering viser overlap. Den første regel i rækkefølgen gælder."));
  }
}

export function timeSwitchEditor({readScreens,profiles,base,title,schedules,snapshot,timeZone}){
  const root=element("div",null,"studio-week");
  const view={screen:"",day:null};
  const preview=element("div"),rulesBox=element("div");
  const picker=element("select"),label=element("label","Skærmlink til tidsplan");
  picker.setAttribute("aria-label","Skærm til ugeplan");label.append(picker);
  const hint=element("small","Tidsplanen gælder for det valgte skærmlink. Et direkte link til ét LiveBoard har forrang.");
  let screens={},rules=[],stamp="";
  const invalid=rule=>!Array.isArray(rule.days)||!rule.days.length||!rule.start||
    !rule.end||rule.start===rule.end||!Object.prototype.hasOwnProperty.call(profiles,rule.profile);
  const refresh=(now=new Date())=>{
    const zone=timeZone()||"UTC";
    stamp=zone+"/"+Math.floor(now.getTime()/60000);
    if(!Object.prototype.hasOwnProperty.call(screens,view.screen)||
       !Object.prototype.hasOwnProperty.call(profiles,screens[view.screen])){
      preview.replaceChildren(element("p","Vælg et gemt layout under Skærmtilknytning, før du bruger ugeplanen.","week-error"));
      return;
    }
    const model=boardReadModel({...base(),profiles,screens,schedules:rules});
    const week=screenWeek(model,view.screen,now,zone);
    if(!week){preview.replaceChildren();return}
    overview(preview,week,zone,view);
    if(rules.some(rule=>rule.screen===view.screen&&invalid(rule))){
      preview.prepend(element("p","Ufuldstændige regler vises ikke i planen. Vælg layout, dage og to forskellige tidspunkter.","week-error"));
    }
  };
  const write=()=>{
    schedules.value=JSON.stringify(rules,null,2);
    refresh();
  };
  function draw(){
    root.replaceChildren();
    try{
      screens=readScreens();
      rules=JSON.parse(schedules.value);
      if(!Array.isArray(rules)||rules.some(rule=>!rule||typeof rule.screen!=="string"))throw Error();
    }catch{
      root.append(element("p","Kontrollér skærmtilknytning og profilplan.","week-error"));
      return false;
    }
    const ids=Object.keys(screens),assigned=new Set(ids);
    for(const rule of rules)assigned.add(rule.screen);
    if(!assigned.size){
      root.append(element("p","Ingen tidsplan endnu. Tilknyt en gemt tavle under Skærmtilknytning, og brug det skærmlink på vægpanelet."));
      return true;
    }
    if(!assigned.has(view.screen))view.screen=assigned.values().next().value;
    picker.replaceChildren(...[...assigned].map(id=>new Option(ids.includes(id)?id:id+" (fjernet)",id)));
    picker.value=view.screen;
    root.append(label,preview,hint);
    rulesBox.replaceChildren();
    const visible=rules.map((r,i)=>i).filter(i=>rules[i].screen===view.screen);
    const add=button("Tilføj tidsplan",()=>{
      if(rules.length>=100||!ids.includes(view.screen))return;
      snapshot();
      rules.push({screen:view.screen,profile:screens[view.screen],days:[0,1,2,3,4,5,6],start:"18:00",end:"23:00"});
      write();draw();
      rulesBox.lastElementChild?.scrollIntoView({block:"nearest"});
    });
    add.disabled=!ids.includes(view.screen)||rules.length>=100;
    root.append(add,rulesBox);
    if(rules.length>=100)root.append(element("small","Der er plads til 100 regler i alt."));
    visible.forEach((index,pos)=>{
      const rule=rules[index],row=element("fieldset");
      row.append(element("legend","Regel "+(index+1)));
      const select=(key,name,values,text)=>{
        const field=element("select"),label=element("label",name);
        for(const value of new Set([rule[key],...values]))field.add(new Option(text(value)||"Vælg layout",value));
        field.value=rule[key];
        field.onchange=()=>{
          snapshot();rule[key]=field.value;
          if(key==="screen")view.screen=field.value;
          write();if(key==="screen")draw();
        };
        label.append(field);row.append(label);
      };
      if(ids.length>1||!ids.includes(rule.screen))select("screen","Skærm",ids,id=>id);
      select("profile","Gemt layout",Object.keys(profiles),title);
      const times=element("div",null,"week-times");
      for(const [key,name] of [["start","Fra"],["end","Til"]]){
        const field=element("input"),label=element("label",name);
        field.type="time";field.value=rule[key];
        field.onchange=()=>{snapshot();rule[key]=field.value;write()};
        label.append(field);times.append(label);
      }
      const checks=element("div",null,"week-checks");
      for(const day of weekOrder){
        const label=element("label",names[day].slice(0,2)),check=element("input");
        check.type="checkbox";check.setAttribute("aria-label",names[day]);
        check.checked=Array.isArray(rule.days)&&rule.days.includes(day);
        check.onchange=()=>{
          snapshot();
          const days=new Set(Array.isArray(rule.days)?rule.days:[]);
          if(check.checked)days.add(day);else days.delete(day);
          rule.days=[...days].sort();write();
        };
        label.append(check);checks.append(label);
      }
      row.append(times,checks);
      for(const [delta,text] of [[-1,"Flyt op"],[1,"Flyt ned"]]){
        const other=visible[pos+delta];
        const move=button(text,()=>{
          snapshot();
          [rules[index],rules[other]]=[rules[other],rules[index]];
          write();draw();
        });
        move.disabled=other===undefined;row.append(move);
      }
      row.append(button("Fjern tidsplan",()=>{snapshot();rules.splice(index,1);write();draw()}));
      rulesBox.append(row);
    });
    refresh();
    return true;
  }
  picker.onchange=()=>{view.screen=picker.value;draw()};
  return {root,draw,tick(){
    if(!root.isConnected||!root.getClientRects().length||!root.contains(preview))return;
    if(stamp!==(timeZone()||"UTC")+"/"+Math.floor(Date.now()/60000))refresh();
  }};
}
