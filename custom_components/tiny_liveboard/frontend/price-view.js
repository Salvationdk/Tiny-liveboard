import {cachedRequest} from "./request-cache.js?v=0.1.54";
import {el,n,money,number,validState,dataRows,timeText,dateText,dayKey} from "./wall-utils.js?v=0.1.54";
import {chart} from "./wall-chart.js?v=0.1.54";
export function priceContext(board,widget,now=Date.now()) {
  return JSON.stringify([board._hass.user?.id||"",board.newsProfileName(),widget.priceRegion||"auto",Math.floor(now/900000)]);
}
export function priceContent(root,board,widget,detail) {
  const region=widget.priceRegion||"auto",profile=board.newsProfileName(),user=board._hass.user?.id;
  const zone=board._hass.config?.time_zone||"UTC";
  root.priceCleanup?.();
  let generation=0,closed=false,timer,mounted;
  const cleanup=()=>{closed=true;clearInterval(timer)};
  root.priceCleanup=cleanup;
  const present=()=>root.isConnected&&mounted?.parentNode===root;
  const sameContext=()=>profile===board.newsProfileName()&&user===board._hass.user?.id;
  function refresh(){
  if(closed)return;
  const current=++generation;
  if(!sameContext()){mounted=el("p","Profilen er ændret. Åbn prisvisningen igen.","wall-muted");root.replaceChildren(mounted);cleanup();return}
  const key=priceContext(board,widget);
  const request=cachedRequest(board,"publicPrices",key,()=>board._hass.callWS({type:"tiny_liveboard/wall_prices",region,profile}),{limit:16,valid:v=>!!(v?.electricity?.value!=null&&v?.fuel)});
  request.then(result=>{
    if(closed||current!==generation||!present()||!sameContext())return;
    const {electricity,fuel}=result||{};
    const grid=el("div","","wall-price-grid");
    const energy=el("section","","wall-panel"),tank=el("section","","wall-panel");
    const numericState=id=>{const state=validState(board._hass,id);return n(state?.state)!==null?state:null};
    const powerState=numericState(widget.entity),fuelState=numericState(widget.fuelEntity);
    const powerUnit=powerState?.attributes?.unit_of_measurement||"kr./kWh";
    const fuelUnit=fuelState?.attributes?.unit_of_measurement||"kr./l";
    const price=(name,value,unit)=>el("strong",name+" · "+money(value)+(n(value)===null?"":" "+unit),"wall-price-value");
    const powerRows=powerState?dataRows(powerState,["raw_today","today","prices"]).map(entry=>({
      value:entry?.value??entry?.price??entry,date:entry?.start??entry?.datetime??entry?.time
    })):electricity?.today||[];
    energy.append(price("El",powerState?.state??electricity?.value,powerUnit));
    if(detail&&electricity?.average!=null&&!powerState)energy.append(el("p","Dagens gennemsnit · "+money(electricity.average)+" kr./kWh","wall-muted"));
    const upcomingRows=!powerState&&Array.isArray(electricity?.quarters)?electricity.quarters:powerRows;
    const remaining=upcomingRows.filter(row=>row.date&&Number.isFinite(Date.parse(row.date))&&Date.parse(row.date)>=Date.now()&&n(row.value)!==null);
    const cheapest=remaining.reduce((best,row)=>!best||Number(row.value)<Number(best.value)?row:best,null);
    if(cheapest)energy.append(el("small","Billigste kommende periode · "+timeText(cheapest.date,zone)+" · "+money(cheapest.value)+" "+powerUnit,"wall-muted"));
    if(powerState)energy.append(el("small",powerState.attributes?.friendly_name||widget.entity,"wall-muted"));
    if(detail)energy.append(el("h3","Prisudvikling i dag"));
    if(powerRows.length||detail)energy.append(chart(powerRows.slice(0,100).map(row=>({
      value:row.value,label:row.date&&Number.isFinite(Date.parse(row.date))?timeText(row.date,zone):""
    })),money));
    tank.append(price("Blyfri 95",fuelState?.state??fuel?.value,fuelUnit));
    if(fuelState)tank.append(el("small",fuelState.attributes?.friendly_name||widget.fuelEntity,"wall-muted"));
    else if(fuel){
      tank.append(el("small","OK · "+(fuel.name||"Station")+" · "+number(fuel.distance)+" km","wall-muted"));
      const stamp=typeof fuel.updated==="string"&&/(Z|[+-]\d{2}:?\d{2})$/.test(fuel.updated)?Date.parse(fuel.updated):NaN;
      const age=Date.now()-stamp;
      tank.append(el("small",Number.isFinite(stamp)&&age>=0?"Pris opdateret "+dateText(stamp,zone,{day:"numeric",month:"short"})+" kl. "+timeText(stamp,zone)+(age>86400000?" · over 24 timer gammel":""):"Prisens opdateringstid ikke bekræftet","wall-muted"));
      const history=(fuel.history||[]).filter(row=>n(row.value)!==null).sort((a,b)=>a.date.localeCompare(b.date));
      const previous=history.filter(row=>row.date<dayKey(new Date(),zone)).pop();
      if(previous&&n(fuel.value)!==null){
        const difference=Number(fuel.value)-Number(previous.value);
        tank.append(el("small",Math.abs(difference)<.005?"Uændret siden seneste registrerede dag":(difference>0?"+":"")+money(difference)+" kr./l siden "+previous.date,"wall-muted"));
      }
    }else tank.append(el("small","Ingen tilgængelig brændstofpris","wall-muted"));
    if(!powerState)energy.append(el("small","Energinet"+(electricity?.zone?" · "+electricity.zone:"")+" · Spotpris uden afgifter og tariffer","wall-muted"));
    if(detail){
      if(!powerState&&electricity?.quarters?.length)energy.append(el("h3","Spotpris pr. kvarter"),chart(electricity.quarters.map(row=>({value:row.value,label:timeText(row.date,zone)})),money));
      if(!powerState&&electricity?.history?.length)energy.append(el("h3","Seneste 30 dage"),chart(electricity.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
      if(!fuelState&&fuel?.history?.length){
        tank.append(el("h3","Seneste 30 dage"),chart(fuel.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
        tank.append(el("h3","Månedligt gennemsnit"),chart((fuel.months||[]).map(row=>({value:row.value,label:row.date})),money));
      }
      if(!fuelState)tank.append(el("small",fuel?"Kilde: OK · Historik opsamles fra første visning.":"Ingen pris fundet for en OK-station i nærheden.","wall-muted"));
    }
    grid.append(energy,tank);
    mounted=grid;root.replaceChildren(mounted);
  });
  }
  mounted=el("p","Henter priser…","wall-muted");root.replaceChildren(mounted);
  refresh();
  if(detail){
    timer=setInterval(()=>{
      if(!present()){cleanup();return}
      if(!document.hidden)refresh();
    },60000);
    root.closest("dialog")?.addEventListener("close",cleanup,{once:true});
  }
}

