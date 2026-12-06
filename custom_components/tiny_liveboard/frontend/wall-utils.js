const n = value => (typeof value === "number" || (typeof value === "string" && value.trim())) && Number.isFinite(Number(value)) ? Number(value) : null;
const number = (value, fraction = 1) => n(value) === null ? "—" : new Intl.NumberFormat("da-DK", {maximumFractionDigits:fraction}).format(value);
const money = value => n(value) === null ? "—" : new Intl.NumberFormat("da-DK",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const validState = (hass,id) => {
  const state=hass?.states?.[id];
  return state && !["unknown","unavailable"].includes(state.state) ? state : null;
};
function el(tag, value = "", className) {
  const node=document.createElement(tag);
  node.textContent=value;
  if(className)node.className=className;
  return node;
}
function button(label, action) {
  const node=el("button",label,"wall-button");
  node.type="button";node.onclick=action;
  return node;
}
function dayKey(date, zone) { return date.toLocaleDateString("sv-SE",{timeZone:zone}); }
function offsetDay(day, offset) {
  const value=new Date(day+"T12:00:00Z");
  value.setUTCDate(value.getUTCDate()+offset);
  return value.toISOString().slice(0,10);
}
function weekNumber(day) {
  const date=new Date(day+"T00:00:00Z");
  date.setUTCDate(date.getUTCDate()+4-(date.getUTCDay()||7));
  return Math.ceil(((date-Date.UTC(date.getUTCFullYear(),0,1))/86400000+1)/7);
}
const timeText=(value,zone)=>new Date(value).toLocaleTimeString("da-DK",{timeZone:zone,hour:"2-digit",minute:"2-digit"});
const dateText=(value,zone,options)=>new Date(value).toLocaleDateString("da-DK",{timeZone:zone,...options});
const dataRows = (state, keys) => keys.map(key=>state?.attributes?.[key]).find(Array.isArray)||[];

export {n,number,money,validState,el,button,dayKey,offsetDay,weekNumber,timeText,dateText,dataRows};
