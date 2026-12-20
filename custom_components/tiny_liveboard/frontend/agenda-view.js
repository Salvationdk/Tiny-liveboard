import {el,button,offsetDay,dayKey,dateText,timeText} from "./wall-utils.js?v=0.1.78";
const attemptId=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),
  value=>value.toString(16).padStart(2,"0")).join("");

function agendaForm(zone, date, profile, board, saved, active) {
  const toolbar=el("div","","wall-agenda-tools");
  const form=el("form","","wall-agenda-form");
  form.hidden=true;
  const status=el("p","","wall-agenda-status");
  status.setAttribute("role","status");
  const guidance=el("p","","wall-muted");
  guidance.hidden=true;
  const target=el("select"),kind=el("select");
  target.required=true;
  target.setAttribute("aria-label","Kalender");
  kind.setAttribute("aria-label","Type");
  kind.add(new Option("Aftale med klokkeslæt","timed"));
  kind.add(new Option("Heldagsbegivenhed","day"));
  kind.add(new Option("Fødselsdag · årlig","birthday"));
  const field=(type,value="",limit=0)=>{
    const node=el("input");
    node.type=type;
    node.value=value;
    if(limit)node.maxLength=limit;
    return node;
  };
  const title=field("text","",300),start=field("date"),end=field("date");
  const from=field("time","09:00"),to=field("time","10:00");
  const location=field("text","",300),notes=el("textarea");
  notes.maxLength=2000;
  notes.rows=2;
  title.required=start.required=true;
  start.max=end.max="9998-12-30";
  const wrap=(name,node)=>{
    const label=el("label");
    label.append(el("span",name),node);
    return label;
  };
  const lastDay=wrap("Slutdato (sidste dag)",end),starts=wrap("Fra kl.",from),ends=wrap("Til kl.",to);
  function mode() {
    const timed=kind.value==="timed", birthday=kind.value==="birthday";
    lastDay.hidden=birthday;end.required=!birthday;
    starts.hidden=ends.hidden=!timed;from.required=to.required=timed;
    end.min=start.value;
  }
  kind.onchange=mode;
  start.onchange=()=>{if(end.value<start.value)end.value=start.value;mode()};
  const add=button("+ Ny aftale",()=>{
    if(!form.hidden||!active())return;
    start.value=end.value=date();
    if(preferredId)target.value=preferredId;
    status.textContent="";
    form.hidden=false;
    mode();
    title.focus();
  });
  const save=button("Gem i kalender",null);
  save.type="submit";
  const cancel=button("Annuller",()=>{
    if(attempt?.uncertain&&!window.confirm("Kontrollér først kalenderen. Den tidligere aftale kan være gemt. Luk formularen uden at sende igen?"))return;
    attempt=null;form.reset();form.hidden=true;mode();add.focus();
  });
  const actions=el("div","","wall-agenda-tools");
  actions.append(save,cancel);
  form.append(wrap("Kalender",target),wrap("Type",kind),wrap("Titel",title),wrap("Startdato",start),lastDay,starts,ends,
    wrap("Sted (valgfrit)",location),wrap("Noter (valgfrit)",notes),actions);
  const local=el("small","Tidszone: "+zone),defaultLabel=el("small");
  const google=el("a","Åbn Google Kalender ↗","wall-button wall-offer-link");
  google.href="https://calendar.google.com/";google.target="_blank";google.rel="noopener noreferrer";
  toolbar.append(add,defaultLabel,local,google);
  let preferredId="";
  let busy=false, attempt=null;
  const fields=[target,kind,title,start,end,from,to,location,notes];
  function sync(){
    const locked=busy||attempt?.uncertain===true;
    for(const node of fields)node.disabled=locked;
    save.disabled=busy||!target.value||!active()||!canWrite;
    save.textContent=attempt?.uncertain?"Tjek samme gemmeforsøg":"Gem i kalender";
    cancel.disabled=busy;
  }
  let canWrite=false;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy||!target.value||!active()||!canWrite)return;
    const type=kind.value;
    const startDate=start.value, targetId=target.value;
    const until=type==="birthday"?startDate:type==="day"?offsetDay(end.value,1):end.value;
    if(!attempt)attempt={msg:{type:"tiny_liveboard/calendar_create",profile,entity:targetId,
      request_id:attemptId(),summary:title.value,start:startDate,end:until,start_time:from.value,end_time:to.value,
      all_day:type!=="timed",birthday:type==="birthday",location:location.value,description:notes.value},
      startDate,type,uncertain:false};
    const sent=attempt;
    busy=true;sync();
    status.textContent="Gemmer…";
    try{
      await board._hass.callWS(sent.uncertain?{...sent.msg,check_only:true}:sent.msg);
      if(!active())return;
      attempt=null;
      form.reset();form.hidden=true;mode();
      status.textContent="Gemt i kalenderen.";
      saved(sent.type==="birthday"?null:sent.startDate);
      add.focus();
    }catch(error){
      if(!active())return;
      if(!sent.uncertain&&["invalid_event","calendar_read_only","unauthorized","calendar_busy"].includes(error?.code)){
        attempt=null;
        status.textContent=error?.message||"Aftalen blev afvist.";
      }else{
        sent.uncertain=true;
        status.textContent="Gemning er ikke bekræftet. Kontrollér kalenderen. Et nyt tryk tjekker kun det samme forsøg.";
      }
    }finally{busy=false;if(active())sync()}
  };
  function targets(items,preferred) {
    canWrite=items.length>0&&(!attempt||items.some(item=>item.id===attempt.msg.entity));
    preferredId=items.some(item=>item.id===preferred)?preferred:"";
    defaultLabel.textContent=preferredId?"Nye aftaler: "+items.find(item=>item.id===preferredId).name:"";
    const selected=target.value,next=items.map(({id,name})=>new Option(name,id));
    if(!attempt&&JSON.stringify([...target.options].map(option=>[option.value,option.text]))!==JSON.stringify(next.map(option=>[option.value,option.text]))){
      target.replaceChildren(...next);
      if(next.some(option=>option.value===selected))target.value=selected;
    }
    sync();
    guidance.hidden=canWrite;
    guidance.textContent="Vælg en kalender med skriveadgang i Studio → Datakilder → Kalender. Kontrollér skriveretten i Home Assistant, hvis kalenderen allerede er valgt.";
    add.disabled=!canWrite;
  }
  add.disabled=true;
  return {nodes:[toolbar,form,status,guidance],targets};
}

