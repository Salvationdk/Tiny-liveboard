export const selftestUIBuild = "tlb-ui-20261221-01";

export function screenEvidence(userAgent) {
  const match=/(?:Chrome|Chromium)\/(\d{1,3})(?:\.|\s|$)/.exec(userAgent);
  return {
    ...(match&&Number(match[1])>0?{chromium_major:Number(match[1])}:{}),
    webview:/;\s*wv\)/.test(userAgent),
  };
}

const labels={
  waiting:"Venter på frisk kvittering fra målskærmen.",
  not_registered:"Den valgte skærm er ikke registreret.",
  target_offline:"Målskærmen er offline eller kunne ikke modtage testen.",
  target_not_allowed:"Målskærmen har ikke længere adgang til profilen.",
  no_fresh_ack:"Ingen frisk kvittering. Kontrollér forbindelse og installeret version.",
  missing_build:"En af brugerfladerne kunne ikke identificeres.",
  different_build:"Telefonen, skærmen og serveren bruger ikke samme selvtest-build.",
  fresh_target_ack:"Den valgte skærm svarede fra den forventede build. Fysisk billedkvalitet er ikke testet.",
  not_observed:"Der er endnu ikke et måleresultat.",
  user_observation:"Noteret som din observation, ikke en automatisk måling.",
  perform_switch:"Venter på et fjernskift og den valgte skærms kvittering.",
  connection_required:"Kør en bestået forbindelsestest på den aktuelle skærm først.",
  no_switch_observed:"Der blev ikke sendt et fjernskift til den valgte skærm inden for tre minutter.",
  switch_not_confirmed:"Skiftet blev sendt, men skærmen kvitterede ikke inden fristen.",
  switch_confirmed:"Den valgte skærm kvitterede for den nye tavle.",
  cancelled:"Den guidede test blev afbrudt.",
  archive_unreadable:"Arkivets indhold kunne ikke læses.",
  archive_disabled:"Ingen gyldige rullende arkiver er konfigureret.",
  two_archives_required:"To forskellige kameraarkiver skal være aktive for denne prøve.",
  no_finalized_evidence:"Der er endnu ingen færdige segmenter med målt varighed.",
  insufficient_coverage:"Optagelserne dækker ikke det seneste døgn inden for prøvens grænser. Se tid og største hul pr. kamera.",
  measured_coverage:"Begge arkiver dækker det seneste døgn inden for prøvens grænser.",
};

const states={pending:"Afventer",passed:"Bestået",failed:"Fejlet",blocked:"Blokeret",
  not_tested:"Ikke testet",manual_required:"Kræver manuel kontrol"};
const methods={automatic:"Automatisk",guided:"Vejledt handling med kvittering",manual:"Din observation"};

