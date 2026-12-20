export const selftestUIBuild = "tlb-ui-20261220-01";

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
};

export function screenSelftest(callWS, selectedTarget) {
  const panel=document.createElement("details");
  const summary=document.createElement("summary");
  summary.textContent="Selvtest";
  const help=document.createElement("p");
  help.textContent="Vælg en registreret målskærm ovenfor. Selvtesten afprøver forbindelsen uden at ændre tavlen. Rapporten kan hentes her i 30 minutter, mens Home Assistant kører.";
  const status=document.createElement("output");
  status.setAttribute("role","status");
  const button=(title,fn)=>{
    const el=document.createElement("button");
    el.type="button";el.textContent=title;el.addEventListener("click",fn);return el;
  };
  let report=null,timer,busy=false;
  async function load(start=false){
    if(busy)return;
    const target=start?selectedTarget():null;
    clearTimeout(timer);
    if(start&&!target){
      status.textContent="Vælg en registreret målskærm før du starter.";return;
    }
    busy=true;run.disabled=true;refresh.disabled=true;download.disabled=true;
    if(start)status.textContent="Starter forbindelsestest…";
    try{
      report=await callWS(start?{type:"tiny_liveboard/selftest_start",device:target,ui_build:selftestUIBuild}
        :{type:"tiny_liveboard/selftest_status"});
      const result={pending:"Afventer",passed:"Bestået",blocked:"Blokeret"}[report?.status];
      status.textContent=result?result+" · "+(labels[report.reason]||"Ingen sikker status.")
        :"Ingen aktuel selvtestrapport.";
      if(report?.status==="pending"&&panel.open&&panel.isConnected)
        timer=setTimeout(()=>{if(panel.open&&panel.isConnected)void load()},900);
    }catch{
      report=null;
      status.textContent="Selvtesten kunne ikke hentes. Kontrollér Home Assistant-forbindelsen og versionen.";
    }finally{
      busy=false;run.disabled=false;refresh.disabled=false;
      download.disabled=!report||report.status==="pending";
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
  download.disabled=true;
  panel.addEventListener("toggle",()=>{
    if(panel.open){void load()}else{clearTimeout(timer)}
  });
  panel.append(summary,help,run,refresh,download,status);
  return panel;
}
