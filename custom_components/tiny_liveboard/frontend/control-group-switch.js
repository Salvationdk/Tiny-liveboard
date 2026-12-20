import {planGroupSwitch} from "./control-groups.js?v=0.1.78";
import {groupSnapshot} from "./control-group-editor.js?v=0.1.78";

const blockedCodes = new Set(["offline","conflict","unauthorized","busy","not_found","not_previewed"]);
const labels = new Map([
  ["ready","Klar til skift"],["unknown_device","Ikke registreret"],["offline","Offline"],
  ["locked_or_unknown","Optaget eller i Live Remote"],["board_not_allowed","Ingen adgang til LiveBoardet"],
  ["unknown_profile","Profilen er ukendt"],["local","Studio er åbent på skærmen"],
  ["conflict","Profilen er ændret"],["unauthorized","Adgangen er ændret"],
  ["busy","Optaget eller i Live Remote"],["not_found","Ikke længere registreret"],
  ["applied","Skift bekræftet"],["requested","Sendt · afventer skærmen"],
  ["timeout","Skift ikke bekræftet"],["not_previewed","Ikke valgt til skift"],
  ["not_checked","Ikke sendt"]
]);

// Accept exactly one result per saved member and a distinct request ID for each dispatched target.
export function groupAcknowledgements(reply, object, groupMembers) {
  if(reply?.group_id!==object.group_id || reply.revision!==object.revision ||
      reply.board_id!==object.board_id || !Array.isArray(reply.results) ||
      reply.results.length!==groupMembers.length) throw Error("invalid_response");
  const expected=new Set(Object.keys(object.expected_profiles));
  const pending=new Set(groupMembers), ids=new Set();
  for(const row of reply.results){
    if(!pending.delete(row?.device)) throw Error("invalid_response");
    if(row.status==="requested"){
      if(!expected.has(row.device) || typeof row.request_id!=="string" ||
          !row.request_id.trim() || ids.has(row.request_id)) throw Error("invalid_response");
      ids.add(row.request_id);
    }else if(row.status!=="blocked" || !blockedCodes.has(row.reason) ||
        (expected.has(row.device) ? row.reason==="not_previewed" : row.reason!=="not_previewed")){
      throw Error("invalid_response");
    }
  }
  return reply.results;
}

export function previewGroupRows(memberIds, boardId, devices, localDevice, previous) {
  const {targets,blocked}=planGroupSwitch(memberIds,boardId,devices);
  const targetById=new Map(targets.map(row=>[row.device,row]));
  const blockedById=new Map(blocked.map(row=>[row.device,row.reason]));
  return memberIds.map(device=>{
    const row=targetById.get(device);
    const old=previous?.find(item=>item.device===device);
    const reason=device===localDevice?"local":
      (previous && old?.state!=="ready" ? old?.state || "not_previewed" :
        blockedById.get(device) || (!row ? "unknown_device" :
          old && row.expected_profile!==old.profile ? "conflict" : null));
    const deviceRow=devices.find(item=>item?.device===device);
    return {device,name:typeof deviceRow?.name==="string" && deviceRow.name || old?.name || device,
      state:reason || "ready", ...(reason ? {} : {profile:row.expected_profile})};
  });
}

