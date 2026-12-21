import {n,dayKey} from "./wall-utils.js?v=0.1.81";

// Same two-hour observation window as the optional DMI readings.
export function observationAge(stamp,now=Date.now()){
  if(stamp==null)return "unknown";
  const time=typeof stamp==="string"?Date.parse(stamp):NaN;
  if(!Number.isFinite(time)||time>now+300000)return "invalid";
  return now-time>7200000?"stale":"fresh";
}
export const reported=state=>state?.last_reported??state?.last_updated;
export function currentWeather(state,now=Date.now()){
  const raw=state?.attributes||{},attrs={};
  for(const key of ["friendly_name","temperature_unit","wind_speed_unit","pressure_unit","visibility_unit","precipitation_unit"])
    if(typeof raw[key]==="string")attrs[key]=raw[key];
  const age=observationAge(reported(state),now);
  const condition=typeof state?.state==="string"?state.state.trim():"";
  if(!condition||["unknown","unavailable"].includes(condition))
    return {attrs,message:"Vejret er midlertidigt utilgængeligt."};
  if(age==="stale")return {attrs,message:"Forældede vejrdata · over 2 timer gamle"};
  if(age==="invalid")return {attrs,message:"Ugyldigt måletidspunkt"};
  Object.assign(attrs,raw);
  for(const key of ["humidity","cloud_coverage","wind_speed","wind_gust_speed","pressure","precipitation_rate","visibility","uv_index"]){
    const value=n(attrs[key]);
    if(value===null||value<0||key==="pressure"&&value===0||(["humidity","cloud_coverage"].includes(key)&&value>100))delete attrs[key];
  }
  return {attrs,condition,message:age==="unknown"?"Måletidspunkt ukendt":""};
}

// Saved choices are kept even while unavailable; blank means a live automatic choice.
export function weatherEntity(states={},preferred="",now=Date.now()){
  const isWeather=id=>/^weather\.[a-z0-9_]+$/.test(id||"");
  if(isWeather(preferred))return preferred;
  const candidates=Object.entries(states).filter(([id,state])=>isWeather(id)&&currentWeather(state,now).condition);
  const known=id=>id==="weather.forecast_home"?2:id==="weather.home"?1:0;
  const forecasts=state=>Number(state?.attributes?.supported_features)||0;
  const rank=([id,state])=>[observationAge(reported(state),now)==="fresh"?1:0,known(id),
    (forecasts(state)&3)===3?2:(forecasts(state)&3)?1:0];
  return candidates.sort((a,b)=>{
    const x=rank(a),y=rank(b);
    return y[0]-x[0]||y[1]-x[1]||y[2]-x[2]||(a[0]<b[0]?-1:1);
  })[0]?.[0]||"";
}

export function wantsDmi(widget){
  return widget.design?.weatherDmi===true||
    (widget.design?.weatherDmi!==false&&!widget.entity);
}

export function forecastRows(rows,type,zone,now=Date.now()){
  const today=dayKey(new Date(now),zone);
  return rows.filter(row=>{
    const time=typeof row?.datetime==="string"?Date.parse(row.datetime):NaN;
    if(!Number.isFinite(time))return false;
    return type==="daily"?dayKey(new Date(time),zone)>=today:time>now-3600000&&time<now+172800000;
  }).map(row=>{
    const item={...row};
    const probability=n(item.precipitation_probability);
    if(probability===null||probability<0||probability>100)delete item.precipitation_probability;
    if(n(item.precipitation)<0)delete item.precipitation;
    return item;
  }).sort((a,b)=>Date.parse(a.datetime)-Date.parse(b.datetime));
}
