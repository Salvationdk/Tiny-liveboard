import {boardReadModel,devicePlanKey} from "./board-layout.js?v=0.1.80";
import {cameraStandbyDelay} from "./camera-standby.js?v=0.1.80";
import {scheduleUpdate} from "./timeswitch.js?v=0.1.80";

const everyDay = [0,1,2,3,4,5,6];
const validTime = value => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const own = (map, key) => Object.prototype.hasOwnProperty.call(map ?? {}, key);

export function readDeviceTimePlan(config, device) {
  const key = devicePlanKey(device);
  if (!key || !own(config.screens, key)) return {rows: [], advanced: false};
  const fixed = config.screens[key];
  const saved = (config.schedules ?? []).filter(rule => rule.screen === key)
    .sort((a,b) => String(a.start).localeCompare(String(b.start)));
  if (!saved.length) return {rows: [{name: fixed, start: ""}], advanced: false};
  const advanced = saved.length < 2 || new Set(saved.map(rule => rule.profile)).size !== saved.length ||
    saved[0].profile !== fixed || saved.some((rule,index) =>
      !validTime(rule.start) || rule.start === rule.end ||
      String([...new Set(rule.days ?? [])].sort()) !== String(everyDay) ||
      rule.end !== saved[(index+1)%saved.length].start ||
      (index && rule.start <= saved[index-1].start));
  return {rows: advanced ? [] : saved.map(rule => ({name: rule.profile, start: rule.start})), advanced};
}

export function deviceTimePlanUpdate(config, screen, entries) {
  const key = devicePlanKey(screen?.device);
  if (!key || screen.online !== true || screen.locked !== false) throw Error("offline");
  if (readDeviceTimePlan(config,screen.device).advanced) throw Error("advanced");
  const model = boardReadModel(config);
  if (!entries.length || new Set(entries.map(row => row.name)).size !== entries.length ||
      entries.some(row => !screen.allowedBoardIds?.includes(model.profiles.get(row.name)?.id) ||
        !model.profiles.get(row.name)?.id)) throw Error("layouts");
  const multiple = entries.length > 1;
  if (multiple && (entries.some(row => !validTime(row.start)) ||
      new Set(entries.map(row => row.start)).size !== entries.length)) throw Error("times");
  const rows = [...entries].sort((a,b) => String(a.start).localeCompare(String(b.start)));
  const screens = {...config.screens,[key]:rows[0].name};
  const rules = (config.schedules ?? []).filter(rule => rule.screen !== key);
  if (multiple) for (const [i,row] of rows.entries()){
    rules.push({screen: key, profile: row.name, days: [...everyDay],
      start: row.start, end: rows[(i+1)%rows.length].start});
  }
  return scheduleUpdate(config,JSON.stringify(screens),JSON.stringify(rules));
}

