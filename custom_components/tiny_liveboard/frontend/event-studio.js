const unavailable = new Set(["unknown","unavailable"]);
const idPattern = /^[A-Za-z0-9_-]{1,64}$/;

export function eventRuleRequest(device,rules,revision,replaceIds=[]){
  if(!/^[a-f0-9]{32}$/.test(device)||!Number.isSafeInteger(revision)||revision<0||
    !Array.isArray(rules)||rules.length>256||!Array.isArray(replaceIds)||replaceIds.length>256||
    replaceIds.some(id=>typeof id!=="string"||!idPattern.test(id))||new Set(replaceIds).size!==replaceIds.length)throw Error("Kontrollér skærmen og reglerne.");
  const ids=new Set();
  const validState=value=>typeof value==="string"&&value.length>0&&value.length<=255&&!unavailable.has(value);
  return {type:"tiny_liveboard/set_device_event_rules",device,expected_revision:revision,replace_ids:[...replaceIds],rules:rules.map(row=>{
    const {id,enabled,entityId,fromState,toState,boardId,priority,holdMs}=row;
    if(typeof id!=="string"||!idPattern.test(id)||ids.has(id)||typeof enabled!=="boolean"||
      !/^[a-z0-9_]+\.[a-z0-9_]+$/.test(entityId)||typeof boardId!=="string"||!boardId||
      !validState(toState)||(fromState!=null&&fromState!==""&&!validState(fromState))||
      !Number.isInteger(priority)||priority< -100||priority>100||
      !Number.isInteger(holdMs)||holdMs<1000||holdMs>3600000)
      throw Error("Kontrollér entitet, tilstand, LiveBoard, prioritet og varighed.");
    ids.add(id);
    return {id,enabled,entityId,...(fromState?{fromState}:{}),toState,boardId,priority,holdMs};
  })};
}

export function eventStudio({save,blocked,doc=document}){
  const element=doc.createElement("fieldset");
  const legend=doc.createElement("legend");legend.textContent="EventSwitch";
  const help=doc.createElement("p");
  help.textContent="Skift midlertidigt ved en Home Assistant-tilstand. Skærmens adgang afgør, hvad der kan gemmes.";
  const body=doc.createElement("div");
  const status=doc.createElement("output");status.setAttribute("role","status");
  element.append(legend,help,body,status);
  element.hidden=true;
  let device="",revision=0,boards=[],rows=[],saved=[],busy=false,dirty=false,serial=0;
  let queued=null,latest=null,signature="";
  const copy=value=>value.map(row=>({...row}));
  const button=(label,fn)=>{const b=doc.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;return b};
  function field(row,label,tag,value,onchange,attrs={}){
    const wrapper=doc.createElement("label");
    wrapper.append(doc.createTextNode(label+" "));
    const input=doc.createElement(tag);
    Object.assign(input,attrs);
    if(tag==="select"){
      const options=[{id:"",title:"Vælg LiveBoard"},...boards];
      if(value&&!options.some(item=>item.id===value))options.push({id:value,title:"Ikke længere tilgængeligt"});
      for(const item of options){
        const option=doc.createElement("option");option.value=item.id;option.textContent=item.title;input.append(option);
      }
    }
    if(input.type==="checkbox")input.checked=value;else input.value=value;
    input.oninput=()=>{dirty=true;onchange(input.type==="checkbox"?input.checked:input.value);};
    wrapper.append(input);row.append(wrapper);
  }
  function render(){
    body.replaceChildren();
    rows.forEach((rule,i)=>{
      const row=doc.createElement("div");
      const heading=doc.createElement("strong");heading.textContent="Regel "+(i+1);row.append(heading);
      field(row,"Aktiv","input",rule.enabled,v=>rule.enabled=v,{type:"checkbox"});
      field(row,"HA-entitet","input",rule.entityId,v=>rule.entityId=v.trim(),{placeholder:"binary_sensor.dor",maxLength:255});
      field(row,"Fra tilstand (valgfri)","input",rule.fromState??"",v=>rule.fromState=v.trim(),{maxLength:255});
      field(row,"Til tilstand","input",rule.toState,v=>rule.toState=v.trim(),{placeholder:"on",maxLength:255});
      field(row,"LiveBoard","select",rule.boardId,v=>rule.boardId=v);
      field(row,"Sekunder","input",rule.holdMs/1000,v=>rule.holdMs=v===""?NaN:Math.round(Number(v)*1000),{type:"number",min:"1",max:"3600",step:"0.001"});
      field(row,"Prioritet","input",rule.priority,v=>rule.priority=v===""?NaN:Number(v),{type:"number",min:"-100",max:"100",step:"1"});
      row.append(button("Fjern regel "+(i+1),()=>{dirty=true;rows.splice(i,1);render();}));body.append(row);
    });
    const add=button("Tilføj hændelsesregel",()=>{
      dirty=true;
      rows.push({id:"evt_"+Date.now().toString(36)+"_"+(++serial),enabled:false,entityId:"",
        toState:"on",boardId:boards[0]?.id||"",priority:0,holdMs:15000});
      render();
    });
    add.disabled=!boards.length||rows.length>=256;
    const discard=button("Kassér regeludkast",()=>{
      dirty=false;rows=copy(saved);status.textContent="Udkast kasseret.";
      if(latest){const next=latest;signature="";refresh(...next);}else render();
    });
    const submit=button("Gem hændelsesregler",async()=>{
      if(busy||blocked()||!dirty)return;
      let req;
      try{req=eventRuleRequest(device,rows,revision,saved.map(row=>row.id));}catch(error){status.textContent=error.message;return;}
      if(req.rules.some(rule=>!boards.some(board=>board.id===rule.boardId))){
        status.textContent="Vælg et tilgængeligt LiveBoard til alle regler.";return;
      }
      busy=true;element.disabled=true;
      try{
        const result=await save(req);
        if(!Number.isSafeInteger(result?._revision)||!Array.isArray(result.event_rules?.[req.device]))
          throw Error("Gemning kunne ikke bekræftes. Genåbn Studio.");
        const next=queued;queued=null;
        busy=false;dirty=false;signature="";
        refresh(req.device,result,boards);
        if(next&&next[0]!==req.device)refresh(...next);
        status.textContent="Hændelsesregler gemt.";
      }catch(error){status.textContent=error?.message||"Gemning mislykkedes. Udkastet er bevaret.";}
      finally{busy=false;element.disabled=false;if(queued){const next=queued;queued=null;refresh(...next);}}
    });
    body.append(add,discard,submit);
  }
  function refresh(next,config,choices){
    if(busy){queued=[next,config,choices];return;}
    element.hidden=!next;
    if(!next)return;
    const nextSignature=JSON.stringify([next,config._revision,choices]);
    if(nextSignature===signature)return;
    if(next===device&&dirty){
      latest=[next,config,choices];
      if(config._revision!==revision)status.textContent="Konfigurationen er ændret. Kassér udkastet for at hente den nye version.";
      return;
    }
    latest=null;dirty=false;device=next;revision=config._revision??0;boards=choices;signature=nextSignature;
    saved=copy(Array.isArray(config.event_rules?.[next])?config.event_rules[next]:[]);rows=copy(saved);
    status.textContent="";render();
  }
  return {element,refresh};
}
