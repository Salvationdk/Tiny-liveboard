import {n,el} from "./wall-utils.js?v=0.1.52";
import {themedWeatherIcon} from "./weather-visual.js?v=0.1.52";
export function chart(items,format,kind="bar",widget=null) {
  const valid=items.filter(item=>n(item.value)!==null);
  if(!valid.length)return el("p","Ingen data fra kilden","wall-muted");
  const min=Math.min(...valid.map(i=>n(i.value))), max=Math.max(...valid.map(i=>n(i.value)));
  const list=el("div","","wall-chart wall-chart-"+kind);
  for(const [index,item] of items.entries()){
    const column=el("div","","wall-chart-column");
    const amount=n(item.value);
    const height=amount===null?0:kind==="precipitation"?92*Math.max(0,amount)/(max||1):12+80*(amount-min)/(max-min||1);
    const columnBar=el("div","","wall-plot");
    const marker=el("i");marker.style.setProperty("--point",height+"%");
    if(amount===null)marker.hidden=true;
    if(amount!==null&&max>min&&(amount-min)/(max-min)>.72)marker.classList.add("peak");
    columnBar.append(marker);
    column.title=item.label+" · "+format(amount);
    column.append(widget&&item.condition?themedWeatherIcon(item.condition,widget,"wall-chart-icon"):el("small",item.icon||""),el("b",kind==="weather"?format(amount):""),columnBar);
    if(item.detail)column.append(el("small",item.detail));
    column.append(el("small",items.length>14&&index%4!==0?"":item.label));
    list.append(column);
  }
  if(kind==="weather"||kind==="history"){
    const ns="http://www.w3.org/2000/svg";
    const line=document.createElementNS(ns,"svg");
    line.setAttribute("viewBox","0 0 1000 100");line.setAttribute("preserveAspectRatio","none");
    line.setAttribute("aria-hidden","true");line.classList.add("wall-chart-line");
    let run=[];
    const append=()=>{
      if(run.length<2){run=[];return}
      const path=document.createElementNS(ns,"polyline");
      path.setAttribute("points",run.join(" "));path.setAttribute("vector-effect","non-scaling-stroke");line.append(path);run=[];
    };
    items.forEach((item,index)=>{
      const amount=n(item.value);
      if(amount===null){append();return}
      run.push(((index+.5)*1000/items.length)+","+(88-80*(amount-min)/(max-min||1)));
    });
    append();
    list.append(line);
  }
  return list;
}

