import {cachedRequest} from "./request-cache.js?v=0.1.80";
import {energyData,danishZone,priceTime} from "./energy-data.js?v=0.1.80";
import {button,el,n,money,number,validState,timeText,dateText,dayKey} from "./wall-utils.js?v=0.1.80";
import {chart} from "./wall-chart.js?v=0.1.80";
export function priceContent(root,board,widget,detail,onSnapshot) {
  const region=widget.priceRegion||"auto",profile=board.newsProfileName(),viewer=board._hass.user?.id;
  const zone=danishZone;
  const host=el("div");
  root.append(host);
  const dialog=root.closest("dialog");
  if(detail&&dialog?.classList.contains("wall-modal")){
    dialog.style.setProperty("--wall-detail-height","100%");dialog.style.setProperty("--wall-detail-top","0px");
  }
  let generation=0,previousKey="",timer,lastPeriod;
  const live=()=>host.isConnected&&profile===board.newsProfileName()&&viewer===board._hass.user?.id&&
    (!onSnapshot||board.cfg.widgets?.includes(widget)&&board.scheduledVisible(widget));
  const loader=el("p","Henter priser…","wall-muted");
  host.append(loader);
  const refresh=async()=>{
    if(!live()){cleanup();host.replaceChildren();onSnapshot?.(null);return}
    if(document.hidden)return;
    const power=board._hass.states[widget.entity],fuelEntity=board._hass.states[widget.fuelEntity];
    const currentKey=JSON.stringify([Math.floor(Date.now()/60000),power?.state,power?.last_updated,fuelEntity?.state,fuelEntity?.last_updated]);
    if(previousKey===currentKey)return;
    previousKey=currentKey;
    const token=++generation;
    const period=Math.floor(Date.now()/900000);
    if(period!==lastPeriod){host.replaceChildren(loader);lastPeriod=period;onSnapshot?.(null)}
    const key=JSON.stringify([profile,region,period]);
    const result=await cachedRequest(board,"publicPrices",key,async()=>{
      let timeout;
      try{
        return await Promise.race([board._hass.callWS({type:"tiny_liveboard/wall_prices",region,profile}),
          new Promise(resolve=>{timeout=setTimeout(()=>resolve({}),27000)})]);
      }finally{clearTimeout(timeout)}
    },{limit:16,valid:v=>!!(v?.electricity?.quarters?.length||v?.fuel)});
    if(!live()||token!==generation)return;
    if(period!==Math.floor(Date.now()/900000)){void refresh();return}
    const electricity=result?.electricity,fuel=n(result?.fuel?.value)>0?result.fuel:null;
    const historyRows=rows=>Array.isArray(rows)?rows.filter(row=>typeof row?.date==="string"&&n(row.value)!==null):[];
    const grid=el("div","","wall-price-grid");
    const energy=el("section","","wall-panel"),tank=el("section","","wall-panel");
    const powerState=validState(board._hass,widget.entity),rawFuel=validState(board._hass,widget.fuelEntity);
    const fuelState=n(rawFuel?.state)>0?rawFuel:null;
    const fuelUnit=fuelState?fuelState.attributes?.unit_of_measurement||"":"kr./l";
    const price=(name,value,unit)=>el("strong",name+" · "+money(value)+(n(value)===null||!unit?"":" "+unit),"wall-price-value");
    const data=energyData(powerState,electricity);
    const {own,sensor,price:current,hourly,quarters,cheapest,unit}=data;
    if(sensor)energy.append(el("strong",sensor.source+" · "+number(sensor.value,3)+" "+sensor.unit,"wall-price-value"));
    energy.append(price("El",current,unit));
    if(data.current)energy.append(el("small","Dansk tid · "+data.current.label+" – "+priceTime(data.current.date+900000),"wall-muted"));
    if(current===null)energy.append(el("p","Ingen bekræftet elpris for dette kvarter.","wall-muted"));
    if(own)energy.append(el("small",data.source+(unit?"":" · enhed ukendt"),"wall-muted"));
    else if(widget.entity&&!sensor)energy.append(el("small","Egen elprissensor er utilgængelig.","wall-muted"));
    const average=quarters.length?quarters.reduce((sum,row)=>sum+row.value,0)/quarters.length:null;
    if(detail&&average!==null){
      energy.append(el("p","Gennemsnit for "+quarters.length+(quarters.length===1?" kvarter · ":" kvarterer · ")+money(average)+" kr./kWh","wall-muted"));
    }
    if(cheapest)energy.append(el("small","Billigste kommende periode i dag · "+cheapest.label+" · "+money(cheapest.value)+(unit?" "+unit:""),"wall-muted"));
    if(detail)energy.append(el("h3","Prisudvikling i dag · dansk tid"));
    if(hourly.length||detail)energy.append(chart(hourly,money,detail?"history":"bar"));
    tank.append(price("Blyfri 95",fuelState?.state??fuel?.value,fuelUnit));
    if(fuelState)tank.append(el("small",fuelState.attributes?.friendly_name||widget.fuelEntity,"wall-muted"));
    else if(fuel){
      tank.append(el("small","OK · "+(fuel.name||"Station")+" · "+number(fuel.distance)+" km","wall-muted"));
      const stamp=typeof fuel.updated==="string"&&/(Z|[+-]\d{2}:?\d{2})$/.test(fuel.updated)?Date.parse(fuel.updated):NaN;
      const age=Date.now()-stamp;
      tank.append(el("small",Number.isFinite(stamp)&&age>=0?"Pris opdateret "+dateText(stamp,zone,{day:"numeric",month:"short"})+" kl. "+timeText(stamp,zone)+(age>86400000?" · over 24 timer gammel":""):"Prisens opdateringstid ikke bekræftet","wall-muted"));
      const history=historyRows(fuel.history).sort((a,b)=>a.date.localeCompare(b.date));
      const previous=history.filter(row=>row.date<dayKey(new Date(),zone)).pop();
      if(previous&&n(fuel.value)!==null){
        const difference=Number(fuel.value)-Number(previous.value);
        tank.append(el("small",Math.abs(difference)<.005?"Uændret siden seneste registrerede dag":(difference>0?"+":"")+money(difference)+" kr./l siden "+previous.date,"wall-muted"));
      }
    }else tank.append(el("small","Ingen tilgængelig brændstofpris","wall-muted"));
    if(!own&&electricity)energy.append(el("small","Energinet"+(electricity?.zone?" · "+electricity.zone:"")+" · Spotpris uden afgifter og tariffer","wall-muted"));
    if(detail){
      if(quarters.length){
        const list=el("details");
        list.append(el("summary","Alle kvarterer i dag"));
        for(const row of quarters)list.append(el("p",row.label+" · "+money(row.value)+" kr./kWh"));
        energy.append(el("h3","Spotpris pr. kvarter"),chart(quarters,money),list);
      }
      if(!own&&electricity?.history?.length)energy.append(el("h3","Seneste 30 dage"),chart(historyRows(electricity.history).map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
      if(!fuelState&&fuel?.history?.length){
        tank.append(el("h3","Seneste 30 dage"),chart(historyRows(fuel.history).map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
        tank.append(el("h3","Månedligt gennemsnit"),chart(historyRows(fuel.months).map(row=>({value:row.value,label:row.date})),money));
      }
      if(!fuelState&&fuel)tank.append(el("small","Kilde: OK · Historik opsamles fra første visning.","wall-muted"));
    }
    grid.append(energy,tank);
    onSnapshot?.({current,unit,average,quarters:quarters.length,fuel:fuelState?.state??fuel?.value,
      fuelUnit,zone:own?"":electricity?.zone||"",own});
    const expanded=host.querySelector("details")?.open;
    if(expanded&&grid.querySelector("details"))grid.querySelector("details").open=true;
    host.replaceChildren(grid);
  };
  if(!detail&&!board.wallLayout&&!board.previewMode){
    const show=button("Se energicenter",async()=>{
      const {openWallView}=await import("./wall.js?v=0.1.80");
      if(live())openWallView(board,"wall-prices",widget);
    });
    root.append(show);
  }
  timer=setInterval(refresh,5000);
  document.addEventListener("visibilitychange",refresh);
  const cleanup=()=>{clearInterval(timer);generation++;document.removeEventListener("visibilitychange",refresh)};
  dialog?.addEventListener("close",cleanup,{once:true});
  queueMicrotask(refresh);
}

