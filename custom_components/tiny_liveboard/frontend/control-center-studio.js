import {createControlActions,switchBlock,controlStatusText} from "./control-center-actions.js?v=0.1.69";
export function controlCenterStudio({callWS,boards,active,doc=document,now=()=>Date.now(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}){
  const actions=createControlActions(callWS), root=doc.createElement("section");
  const make=(tag,text)=>{const el=doc.createElement(tag);el.textContent=text;return el};
  const screen=make("select",""),board=make("select",""),send=make("button","Skift LiveBoard"),refresh=make("button","Hent skærme"),status=make("p","");
  send.type=refresh.type="button";status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  const label=(text,el)=>{const l=make("label",text);l.style.display="block";el.style.width="100%";l.append(el);return l};
  root.append(make("h3","Fjernskift"),label("Skærm",screen),label("LiveBoard",board),send,refresh,status);
  let rows=[],busy=false,closed=false,locked=false,generation=0;
  const valid=token=>!closed&&token===generation&&active();
  const selected=()=>rows.find(r=>r.device===screen.value);
  const option=(value,text)=>{const o=make("option",text);o.value=value;return o};
  function render(){
    const row=selected(),old=board.value;
    board.replaceChildren(option("","Vælg LiveBoard"));
    for(const item of boards())if(row&&Array.isArray(row.allowedBoardIds)&&row.allowedBoardIds.includes(item.id))board.append(option(item.id,item.title));
    board.value=old;
    screen.disabled=board.disabled=refresh.disabled=busy||locked||closed;
    send.disabled=busy||locked||closed||!!switchBlock(row,board.value);
  }
  async function load(token){
    const fresh=await actions.snapshot();
    if(!valid(token))return;
    const old=screen.value;rows=fresh;
    screen.replaceChildren(option("","Vælg skærm"));
    for(const r of rows)screen.append(option(r.device,(r.name||r.device)+(r.online?"":" · Offline")+(r.locked?" · Live Remote":"")));
    screen.value=old;render();
  }
  refresh.onclick=async()=>{
    if(busy||locked||closed||!active())return;
    busy=true;const token=generation;render();
    try{await load(token);if(valid(token))status.textContent="Skærmstatus opdateret."}
    catch{if(valid(token)){rows=[];status.textContent="Skærmstatus kunne ikke hentes."}}
    finally{busy=false;if(valid(token))render()}
  };
  screen.onchange=()=>{board.value="";render()};board.onchange=render;
  send.onclick=async()=>{
    const row=selected(),id=board.value;
    if(busy||locked||closed||!active()||switchBlock(row,id))return;
    busy=true;const token=generation;render();
    try{
      await actions.request(row,id);
      if(!valid(token))return;
      status.textContent=controlStatusText("requested");
      const deadline=now()+17000;
      let terminal=false;
      while(valid(token)&&now()<deadline){
        await wait(500);if(!valid(token))return;
        let result;
        try{result=await actions.status()}catch{continue}
        if(!valid(token))return;
        if(result.status!=="requested"){status.textContent=controlStatusText(result.status);terminal=true;break}
      }
      if(!valid(token))return;
      if(!terminal){status.textContent=controlStatusText("timeout");actions.abandon()}
      await load(token);
    }catch{if(valid(token)){status.textContent="Fjernskift afvist eller ikke bekræftet. Opdatér skærmstatus.";rows=[]}}
    finally{busy=false;if(valid(token))render()}
  };
  render();
  return {root,refresh:()=>refresh.onclick(),setLocked(value){locked=!!value;render()},dispose(){closed=true;generation++;render()}};
}