export function groupDispatchStudio({doc, callWS, active, boards, localDevice,
  otherSwitching=()=>false, onBusy, now=()=>performance.now()}) {
  const make=(tag,text="")=>Object.assign(doc.createElement(tag),{textContent:text});
  const button=text=>Object.assign(make("button",text),{type:"button"});
  const option=(value,text)=>Object.assign(make("option",text),{value});
  const label=(title,select)=>{
    const node=make("label",title);node.style.display="block";select.style.width="100%";node.append(select);return node;
  };
  const root=make("section"), toggle=button("Skift skærmgruppe"), body=make("div");
  const group=make("select"), board=make("select"), review=button("Forhåndskontrollér");
  const send=button("Skift gruppens LiveBoard"), reload=button("Genindlæs gruppevalg");
  const status=make("p"), list=make("ul");
  root.setAttribute("aria-label","Fælles skærmskift");
  toggle.setAttribute("aria-expanded","false");
  status.setAttribute("role","status");
  list.style.overflowWrap="anywhere";
  list.setAttribute("aria-label","Status pr. skærm");
  body.hidden=true;
  body.append(label("Skærmgruppe",group),label("Gruppens LiveBoard",board),review,send,reload,status,list);
  root.append(toggle,body);

  let available=null, approved=null, running=null, overrides=[];
  const valid=()=>!body.hidden && active();
  const current=token=>valid() && running===token;
  const hasBoard=id=>!!id && Array.from(boards()).some(item=>item.id===id);
  function paint() {
    const wait=!!running || otherSwitching();
    group.disabled=board.disabled=wait || !available;
    reload.disabled=wait;
    review.disabled=wait || !available?.groups.some(row=>row.id===group.value) || !hasBoard(board.value);
    send.disabled=wait || !approved?.rows.some(row=>row.state==="ready");
    list.replaceChildren(...overrides.map(r=>make("li",r.name+" · "+(labels.get(r.state)||"Kunne ikke gennemføres"))));
  }
  function options(view) {
    available=view;
    group.replaceChildren(option("","Vælg skærmgruppe"),...(view?.groups || []).map(r=>option(r.id,r.name)));
    board.replaceChildren(option("","Vælg LiveBoard"),...Array.from(boards()).filter(r=>r.id).map(r=>option(r.id,r.title)));
    group.value=board.value="";
  }
  function abort(){
    const token=running;
    running=null;
    for(const cancel of token?.waiting || [])cancel();
    if(token)onBusy?.();
  }
  function reset(){
    body.hidden=true;
    toggle.setAttribute("aria-expanded","false");
    abort();
    available=approved=null;
    overrides=[];
    status.textContent="";
    paint();
  }
  function wait(token,ms,fn){
    return new Promise((resolve,reject)=>{
      if(!current(token))return reject(Error("closed"));
      const stop=()=>finish(reject,Error("closed"));
      const finish=(callback,value)=>{clearTimeout(timer);token.waiting.delete(stop);callback(value);};
      const timer=setTimeout(()=>fn?finish(reject,Error("timeout")):finish(resolve),ms);
      token.waiting.add(stop);
      if(fn)Promise.resolve().then(()=>{
        if(!current(token))throw Error("closed");
        return fn();
      }).then(value=>finish(resolve,value),error=>finish(reject,error));
    });
  }
  const ws=(token, action, data={}, ms=5000)=>wait(token,ms,()=>callWS({type:"tiny_liveboard/"+action,...data}));
  const readGroups=async token=>groupSnapshot(await ws(token,"control_groups"));
  async function fresh(token){
    const [view,rows]=await Promise.all([readGroups(token),ws(token,"control_snapshot")]);
    if(!Array.isArray(rows))throw Error("invalid_response");
    return [view,rows];
  }
  async function run(fn){
    if(!valid() || running || otherSwitching())return;
    const token={waiting:new Set(),sent:false};
    running=token;onBusy?.();paint();
    try { await fn(token); }
    catch {
      if(!current(token))return;
      if(token.sent){
        overrides=overrides.map(row=>row.state==="ready"||row.state==="requested"?{...row,state:"timeout"}:row);
        status.textContent="Ikke alle skift kunne bekræftes. Kontrollér status før et nyt forsøg.";
      }else{
        options(null);overrides=[];
        status.textContent="Intet sendt. Hent et nyt gruppevalg og kontrollér igen.";
      }
      approved=null;
    }finally{
      if(running===token){abort();if(valid())paint();}
    }
  }
  function load(){
    return run(async token=>{
      approved=null;overrides=[];options(null);paint();
      status.textContent="Henter skærmgrupper…";
      const view=await readGroups(token);
      if(!current(token))return;
      options(view);
      status.textContent=view.groups.length?"Vælg en gruppe og et LiveBoard.":"Opret først en gruppe under Skærmgrupper.";
    });
  }
  function clear(){
    approved=null;overrides=[];status.textContent="";paint();
  }
  group.onchange=board.onchange=clear;
  toggle.onclick=()=>{
    if(!active() || otherSwitching())return;
    if(!body.hidden){reset();return;}
    body.hidden=false;
    toggle.setAttribute("aria-expanded","true");
    return load();
  };
  reload.onclick=load;
  review.onclick=()=>{
    if(review.disabled)return;
    const key=group.value,id=board.value;
    return run(async token=>{
      approved=null;overrides=[];paint();
      status.textContent="Kontrollerer gruppen og skærmene…";
      const [view,rows]=await fresh(token);
      if(!current(token))return;
      const selected=view.groups.find(row=>row.id===key);
      if(!selected || view.revision!==available.revision || !hasBoard(id))throw Error("stale");
      overrides=previewGroupRows(selected.members,id,rows,localDevice);
      approved={id,key,revision:view.revision,members:selected.members,rows:overrides};
      status.textContent=overrides.some(r=>r.state==="ready")?
        "Kun skærme vist som klar kan modtage skiftet.":"Ingen skærme er klar til skift.";
    });
  };
  send.onclick=()=>{
    if(send.disabled)return;
    const draft=approved;
    return run(async token=>{
      approved=null;
      status.textContent="Kontrollerer den viste gruppe igen…";
      const [view,rows]=await fresh(token);
      if(!current(token))return;
      const selected=view.groups.find(r=>r.id===draft.key);
      if(!selected || view.revision!==draft.revision || group.value!==draft.key || board.value!==draft.id ||
          !hasBoard(draft.id) || selected.members.length!==draft.members.length ||
          selected.members.some((m,i)=>m!==draft.members[i]))throw Error("stale");
      overrides=previewGroupRows(draft.members,draft.id,rows,localDevice,draft.rows);
      const dispatchable=overrides.filter(row=>row.state==="ready");
      if(!dispatchable.length){status.textContent="Intet sendt. Ingen af de forhåndskontrollerede skærme er stadig klar.";return;}
      const command={group_id:draft.key,revision:draft.revision,board_id:draft.id,
        expected_profiles:Object.fromEntries(dispatchable.map(row=>[row.device,row.profile]))};
      paint();
      const until=now()+17000;
      token.sent=true;
      const response=await ws(token,"control_group_switch",command);
      if(!current(token))return;
      const replies=groupAcknowledgements(response,command,draft.members);
      const byDevice=new Map(replies.map(r=>[r.device,r]));
      overrides=overrides.map(row=>{
        const reply=byDevice.get(row.device);
        if(row.state!=="ready")return row;
        return {...row,state:reply.status==="requested"?"requested":reply.reason,receipt:reply.request_id};
      });
      status.textContent="Afventer svar fra skærmene. Listen viser svarene hver for sig.";
      paint();
      while(current(token)&&now()<until&&overrides.some(r=>r.state==="requested")){
        await wait(token,Math.min(650,until-now()));
        if(!current(token) || now()>=until)break;
        const updates=await Promise.all(overrides.map(async row=>{
          if(row.state!=="requested")return row;
          try{
            const reply=await ws(token,"control_status",{request_id:row.receipt},Math.min(1000,Math.max(1,until-now())));
            if(!current(token) || now()>=until)return row;
            const match=reply?.device===row.device && reply.request_id===row.receipt &&
              ["applied","timeout","requested"].includes(reply.status);
            return {...row,state:match?reply.status:"timeout"};
          }catch(error){
            return ["not_found","unauthorized"].includes(error?.code)?{...row,state:"timeout"}:row;
          }
        }));
        if(!current(token))return;
        overrides=updates;paint();
      }
      if(!current(token))return;
      overrides=overrides.map(row=>row.state==="requested"?{...row,state:"timeout"}:row);
      status.textContent="Færdig med at tjekke. Se resultatet ud for hver skærm.";
    });
  };
  options(null);paint();
  return {root,reset,paint,get busy(){return !!running;}};
}