export function quickDeviceTimePlan({getConfig,save,onAdvanced,doc=document}) {
  const el = (tag,text) => {const node=doc.createElement(tag);if(text)node.textContent=text;return node};
  const root=el("section"),title=el("h3"),intro=el("p"),choices=el("div"),status=el("p");
  const submit=el("button","Gem tidsplan"),more=el("button","Detaljeret ugeplan");
  const idleOptions=el("fieldset"),idleLabel=el("label"),idle=el("input"),idleSave=el("button","Gem urvalg");
  idleOptions.className="studio-idle-options";idle.type="checkbox";idleSave.type="button";
  idleLabel.append(idle,doc.createTextNode("Vis kun ur og dato, når kameraerne er rolige"));
  idleOptions.append(el("legend","Hvileur"),idleLabel,
    el("small","Efter to minutter uden registreret bevægelse. Ét tryk viser tavlen igen."),idleSave);
  root.className="studio-device-plan";root.hidden=true;
  root.setAttribute("aria-label","Planlæg skift på vægpanelet");
  status.setAttribute("role","status");title.tabIndex=-1;
  submit.type=more.type="button";more.onclick=()=>onAdvanced(screen?.device);
  root.append(title,intro,choices,submit,more,idleOptions,status);
  let screen=null, config, rows=new Map(), saving=false, blocked=false, savedIdle=false;
  const entries=()=>[...rows.values()].filter(row=>row.check.checked).map(row=>({name:row.name,start:row.time.value}));
  const update=()=>{
    const chosen=entries(), multiple=chosen.length>1;
    for(const row of rows.values()){
      row.timeLabel.hidden=!multiple||!row.check.checked;
      row.check.disabled=row.time.disabled=blocked||saving;
    }
    idle.disabled=saving||screen?.online!==true||screen?.locked!==false;
    idleSave.disabled=idle.disabled||idle.checked===savedIdle;
    submit.disabled=blocked||saving||!chosen.length||multiple&&
      (chosen.some(row=>!validTime(row.start))||new Set(chosen.map(row=>row.start)).size!==chosen.length);
    intro.textContent=blocked?intro.textContent:multiple?
      "Angiv et forskelligt starttidspunkt for hvert layout. Det gælder alle dage.":
      "Sæt flueben ved de layouts, du vil bruge. Ét layout vises hele dagen.";
  };
  const show=(row,focus=true)=>{
    if(saving||!devicePlanKey(row?.device))return false;
    screen=row;config=getConfig();rows=new Map();
    idle.checked=savedIdle=!!cameraStandbyDelay(config,row.device);
    const previous=readDeviceTimePlan(config,row.device), saved=new Map(previous.rows.map(r=>[r.name,r.start]));
    title.textContent="Planlæg skift · "+(row.name||"Vægpanel");
    status.textContent="";choices.replaceChildren();root.hidden=false;
    const available=[...boardReadModel(config).profiles.values()].filter(item=>row.allowedBoardIds?.includes(item.id));
    blocked=row.online!==true||row.locked!==false||!available.length||previous.advanced||previous.rows.some(r=>!available.some(a=>a.name===r.name));
    intro.textContent=previous.advanced?"Denne skærm har en detaljeret ugeplan. Den ændres ikke her.":
      row.online!==true?"Panelet skal være online, så layoutadgangen kan kontrolleres.":
      row.locked!==false?"Afslut først Live Remote på panelet.":
      blocked?"Planen indeholder et layout, panelet ikke har adgang til, eller der mangler gemte layouts.":"";
    if(!blocked)for(const item of available){
      const option=el("div"),label=el("label"),check=el("input"),timeLabel=el("label","Fra kl."),time=el("input");
      option.className="device-plan-choice";check.type="checkbox";time.type="time";
      check.checked=saved.has(item.name)||(saved.size===0&&available.length===1);
      time.value=saved.get(item.name)||"";
      time.setAttribute("aria-label","Fra kl. for "+item.title);
      label.append(check,doc.createTextNode(item.title));timeLabel.append(time);option.append(label,timeLabel);
      rows.set(item.name,{name:item.name,check,time,timeLabel});
      check.onchange=time.oninput=()=>{status.textContent="";update()};
      choices.append(option);
    }
    update();if(focus){title.focus({preventScroll:true});root.scrollIntoView({block:"start"})}return true;
  };
  const submitChange=async clockOnly=>{
    if(saving||(clockOnly?idleSave:submit).disabled||root.hidden)return;
    saving=true;update();status.textContent=clockOnly?"Gemmer urvalg…":"Gemmer tidsplan…";
    try{
      await save(config,screen,clockOnly?null:entries(),clockOnly?idle.checked:undefined);
      config=getConfig();
      savedIdle=!!cameraStandbyDelay(config,screen.device);
      status.textContent=clockOnly?"Urvalg gemt. Panelet henter det automatisk.":"Tidsplan gemt. Panelet henter den automatisk.";
    }catch(error){
      status.textContent=error?.message==="changed"||error?.code==="conflict"?
        "Opsætningen er ændret. Åbn planen igen før du gemmer.":
        error?.message==="offline"||error?.message==="layouts"?
          "Panelets forbindelse eller layoutadgang har ændret sig. Åbn planen igen.":
          "Ikke gemt. Dine valg er stadig her.";
    }finally{saving=false;update()}
  };
  idle.onchange=update;idleSave.onclick=()=>submitChange(true);submit.onclick=()=>submitChange(false);
  return {root,show,close(){if(!saving)root.hidden=true},get saving(){return saving}};
}
