import {n,dayKey,dataRows} from "./wall-utils.js?v=0.1.78";
export const danishZone="Europe/Copenhagen";
const formatter=new Intl.DateTimeFormat("da-DK",{hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:danishZone});
const quarter=900000;
export function priceTime(ms){
  const time=formatter.format(ms);
  // Only the repeated hour needs an offset to distinguish the two readings.
  if(time.startsWith("02")&&(formatter.format(ms-3600000)===time||formatter.format(ms+3600000)===time))
    return time+(new Date(ms).getUTCHours()===0?" UTC+2":" UTC+1");
  return time;
}
function instant(value){
  if(typeof value!=="string"||!/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(Z|[+-]\d\d:?\d\d)$/.test(value))return NaN;
  const ms=Date.parse(value);
  return Number.isFinite(ms)&&new Date(value.slice(0,10)+"T00:00Z").toISOString().slice(0,10)===value.slice(0,10)?ms:NaN;
}
export function normalizeRows(rows,now){
  const today=dayKey(new Date(now),danishZone),timed=new Map(),plain=[];
  for(const entry of Array.isArray(rows)?rows:[]){
    const value=n(entry?.value??entry?.price??entry);
    if(value===null)continue;
    const raw=entry?.start??entry?.date??entry?.datetime??entry?.time;
    if(raw===undefined){plain.push({value,label:""});continue}
    const date=instant(raw);
    if(!Number.isFinite(date)||dayKey(new Date(date),danishZone)!==today)continue;
    timed.set(date,{value,date,label:priceTime(date)});
  }
  return timed.size?[...timed.values()].sort((a,b)=>a.date-b.date):plain;
}

export function energyData(state,spot,now=Date.now()){
  const unit=state?.attributes?.unit_of_measurement?.trim?.()||"";
  const value=n(state?.state);
  const measured=!!state&&/^(?:[kMG]?W(?:h)?|Wh)$/i.test(unit);
  const source=state?.attributes?.friendly_name||state?.entity_id||"Home Assistant";
  const sensor=measured&&value!==null?{value,unit,source}:null;
  const own=!!state&&!measured&&value!==null;
  const hourly=normalizeRows(own?dataRows(state,["raw_today","today","prices"]):spot?.today,now);
  const quarters=own?[]:normalizeRows(spot?.quarters,now).filter(row=>row.date%quarter===0);
  const current=quarters.find(row=>row.date<=now&&now<row.date+quarter);
  const coming=(quarters.length?quarters:hourly).filter(row=>row.date>now);
  const cheapest=coming.reduce((best,row)=>!best||row.value<best.value?row:best,null);
  return {sensor,own,source,unit:own?unit:"kr./kWh",price:own?value:current?.value??null,
    hourly,quarters,cheapest,current};
}
