import {el,button} from "./wall-utils.js?v=0.1.81";

function adminControls(board,refresh){
  const details=el("details"),body=el("div"),status=el("p");
  const admin=()=>board._hass.user?.is_admin===true&&!board.previewMode&&!board.studioRequested;
  const call=(type,params={})=>board._hass.callWS({type:"tiny_liveboard/"+type,...params});
  status.setAttribute("role","status");
  details.append(el("summary","Kommunikation · vælg skærme"),body,status);
  let generation=0;
  details.ontoggle=async()=>{
    const token=++generation;
    body.replaceChildren();status.textContent="";
    if(!details.open||!admin())return;
    status.textContent="Henter skærme…";
    try{
      const [settings,rows]=await Promise.all([call("news_communication_settings"),call("client_list")]);
      if(token!==generation||!admin()||!details.isConnected)return;
      const source=el("select");
      source.setAttribute("aria-label","Sensor for driftsmelding");
      source.append(new Option("Slå kommunikation fra",""));
      const ids=Object.keys(board._hass.states).filter(id=>/^sensor\.[a-z0-9_]+$/.test(id)).sort();
      if(settings.source&&!ids.includes(settings.source))source.append(new Option("Utilgængelig sensor",settings.source));
      for(const id of ids)source.append(new Option((board._hass.states[id].attributes?.friendly_name||id)+" · "+id,id));
      source.value=settings.source;
      const group=el("fieldset");
      group.append(el("legend","Vis på disse registrerede skærme"));
      const choices=rows.map(row=>{
        const label=el("label"),check=el("input");
        check.type="checkbox";check.checked=settings.devices.includes(row.device);
        label.style.display="block";
        label.append(check,document.createTextNode(" "+(row.name||"Skærm")+" · "+row.device.slice(-6)+(row.online?"":" (offline)")));
        group.append(label);
        return {device:row.device,check};
      });
      if(!choices.length)group.append(el("p","Ingen registrerede skærme."));
      source.onchange=()=>{group.disabled=!source.value};
      source.onchange();
      const save=button("Gem skærmvalg",async()=>{
        if(!admin()||save.disabled)return;
        const devices=source.value?choices.filter(c=>c.check.checked).map(c=>c.device):[];
        if(source.value&&!devices.length){status.textContent="Vælg mindst én skærm.";return}
        save.disabled=source.disabled=group.disabled=true;
        try{
          const result=await call("news_communication_save",{revision:settings.revision,source:source.value,devices});
          if(!details.isConnected||token!==generation)return;
          settings.revision=result.revision;
          for(const row of choices)row.check.checked=result.devices.includes(row.device);
          status.textContent=result.devices.length?"Gemt på "+result.devices.length+" skærm(e).":"Kommunikation slået fra.";
          refresh();
        }catch(error){status.textContent=error?.code==="conflict"?"Skærmvalget er ændret. Luk og åbn indstillingerne igen.":"Skærmvalget kunne ikke gemmes."}
        finally{save.disabled=source.disabled=false;source.onchange()}
      });
      body.append(el("p","Vis én aktuel HA-sensor i nyhedscenteret på de valgte skærme. Gælder på tværs af tilladte LiveBoards."),source,group,save);
      status.textContent="";
    }catch{if(token===generation)status.textContent="Skærmvalget kunne ikke hentes."}
  };
  return details;
}

export function mountCommunication(root,board){
  if(board.previewMode||board.studioRequested||!board.panelView)return;
  const panel=el("section","","wall-panel"),dialog=root.closest("dialog");
  panel.setAttribute("role","status");panel.hidden=true;
  const profile=board.activeProfile||"",connection=board.displayConnection;
  const device=board.registeredDeviceId,owner=board._hass.user?.id;
  let generation=0,expiry=0,next=0;
  const eligible=()=>board.isConnected&&root.isConnected&&dialog?.open&&!document.hidden&&
    owner&&board._hass.user?.id===owner&&device&&device===board.registeredDeviceId&&
    board.displayConnection===connection&&connection?.device===device&&connection.stop&&
    connection.editing===false&&!connection.closed&&!connection.superseded&&!connection.profileSwitch&&
    connection.connection===board._hass.connection&&connection.connection?.connected!==false&&
    (board.activeProfile||"")===profile;
  const clear=()=>{generation++;panel.hidden=true;panel.replaceChildren()};
  async function refresh(){
    if(!eligible()){clear();return}
    const token=++generation;
    next=Date.now()+10000;
    try{
      const data=await board._hass.callWS({type:"tiny_liveboard/news_communication",device,profile});
      if(generation!==token)return;
      if(!eligible()||!data?.message&&!data?.unavailable){clear();return}
      panel.replaceChildren(el("strong",data.label||"Driftsmelding"),el("p",data.message||"Meldingen er utilgængelig."));
      panel.hidden=false;expiry=Date.now()+15000;
    }catch{if(generation===token)clear()}
  }
  const admin=board._hass.user?.is_admin?adminControls(board,()=>{clear();void refresh()}):null;
  root.append(panel);
  if(admin)root.append(admin);
  function cleanup(){
    clearInterval(timer);clear();document.removeEventListener("visibilitychange",update);
    connection?.connection?.removeEventListener("disconnected",clear);
  }
  function update(){
    if(!root.isConnected||!dialog?.open){cleanup();return}
    if(admin&&(!board._hass.user?.is_admin||board._hass.user.id!==owner))admin.remove();
    if(!eligible()){clear();next=0;return}
    if(!panel.hidden&&Date.now()>=expiry)clear();
    if(Date.now()>=next)void refresh();
  }
  const timer=setInterval(update,1000);
  document.addEventListener("visibilitychange",update);
  connection?.connection?.addEventListener("disconnected",clear);
  dialog?.addEventListener("close",cleanup,{once:true});
  update();
}
