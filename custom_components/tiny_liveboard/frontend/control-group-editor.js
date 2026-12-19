const key = /^[a-f0-9]{32}$/;

export function groupSnapshot(value) {
  if (!Number.isSafeInteger(value?.revision) || value.revision < 0 ||
      !Array.isArray(value.groups) || value.groups.length > 32) throw Error("invalid_response");
  const ids = new Set();
  for (const row of value.groups) {
    if (typeof row?.id !== "string" || !key.test(row.id) || ids.has(row.id) ||
        typeof row.name !== "string" || !row.name.trim() || Array.from(row.name).length > 64 ||
        !Array.isArray(row.members) || !row.members.length || row.members.length > 16 ||
        row.members.some(id => typeof id !== "string" || !key.test(id)) ||
        new Set(row.members).size !== row.members.length) throw Error("invalid_response");
    ids.add(row.id);
  }
  return value;
}

export function controlGroupEditor({doc, callWS, active}) {
  const make = (tag, text="") => Object.assign(doc.createElement(tag), {textContent:text});
  const button = text => Object.assign(make("button",text), {type:"button"});
  const label = (text,input) => {
    const node=make("label",text);
    node.style.display="block";
    node.append(input);
    return node;
  };
  const option = (id,text) => Object.assign(make("option",text), {value:id});
  const root = make("section"), toggle = button("Skærmgrupper"), body = make("div");
  const group = make("select"), name = make("input"), members = make("fieldset");
  const refresh = button("Genindlæs grupper"), save = button("Gem gruppe"), remove = button("Slet gruppe");
  const confirm = button("Bekræft sletning"), cancelConfirm = button("Behold gruppe");
  const status = make("p");
  root.setAttribute("aria-label","Skærmgrupper");
  toggle.setAttribute("aria-expanded","false");
  status.setAttribute("role","status");
  group.style.width=name.style.width="100%";
  members.style.minWidth="0";
  members.style.overflowWrap="anywhere";
  name.type="text";
  body.hidden=true;
  body.append(label("Vælg gruppe",group),label("Gruppenavn",name),members,
    save,remove,confirm,cancelConfirm,refresh,status);
  root.append(toggle,body);

  let saved=null, screens=new Map(), checks=[], pending=false, confirming=false, cancel, generation=0;
  const valid = () => !body.hidden && active();
  const current = () => saved?.groups.find(row => row.id===group.value);
  const selected = () => checks.filter(c => c.input.checked).map(c => c.id);
  function render() {
    const off = pending || !saved;
    group.disabled = name.disabled = off || confirming;
    members.disabled = off || confirming;
    refresh.disabled = pending;
    const picked=selected(), editing=current();
    const available=picked.every(id=>screens.has(id));
    const proposed=name.value.trim();
    const unique=!saved?.groups.some(row=>row.id!==editing?.id && row.name.toLowerCase()===proposed.toLowerCase());
    const unchanged=editing && editing.name===proposed && picked.length===editing.members.length &&
      picked.every(id=>editing.members.includes(id));
    save.disabled=off || confirming || (!editing && saved.groups.length>=32) ||
      !proposed || Array.from(proposed).length>64 || !picked.length || picked.length>16 ||
      !available || !unique || !!unchanged;
    remove.disabled=off || !editing;
    remove.hidden=confirming;
    confirm.hidden=cancelConfirm.hidden=!confirming;
    confirm.disabled=off || !editing;
  }
  function showForm() {
    const row=current();
    name.value=row?.name || "";
    const known=Array.from(screens);
    for(const id of row?.members || []) if(!screens.has(id)) known.push([id,null]);
    members.replaceChildren(make("legend","Medlemmer (1–16 registrerede skærme)"));
    checks=known.map(([id,screen])=>{
      const input=make("input");
      input.type="checkbox";
      input.checked=row?.members.includes(id)===true;
      input.onchange=render;
      const title=screen ? screen.name+(screen.online?"":" · Offline") : id+" · Ikke registreret (fjern for at gemme)";
      const item=label("",input);
      item.append(make("span"," "+title));
      members.append(item);
      return {id,input};
    });
    confirming=false;
    render();
  }
  function apply(view, id) {
    saved=view;
    group.replaceChildren(option("","Ny gruppe"));
    for(const row of view?.groups || []) group.append(option(row.id,row.name));
    group.value=view?.groups.some(row=>row.id===id) ? id : "";
    showForm();
  }
  function request(action,data={}) {
    return Promise.resolve().then(()=>{
      if(!valid()) throw Error("closed");
      return callWS({type:"tiny_liveboard/"+action,...data});
    });
  }
  // The dialog may close, lose the current admin, or enter Live Remote mid-request.
  // Stop waiting and never replay a write whose result is unknown.
  async function run(operation) {
    if(!valid() || pending) return;
    pending=true;
    const epoch=++generation;
    const currentRun=()=>valid() && generation===epoch;
    render();
    let timer;
    try {
      await Promise.race([
        new Promise((_,reject)=>{
          cancel=()=>reject(Error("closed"));
          timer=setTimeout(()=>reject(Error("timeout")),5000);
        }),
        operation(currentRun)
      ]);
    } catch {
      if(currentRun()){
        screens.clear();
        apply(null);
        status.textContent="Resultatet kunne ikke bekræftes. Genindlæs grupper før et nyt forsøg.";
      }
    } finally {
      clearTimeout(timer);
      ++generation;
      cancel=null;
      pending=false;
      if(valid())render();
    }
  }
  function load() {
    const id=group.value;
    status.textContent="Henter grupper og registrerede skærme…";
    return run(async currentRun=>{
      const [raw,rows]=await Promise.all([request("control_groups"),request("control_snapshot")]);
      if(!currentRun()) return;
      const view=groupSnapshot(raw);
      if(!Array.isArray(rows)) throw Error("invalid_response");
      const next=new Map(), seen=new Set();
      for(const row of rows){
        if(typeof row?.device!=="string" || !key.test(row.device))continue;
        if(seen.has(row.device)){next.delete(row.device);continue;}
        seen.add(row.device);
        next.set(row.device,{name:typeof row.name==="string" && row.name || row.device,online:row.online===true});
      }
      screens=next;
      apply(view,id);
      status.textContent=screens.size ? "" : "Ingen registrerede skærme fundet.";
    });
  }
  function write(deleting) {
    if(!valid() || pending || (deleting ? !confirming || confirm.disabled : save.disabled))return;
    const old=current(), revision=saved.revision, proposed=name.value.trim(), picked=selected();
    const data={revision,...(old ? {group_id:old.id} : {}),...(deleting ? {} : {name:proposed,members:picked})};
    status.textContent=deleting ? "Fjerner gruppe…" : "Gemmer gruppe…";
    return run(async currentRun=>{
      const raw=await request(deleting ? "control_group_remove" : "control_group_save",data);
      if(!currentRun())return;
      const view=groupSnapshot(raw);
      const changed=view.groups.find(row=>(!old || row.id===old.id) &&
        row.name===proposed && row.members.length===picked.length && row.members.every(id=>picked.includes(id)));
      if(view.revision!==revision+1 || (deleting ? view.groups.some(row=>row.id===old.id) : !changed))
        throw Error("invalid_response");
      apply(view, deleting ? "" : changed.id);
      status.textContent=deleting ? "Gruppen er fjernet. Ingen skærme er slettet." : "Gruppen er gemt. Ingen skærme har skiftet LiveBoard.";
    });
  }
  function reset(){
    ++generation;
    cancel?.();
    body.hidden=true;
    toggle.setAttribute("aria-expanded","false");
    screens.clear();
    apply(null);
    status.textContent="";
  }
  group.onchange=()=>{status.textContent="";showForm();};
  name.oninput=render;
  toggle.onclick=()=>{
    if(!active() || pending)return;
    if(!body.hidden){reset();return;}
    body.hidden=false;
    toggle.setAttribute("aria-expanded","true");
    return load();
  };
  refresh.onclick=()=>{if(valid()&&!pending)return load();};
  save.onclick=()=>write(false);
  remove.onclick=()=>{if(valid()&&!remove.disabled){confirming=true;render();}};
  cancelConfirm.onclick=()=>{confirming=false;render();};
  confirm.onclick=()=>write(true);
  apply(null);
  return {root,reset};
}