function agendaMinute(value,zone) {
  const format=new Intl.DateTimeFormat("en-GB",{timeZone:zone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
  const [hour,minute]=format.format(new Date(value*1000)).split(":").map(Number);
  return hour*60+minute;
}

function agendaTimeGrid(grid,events,start,count,zone,titleOf) {
  const now=new Date(),today=dayKey(now,zone);
  const columns=Array.from({length:count},(_,index)=>{
    const date=offsetDay(start,index);
    const relevant=events.filter(event=>event.startDay<=date&&(event.endDay||event.startDay)>=date);
    const blocks=relevant.filter(event=>!event.allDay&&Number.isFinite(event.when)&&Number.isFinite(event.until))
      .map(event=>{
        const begin=event.startDay<date?0:agendaMinute(event.when,zone);
        const end=(event.endDay||event.startDay)>date?1440:agendaMinute(event.until,zone)||1440;
        return {event, begin, end:Math.max(begin+12,end)};
      }).sort((a,b)=>a.begin-b.begin);
    return {date,relevant,blocks};
  });
  const all=columns.flatMap(column=>column.blocks);
  const low=Math.max(0,Math.floor(Math.min(8*60,...all.map(block=>block.begin))/60)*60);
  const high=Math.min(1440,Math.ceil(Math.max(21*60,...all.map(block=>block.end))/60)*60);
  const scale=minute=>100*(minute-low)/(high-low);
  const sheet=el("div","","wall-agenda-grid");
  sheet.style.setProperty("--calendar-columns",String(count));
  sheet.style.setProperty("--calendar-hour",100*60/(high-low)+"%");
  sheet.style.minWidth=count>1?(58+count*110)+"px":"0";
  const labels=el("div","","wall-agenda-hours-labels");
  labels.append(el("div","","wall-agenda-day-header"),el("div","","wall-agenda-all"));
  const slots=el("div","","wall-agenda-time");
  for(let minute=low;minute<high;minute+=60){
    const stamp=el("span",String(minute/60).padStart(2,"0")+":00");
    stamp.style.top=scale(minute)+"%";slots.append(stamp);
  }
  labels.append(slots);sheet.append(labels);
  for(const column of columns){
    const col=el("section","","wall-agenda-column");
    if(column.date===today)col.classList.add("today");
    const head=el("h3",dateText(column.date+"T12:00:00Z",zone,{weekday:"short",day:"numeric",month:"short"}),"wall-agenda-day-header");
    const fixed=el("div","","wall-agenda-all");
    for(const event of column.relevant.filter(event=>event.allDay)){
      const item=el("div",event.title,"wall-event");item.dataset.tint=String(titleOf(event.entity));
      if(event.holiday)item.classList.add("wall-holiday");
      item.title=event.title;fixed.append(item);
    }
    const body=el("div","","wall-agenda-time");
    const lanes=[];
    for(const block of column.blocks){
      let lane=lanes.findIndex(end=>end<=block.begin);
      if(lane<0)lane=lanes.length;
      lanes[lane]=block.end;block.lane=lane;
    }
    for(const {event,begin,end,lane} of column.blocks){
      const item=el("div","","wall-event wall-agenda-time-block");
      item.dataset.tint=String(titleOf(event.entity));
      const range=timeText(event.when*1000,zone)+"–"+timeText(event.until*1000,zone);
      item.title=range+" · "+event.title+(event.location?" · "+event.location:"");
      item.style.top=scale(begin)+"%";
      item.style.height=Math.max(3,scale(Math.min(end,high))-scale(begin))+"%";
      item.style.left=(lane*100/lanes.length)+"%";
      item.style.width=(100/lanes.length)+"%";
      item.append(el("small",range),el("strong",event.title));
      body.append(item);
    }
    const minute=agendaMinute(+now/1000,zone);
    if(column.date===today&&minute>=low&&minute<=high){
      const line=el("div",timeText(now,zone),"wall-agenda-nowline");
      line.style.top=scale(minute)+"%";body.append(line);
    }
    col.append(head,fixed,body);sheet.append(col);
  }
  grid.replaceChildren(sheet);
}

export function agendaContent(root,board,dialog,header) {
  const zone=board._hass.config?.time_zone||"UTC";
  const profile=board.newsProfileName();
  const user=board._hass.user?.id, connection=board._hass.connection;
  const active=()=>dialog.isConnected&&dialog.open&&board._hass.user?.id===user&&
    board._hass.connection===connection&&connection?.connected!==false&&board.newsProfileName()===profile;
  const today=()=>dayKey(new Date(),zone);
  let start=today(),month=start.slice(0,7),generation=0,mode="four",monthButtons=[];
  const omitted=new Set();
  const views=el("div","","wall-tabs wall-agenda-views");
  const sourceControls=el("div","","wall-agenda-sources");
  const visibleCount=()=>mode==="day"?1:mode==="week"?7:4;
  const firstDay=()=>{
    if(mode!=="week")return start;
    const weekday=(new Date(start+"T12:00:00Z").getUTCDay()+6)%7;
    return offsetDay(start,-weekday);
  };
  for(const [key,label] of [["day","Dag"],["four","4 dage"],["week","Uge"],["month","Måned"]]){
    const control=button(label,()=>{mode=key;paint()});
    control.dataset.mode=key;views.append(control);
  }
  header.insertBefore(views,header.lastChild);
  const grid=el("div","","wall-agenda-scroll"),side=el("aside","","wall-agenda-sidebar"),layout=el("div","","wall-agenda");
  const upcoming=el("div","","wall-upcoming");
  const editor=agendaForm(zone,()=>start,profile,board,date=>{
    board.agendaState=null;
    board.refreshAgendaWidgets();
    if(date){start=date;month=date.slice(0,7)}
    paint();
  },active);
  layout.append(grid,side);root.append(...editor.nodes,layout);
  function paint() {
    if(!active()){grid.replaceChildren();upcoming.replaceChildren();editor.targets([]);return}
    for(const control of views.children)control.setAttribute("aria-pressed",String(control.dataset.mode===mode));
    grid.replaceChildren(el("p","Henter kalender…","wall-muted"));
    const first=new Date(month+"-01T12:00:00Z"),next=new Date(first);
    next.setUTCMonth(next.getUTCMonth()+1);
    const goMonth=delta=>{
      const target=new Date(first);target.setUTCMonth(target.getUTCMonth()+delta);
      month=target.toISOString().slice(0,7);start=month+"-01";paint();
    };
    const navigation=el("div","","wall-month-nav");
    const unit={day:"dag",four:"fire dage",week:"uge",month:"måned"}[mode];
    const go=delta=>{
      if(mode==="month"){goMonth(delta);return}
      start=offsetDay(start,delta*visibleCount());month=start.slice(0,7);paint();
    };
    const previous=button("‹",()=>go(-1)),following=button("›",()=>go(1));
    previous.setAttribute("aria-label","Forrige "+unit);following.setAttribute("aria-label","Næste "+unit);
    navigation.append(previous,el("strong",dateText(first,zone,{month:"long",year:"numeric"})),following);
    const dates=el("div","","wall-month");
    for(const label of ["M","T","O","T","F","L","S"])dates.append(el("small",label));
    for(let i=0;i<(first.getUTCDay()+6)%7;i++)dates.append(el("span"));
    monthButtons=[];
    for(let d=first;d<next;d=new Date(d.getTime()+86400000)){
      const key=d.toISOString().slice(0,10), label=dateText(d,zone,{dateStyle:"full"});
      const select=button(String(d.getUTCDate()),()=>{start=key;paint()});
      select.setAttribute("aria-label",label);
      select.setAttribute("aria-pressed",String(key===start));
      dates.append(select);monthButtons.push([key,select,label]);
    }
    side.replaceChildren(navigation,dates,button("I dag",()=>{start=today();month=start.slice(0,7);paint()}),
      el("h3","Næste begivenheder"),upcoming,sourceControls);
    upcoming.textContent="Henter kalender…";
    editor.targets([]);
    void load();
  }
  async function load() {
    if(!active()){grid.replaceChildren();upcoming.replaceChildren();editor.targets([]);return}
    const current=++generation;
    const nextMonth=new Date(month+"-01T12:00:00Z");
    nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
    try{
      const rangeStart=firstDay()<month+"-01"?firstDay():month+"-01";
      const result=await board._hass.callWS({type:"tiny_liveboard/calendar",profile,start:rangeStart,
        end:offsetDay(nextMonth.toISOString().slice(0,10),7)});
      if(current!==generation||!active())return;
      editor.targets(result.writable||[],result.preferred);
      const sourceIds=[...new Set((result.items||[]).map(event=>event.entity).filter(Boolean))].sort();
      const tint=id=>Math.max(0,sourceIds.indexOf(id))%4;
      sourceControls.replaceChildren();
      if(sourceIds.length)sourceControls.append(el("h3","Kalendere"));
      for(const id of sourceIds){
        const label=el("label"),check=el("input");
        check.type="checkbox";check.checked=!omitted.has(id);
        const name=board._hass.states[id]?.attributes?.friendly_name||id;
        label.append(check,el("span",name));sourceControls.append(label);
        check.onchange=()=>{if(check.checked)omitted.delete(id);else omitted.add(id);renderEvents()};
      }
      function renderEvents(){
        const events=(result.items||[]).filter(event=>!omitted.has(event.entity));
        const occurs=(event,day)=>event.startDay<=day&&(event.endDay||event.startDay)>=day;
        for(const [key,select,label] of monthButtons){
          const relevant=events.filter(event=>occurs(event,key));
          select.classList.toggle("wall-has-event",relevant.length>0);
          const holidays=relevant.filter(event=>event.holiday).map(event=>event.title);
          select.classList.toggle("wall-holiday",holidays.length>0);
          select.setAttribute("aria-label",[label,...holidays].join(" · "));
          select.title=holidays.join(", ");
        }
        if(mode==="month"){
          const overview=el("div","","wall-agenda-month-cells");
          for(const label of ["Man","Tir","Ons","Tor","Fre","Lør","Søn"])overview.append(el("strong",label));
          const first=new Date(month+"-01T12:00:00Z");
          for(let index=0;index<(first.getUTCDay()+6)%7;index++)overview.append(el("span"));
          for(const [date] of monthButtons){
            const cell=button(date.slice(-2),()=>{start=date;mode="day";paint()});
            for(const event of events.filter(item=>occurs(item,date)).slice(0,3)){
              const label=el("small",event.title,"wall-event");
              label.dataset.tint=String(tint(event.entity));label.title=event.title;cell.append(label);
            }
            if(date===today())cell.classList.add("today");
            overview.append(cell);
          }
          grid.replaceChildren(overview);
        }else agendaTimeGrid(grid,events,firstDay(),visibleCount(),zone,tint);
        upcoming.replaceChildren();
        for(const event of events.filter(event=>event.until*1000>Date.now()&&(event.endDay||event.startDay)>=start).slice(0,6))
          upcoming.append(el("p",dateText(event.when*1000,zone,{day:"numeric",month:"short"})+" · "+
            (event.holiday?"Helligdag":event.allDay?"Hele dagen":timeText(event.when*1000,zone))+" · "+event.title));
        if(result.unavailable)upcoming.append(el("p","Kalenderen er ufuldstændig. Nogle aftaler kan mangle.","wall-muted"));
        else if(!upcoming.childElementCount)upcoming.textContent="Ingen kommende begivenheder i perioden.";
      }
      renderEvents();
    }catch{
      if(current===generation&&active()){
        grid.replaceChildren(el("p","Kalenderen kunne ikke hentes.","wall-muted"));
        upcoming.replaceChildren();
        sourceControls.replaceChildren();
        editor.targets([]);
      }
    }
  }
  paint();
  const timer=setInterval(()=>{
    if(!dialog.isConnected||!dialog.open){clearInterval(timer);return}
    if(!document.hidden)void load();
  },120000);
  dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
}