export function screenSelftest(callWS, selectedTarget) {
  const panel=document.createElement("details");
  const summary=document.createElement("summary");
  summary.textContent="Selvtest";
  const help=document.createElement("p");
  help.textContent="Vælg en registreret målskærm ovenfor, og start forbindelsestesten uden at ændre tavlen. Fortsæt derefter med listen nedenfor. Rapporten kan hentes her i 30 minutter, mens Home Assistant kører.";
  const status=document.createElement("output");
  status.setAttribute("role","status");
  const button=(title,fn)=>{
    const el=document.createElement("button");
    el.type="button";el.textContent=title;el.addEventListener("click",fn);return el;
  };
  const checklist=document.createElement("section");
  checklist.setAttribute("aria-label","Fysisk tjekliste");
  const reportText=document.createElement("textarea");
  reportText.readOnly=true;reportText.rows=8;reportText.hidden=true;
  reportText.setAttribute("aria-label","Selvtestrapport til kopiering");
  let report=null,timer,busy=false,view;
  function render(rows){
    const signature=JSON.stringify([!!report,rows]);
    if(signature===view)return;
    view=signature;
    checklist.replaceChildren();
    if(!Array.isArray(rows))return;
    const groups=new Map();
    for(const row of rows){
      if(!groups.has(row.group)){
        const block=document.createElement("section"),title=document.createElement("h3");
        title.textContent=row.group;block.append(title);checklist.append(block);groups.set(row.group,block);
      }
      const entry=document.createElement("details"),heading=document.createElement("summary");
      heading.textContent=row.title+" · "+(states[row.status]||"Ikke testet");
      const action=document.createElement("p");
      action.textContent=(methods[row.method]||"")+" · "+row.action;
      const evidence=document.createElement("p");
      evidence.textContent=labels[row.reason]||"Ingen sikker status.";
      entry.append(heading,action,evidence);
      if(row.at_utc){
        const date=document.createElement("small");
        date.textContent=new Date(row.at_utc*1000).toLocaleString("da-DK");entry.append(date);
      }
      if(row.id==="remote_switch"){
        entry.open=row.status==="pending";
        const pending=row.status==="pending";
        entry.append(button(pending?"Afbryd fjernskiftprøven":"Klargør fjernskiftprøve",
          ()=>void load(false,{type:"tiny_liveboard/selftest_guided",action:pending?"cancel":"start"})));
      }else if(row.id==="camera_archive"){
        entry.append(button("Mål døgnarkiv",()=>void load(false,{type:"tiny_liveboard/selftest_camera"})));
        if(Array.isArray(row.slots)&&row.slots.length){
          const list=document.createElement("ul");
          for(const slot of row.slots){
            const item=document.createElement("li");
            item.textContent="Kamera "+slot.slot+": "+Math.floor(slot.coverage_seconds/60)+
              " min optaget, største hul "+slot.max_gap_seconds+" sek.";
            list.append(item);
          }
          if(row.slots[0].shared_quota_bytes>0){
            const item=document.createElement("li");
            item.textContent="Fælles arkiv: "+(row.slots[0].archive_bytes/1024**3).toFixed(2)+" af "+
              (row.slots[0].shared_quota_bytes/1024**3).toFixed(2)+" GiB. Tallet angiver ikke årsagen til eventuelle huller.";
            list.append(item);
          }
          entry.append(list);entry.open=true;
        }
      }else if(row.method==="manual"){
        const controls=document.createElement("div");
        controls.setAttribute("role","group");
        controls.setAttribute("aria-label",row.title);
        for(const [result,title] of [["passed","Virker"],["failed","Virker ikke"],["blocked","Kan ikke prøve"],["not_tested","Nulstil"]]){
          controls.append(button(title,()=>void load(false,{type:"tiny_liveboard/selftest_manual",check:row.id,result})));
        }
        entry.append(controls);
      }
      if(!report)for(const button of entry.querySelectorAll("button"))button.disabled=true;
      groups.get(row.group).append(entry);
    }
  }
  async function load(start=false,request=null){
    if(busy)return;
    const target=start?selectedTarget():null;
    clearTimeout(timer);
    if(start&&!target){
      status.textContent="Vælg en registreret målskærm før du starter.";return;
    }
    busy=true;run.disabled=true;refresh.disabled=true;download.disabled=true;showReport.disabled=true;
    if(start)status.textContent="Starter forbindelsestest…";
    try{
      report=await callWS(request||(start?{type:"tiny_liveboard/selftest_start",device:target,ui_build:selftestUIBuild}
        :{type:"tiny_liveboard/selftest_status"}));
      const result=states[report?.status];
      const rows=report?.checks??(!report?await callWS({type:"tiny_liveboard/selftest_catalog"}):null);
      render(rows);
      status.textContent=result?result+" · "+(labels[report.reason]||"Ingen sikker status.")
        :"Ingen aktuel selvtestrapport.";
      if((report?.status==="pending"||report?.checks?.some(row=>row.status==="pending"))&&panel.open&&panel.isConnected)
        timer=setTimeout(()=>{if(panel.open&&panel.isConnected)void load()},900);
    }catch{
      report=null;render(null);
      status.textContent="Selvtesten kunne ikke hentes. Kontrollér Home Assistant-forbindelsen og versionen.";
    }finally{
      busy=false;run.disabled=false;refresh.disabled=false;
      download.disabled=showReport.disabled=!report||report.status==="pending";
      reportText.value=report?JSON.stringify(report,null,2):"";
      if(!report)reportText.hidden=true;
    }
  }
  const run=button("Test forbindelsen til målskærmen",()=>void load(true));
  const refresh=button("Hent seneste selvtest",()=>void load());
  const download=button("Hent selvtestrapport",()=>{
    if(!report||report.status==="pending")return;
    const blob=new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),link=document.createElement("a");
    link.href=url;link.download="tiny-liveboard-selvtest.json";link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  const showReport=button("Vis rapport til kopiering",()=>{
    if(!report)return;
    reportText.hidden=false;reportText.focus();reportText.select();
  });
  download.disabled=showReport.disabled=true;
  panel.addEventListener("toggle",()=>{
    if(panel.open){void load()}else{clearTimeout(timer)}
  });
  panel.append(summary,help,run,refresh,download,showReport,status,reportText,checklist);
  return panel;
}
