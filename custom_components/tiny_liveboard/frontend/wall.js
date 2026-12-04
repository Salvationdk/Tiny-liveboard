export const STORES = {
  rema: ["REMA 1000", "https://shop.rema1000.dk/avisvarer"],
  netto: ["Netto", "https://netto.dk/netto-avisen/"],
  kvickly: ["Kvickly", "https://kvickly.coop.dk/avis/"],
  discount365: ["365discount", "https://365discount.coop.dk/365avis/"],
  lidl: ["Lidl", "https://www.lidl.dk/c/tilbudsavis/s10013730"],
  foetex: ["føtex", "https://www.foetex.dk/foetex-avis/"]
};
export const WALL_KINDS = ["wall-status", "wall-weather", "wall-prices", "wall-offers"];
const WEATHER = {
  sunny: ["☀", "Sol"], clear: ["☀", "Klart"], "clear-night": ["☾", "Klart"],
  partlycloudy: ["🌤", "Delvist skyet"], cloudy: ["☁", "Overskyet"],
  rainy: ["🌧", "Regn"], pouring: ["🌧", "Kraftig regn"], snowy: ["❄", "Sne"],
  "snowy-rainy": ["❄", "Slud"], fog: ["≋", "Tåge"], lightning: ["⚡", "Torden"],
  "lightning-rainy": ["⚡", "Torden og regn"], hail: ["❄", "Hagl"],
  windy: ["≋", "Blæst"], "windy-variant": ["≋", "Blæst"]
};
const n = value => value !== null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const number = (value, fraction = 1) => n(value) === null ? "—" : new Intl.NumberFormat("da-DK", {maximumFractionDigits:fraction}).format(value);
const money = value => n(value) === null ? "—" : new Intl.NumberFormat("da-DK",{minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const weather = key => WEATHER[key] || ["", key === "exceptional" ? "Usædvanligt vejr" : "Vejr ikke tilgængeligt"];
const validState = (hass,id) => {
  const state=hass.states[id];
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

export function wallPreset(config, weatherEntity) {
  const news=(config.widgets||[]).find(widget=>widget.kind==="news")||{};
  const box=(kind,title,x,y,w,h,extra={})=>({kind,title,x,y,w,h,z:2,locked:true,...extra});
  return {
    layout:{c0:{x:1.75,y:12.7,w:47.4,h:44.6},c1:{x:50.85,y:12.7,w:47.4,h:44.6}},
    widgets:[
      box("wall-status","",0,0,100,10,{entity:weatherEntity||"",z:20}),
      box("wall-weather","Vejrudsigt",1.75,60.3,22.9,31,{entity:weatherEntity||"",fullscreen:true}),
      box("calendar","Kalender",26.3,60.3,22.9,31,{fullscreen:true}),
      box("wall-prices","El- & benzinpriser",50.85,60.3,22.9,31,{fullscreen:true}),
      box("wall-offers","Ugens butikstilbud",75.4,60.3,22.85,31,{fullscreen:true}),
      {...news,...box("news","Nyheder",0,94,100,6,{z:24,newsClock:false,newsCalendar:false}),
        design:{...(news.design||{}),background:"#1a293a",radius:0}}
    ],
    elementSettings:Object.fromEntries(["c0","c1"].map(id=>[id,{...config.elementSettings?.[id],
      locked:true,hidden:false,removed:false,fullscreen:true}])),
    visibility:{c0:true,c1:true},layers:{c0:0,c1:0},boardTheme:"midnight",dockNews:"no"
  };
}

export function wallArea(widgets,visible=()=>true) {
  const header=widgets.find(widget=>widget.kind==="wall-status"&&visible(widget));
  if(!header)return null;
  const footer=widgets.find(widget=>widget.kind==="news"&&widget.y>=75&&widget.y+widget.h>=99.9&&
    widget.w>=95&&visible(widget));
  const top=header.y+header.h, bottom=Math.max(top,footer?.y??100);
  return {top,bottom,footer};
}

function chart(items,format,kind="bar") {
  const valid=items.filter(item=>n(item.value)!==null);
  if(!valid.length)return el("p","Ingen data fra kilden","wall-muted");
  const min=Math.min(...valid.map(i=>n(i.value))), max=Math.max(...valid.map(i=>n(i.value)));
  const list=el("div","","wall-chart wall-chart-"+kind);
  for(const [index,item] of items.entries()){
    const column=el("div","","wall-chart-column");
    const amount=n(item.value);
    const height=amount===null?0:12+80*(amount-min)/(max-min||1);
    const columnBar=el("div","","wall-plot");
    const marker=el("i");marker.style.setProperty("--point",height+"%");
    if(amount===null)marker.hidden=true;
    if(amount!==null&&max>min&&(amount-min)/(max-min)>.72)marker.classList.add("peak");
    columnBar.append(marker);
    column.title=item.label+" · "+format(amount);
    column.append(el("small",item.icon||""),el("b",kind==="weather"?format(amount):""),columnBar);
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

function requestForecast(board, entity, type) {
  if(!/^weather\.[a-z0-9_]+$/.test(entity||"")||!validState(board._hass,entity))return Promise.resolve([]);
  board.wallForecasts??=new Map();
  const key=entity+"/"+type;
  const cached=board.wallForecasts.get(key);
  if(cached&&Date.now()-cached.time<300000)return cached.request;
  if(board.wallForecasts.size>=12)board.wallForecasts.delete(board.wallForecasts.keys().next().value);
  const request=new Promise(resolve=>{
    let unsubscribe, finished=false;
    const complete=rows=>{
      if(finished)return;
      finished=true;clearTimeout(timer);resolve(Array.isArray(rows)?rows:[]);
      if(unsubscribe)void Promise.resolve(unsubscribe()).catch(()=>{});
    };
    const timer=setTimeout(()=>complete([]),6500);
    const conn=board._hass.connection;
    if(!conn?.subscribeMessage){complete([]);return}
    conn.subscribeMessage(event=>complete(event.forecast),{type:"weather/subscribe_forecast",entity_id:entity,forecast_type:type},
      {resubscribe:false}).then(stop=>{unsubscribe=stop;if(finished)void Promise.resolve(stop()).catch(()=>{});},()=>complete([]));
  });
  board.wallForecasts.set(key,{time:Date.now(),request});
  return request;
}

function weatherContent(root,board,widget,expanded) {
  const state=validState(board._hass,widget.entity);
  const attrs=state?.attributes||{}, zone=board._hass.config?.time_zone||"UTC";
  const unit=attrs.temperature_unit||"";
  const [icon,condition]=weather(state?.state);
  const temp=value=>n(value)===null?"—":number(value)+unit;
  const summary=el("div","","wall-weather-summary");
  const current=el("div","","wall-current");
  const iconNode=el("span",icon,"wall-weather-icon");iconNode.setAttribute("aria-hidden","true");
  const value=el("div");value.append(el("strong",temp(attrs.temperature)),el("span",condition));
  if(n(attrs.apparent_temperature)!==null)value.append(el("small","Føles som "+temp(attrs.apparent_temperature)));
  current.append(iconNode,value);summary.append(current);
  if(expanded){
    const conditions=el("ul","","wall-conditions");
    const nextSun=board._hass.states["sun.sun"]?.attributes||{};
    for(const [label,value] of [
      ["Vind",n(attrs.wind_speed)===null?"":number(attrs.wind_speed)+" "+(attrs.wind_speed_unit||"")+
        (typeof attrs.wind_bearing==="string"?" "+attrs.wind_bearing:"")],
      ["Luftfugtighed",n(attrs.humidity)===null?"":number(attrs.humidity)+" %"],
      ["Lufttryk",n(attrs.pressure)===null?"":number(attrs.pressure)+" "+(attrs.pressure_unit||"")],
      ["Solopgang",nextSun.next_rising?timeText(nextSun.next_rising,zone):""],
      ["Solnedgang",nextSun.next_setting?timeText(nextSun.next_setting,zone):""],
      ["UV-indeks",n(attrs.uv_index)===null?"":number(attrs.uv_index)]
    ])if(value)conditions.append(el("li",label+" · "+value));
    summary.append(conditions);
  }
  root.append(summary);
  if(!state){
    root.append(el("p","Tilføj Met.no i Home Assistant, eller vælg en vejrentitet i Studio.","wall-muted"));
    if(expanded&&board._hass.user?.is_admin){
      const setup=el("a","Åbn integrationer ↗");setup.href="/config/integrations";setup.target="_blank";setup.rel="noopener noreferrer";root.append(setup);
    }
    return;
  }
  const hourly=el("div"),daily=el("div");
  if(expanded)root.append(el("h3","Time for time"),hourly,el("h3","7-dages prognose"));
  root.append(daily);
  requestForecast(board,widget.entity,"daily").then(rows=>{
    if(!daily.isConnected)return;
    const days=el("div","","wall-days");
    for(const row of rows.slice(0,expanded?7:5)){
      if(!Number.isFinite(Date.parse(row.datetime)))continue;
      const [glyph,label]=weather(row.condition);
      const li=el("div","","wall-day");
      li.append(el("b",dateText(row.datetime,zone,{weekday:expanded?"long":"short"})),
        el("span",glyph,"wall-day-icon"),el("strong",temp(row.temperature)+(expanded&&n(row.templow)!==null?" / "+temp(row.templow):"")));
      li.title=label;
      if(n(row.precipitation_probability)!==null)li.append(el("small",number(row.precipitation_probability,0)+" % regn"));
      days.append(li);
    }
    daily.replaceChildren(days.childElementCount?days:el("p","Kilden leverer ingen døgnprognose.","wall-muted"));
  });
  if(expanded)requestForecast(board,widget.entity,"hourly").then(rows=>{
    if(!hourly.isConnected)return;
    hourly.replaceChildren(chart(rows.slice(0,12).map(row=>({
      value:row.temperature,label:timeText(row.datetime,zone),icon:weather(row.condition)[0],
      detail:n(row.precipitation_probability)===null?"":number(row.precipitation_probability,0)+" %"
    })),temp,"weather"));
  });
}

function priceContent(root,board,widget,detail) {
  const region=widget.priceRegion||"auto",profile=board.newsProfileName();
  const zone=board._hass.config?.time_zone||"UTC";
  const key=profile+"/"+region;
  board.publicPrices??=new Map();
  const cached=board.publicPrices.get(key);
  const request=cached&&Date.now()-cached.time<300000?cached.request:
    board._hass.callWS({type:"tiny_liveboard/wall_prices",region,profile}).catch(()=>({}));
  if(!cached||request!==cached.request)board.publicPrices.set(key,{time:Date.now(),request});
  root.append(el("p","Henter priser…","wall-muted"));
  request.then(({electricity,fuel})=>{
    if(!root.isConnected)return;
    const grid=el("div","","wall-price-grid");
    const energy=el("section","","wall-panel"),tank=el("section","","wall-panel");
    const powerState=validState(board._hass,widget.entity),fuelState=validState(board._hass,widget.fuelEntity);
    const powerUnit=powerState?.attributes?.unit_of_measurement||"kr./kWh";
    const fuelUnit=fuelState?.attributes?.unit_of_measurement||"kr./l";
    const price=(name,value,unit)=>el("strong",name+" · "+money(value)+(n(value)===null?"":" "+unit),"wall-price-value");
    const powerRows=powerState?dataRows(powerState,["raw_today","today","prices"]).map(entry=>({
      value:entry?.value??entry?.price??entry,date:entry?.start??entry?.datetime??entry?.time
    })):electricity?.today||[];
    energy.append(price("El",powerState?.state??electricity?.value,powerUnit));
    if(detail&&electricity?.average!=null&&!powerState)energy.append(el("p","Dagens gennemsnit · "+money(electricity.average)+" kr./kWh","wall-muted"));
    if(detail)energy.append(el("h3","Time for time i dag"));
    if(powerRows.length||detail)energy.append(chart(powerRows.slice(0,100).map(row=>({
      value:row.value,label:row.date?timeText(row.date,zone):""
    })),money));
    tank.append(price("Blyfri 95",fuelState?.state??fuel?.value,fuelUnit));
    if(fuelState)tank.append(el("small",fuelState.attributes?.friendly_name||widget.fuelEntity,"wall-muted"));
    else if(fuel)tank.append(el("small","OK · "+fuel.name+" · "+number(fuel.distance)+" km","wall-muted"));
    if(!powerState)energy.append(el("small","Energinet"+(electricity?.zone?" · "+electricity.zone:"")+" · Spotpris uden afgifter og tariffer","wall-muted"));
    if(detail){
      if(!powerState&&electricity?.history?.length)energy.append(el("h3","Seneste 30 dage"),chart(electricity.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
      if(!fuelState&&fuel?.history?.length){
        tank.append(el("h3","Seneste 30 dage"),chart(fuel.history.map(row=>({value:row.value,label:row.date.slice(5)})),money,"history"));
        tank.append(el("h3","Månedligt gennemsnit"),chart(fuel.months.map(row=>({value:row.value,label:row.date})),money));
      }
      if(!fuelState)tank.append(el("small",fuel?"Kilde: OK · Historik opsamles fra første visning.":"Ingen pris fundet for en OK-station i nærheden.","wall-muted"));
    }
    grid.append(energy,tank);
    root.replaceChildren(grid);
  });
}

function shopLogo(key) {
  const logo=el("img","","wall-store-logo");
  logo.alt="";
  logo.src=new URL("./store-logos/"+key+".png?v=0.1.44",import.meta.url).href;
  logo.onerror=()=>{logo.hidden=true};
  return logo;
}

export function offerPeriod(item) {
  const parse=day=>{
    if(typeof day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(day))return null;
    const date=new Date(day+"T12:00:00Z");
    return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===day?date:null;
  };
  const first=parse(item?.valid_from),last=parse(item?.valid_until);
  if(!first||!last||last<first)return "";
  const full=date=>dateText(date,"Europe/Copenhagen",{day:"numeric",month:"short",year:"numeric"});
  return first.getTime()===last.getTime()?full(first):
    (first.getUTCFullYear()===last.getUTCFullYear()?dateText(first,"Europe/Copenhagen",{day:"numeric",month:"short"}):full(first))+" – "+full(last);
}

function shoppingPanel(board, changed) {
  const panel=el("aside","","wall-panel wall-basket");
  const heading=el("h3","Indkøbsliste");
  const list=el("div","","wall-basket-items"),summary=el("div","","wall-basket-total");
  const status=el("small","","wall-muted");status.setAttribute("role","status");
  const form=el("form","","wall-basket-add"),input=el("input");
  input.placeholder="Tilføj egen vare…";input.setAttribute("aria-label","Egen vare");input.required=true;input.maxLength=140;
  const submit=button("+ Tilføj",null);submit.type="submit";form.append(input,submit);
  const sharing=el("div","","wall-basket-share"),text=el("textarea");
  text.readOnly=true;text.hidden=true;text.rows=5;text.setAttribute("aria-label","Indkøbslisten som tekst");
  const mobile=button("Del / kopiér liste",async()=>{
    text.value=items.map(item=>(item.checked?"✓ ":"□ ")+item.quantity+" × "+item.name+
      (item.store?" · "+STORES[item.store][0]:"")).join("\n");
    if(typeof navigator.share==="function"){
      try{await navigator.share({title:"Indkøbsliste",text:text.value});return}
      catch(error){if(error.name==="AbortError")return}
    }
    try{await navigator.clipboard.writeText(text.value);status.textContent="Listen er kopieret."}
    catch{text.hidden=false;text.focus();text.select()}
  });
  sharing.append(mobile,text);
  panel.append(heading,list,form,summary,sharing,status);
  let items=[],busy=false,loaded=false;
  async function send(action, fields={}) {
    if(busy)return false;
    busy=true;status.textContent="";
    try{
      const data=await board._hass.callWS({type:"tiny_liveboard/shopping",profile:board.newsProfileName(),action,...fields});
      items=Array.isArray(data?.items)?data.items:[];
      loaded=true;
      board.wallShoppingCount=items.filter(item=>!item.checked).reduce((count,item)=>count+item.quantity,0);
      board.shadowRoot?.querySelectorAll(".wall-basket-jump").forEach(control=>{
        control.textContent="Indkøbsliste ("+board.wallShoppingCount+")";
      });
      paint();changed();
      return true;
    }catch(error){status.textContent=error?.message||"Indkøbslisten kunne ikke opdateres.";return false}
    finally{busy=false}
  }
  function paint() {
    heading.textContent="Indkøbsliste ("+items.reduce((sum,item)=>sum+item.quantity,0)+")";
    list.replaceChildren();
    for(const key of [...Object.keys(STORES),""]){
      const group=items.filter(item=>item.store===key);
      if(!group.length)continue;
      const title=el("div","","wall-basket-store");
      if(key)title.append(shopLogo(key));
      title.append(el("strong",key?STORES[key][0]:"Egne varer"));list.append(title);
      for(const item of group){
        const row=el("div","","wall-basket-item"),check=el("input");
        check.type="checkbox";check.checked=item.checked;
        const label=el("label");
        label.append(check,el("span",item.quantity+" × "+item.name));
        check.onchange=async()=>{if(!await send("check",{item_id:item.id,checked:check.checked}))check.checked=item.checked};
        const remove=button("×",()=>send("remove",{item_id:item.id}));
        remove.setAttribute("aria-label","Fjern "+item.name);
        row.append(label,el("small",item.cents==null?"—":money(item.quantity*item.cents/100)+" kr."),remove);
        list.append(row);
      }
    }
    if(!items.length)list.append(el("p",loaded?"Listen er tom.":"Henter listen…","wall-muted"));
    const total=items.reduce((sum,item)=>sum+(item.cents??0)*item.quantity,0);
    summary.replaceChildren(el("span","Kendte priser"),el("strong",money(total/100)+" kr."));
    mobile.disabled=!items.length;
  }
  form.onsubmit=async event=>{
    event.preventDefault();
    if(await send("add",{name:input.value}))input.value="";
    input.focus();
  };
  paint();
  void send("list");
  return {panel,add:(key,entry)=>send("add",{store:key,name:entry.name.slice(0,140),cents:Math.round(Number(entry.price)*100)}),
    quantity:(key,entry)=>items.find(item=>item.store===key&&item.name===entry.name&&item.cents===Math.round(Number(entry.price)*100))?.quantity||0};
}

function shopContent(root,board,widget,expanded) {
  let query="",category="",selection=expanded?"all":"rema";
  const results=new Map();
  const tabs=el("div","","wall-store-tabs"),cards=el("div","","wall-offer-grid"),message=el("p","","wall-muted");
  const catalogues=el("div","","wall-catalogues"),filters=el("div","","wall-tabs wall-shop-filters");
  const search=el("input","","wall-store-search");
  search.type="search";search.placeholder="Søg efter en vare";search.setAttribute("aria-label","Søg efter en vare");
  const main=el("div","","wall-shop-main");
  const list=expanded?shoppingPanel(board,paint):null;
  const markets=Object.keys(STORES);
  function paint() {
    if(!root.isConnected)return;
    const keys=selection==="all"?markets:[selection];
    const today=dayKey(new Date(),"Europe/Copenhagen");
    catalogues.replaceChildren();
    const rows=[];
    for(const key of keys){
      const result=results.get(key);
      const [name,url]=STORES[key];
      const dates=offerPeriod(result?.catalogue);
      const source=el(expanded?"a":"div","","wall-store-hero");
      if(expanded){
        const direct=result?.catalogue?.url;
        source.href=key==="lidl"&&direct?.startsWith("https://www.lidl.dk/l/da/tilbudsavis/")?direct:url;
        source.target="_blank";source.rel="noopener noreferrer";source.setAttribute("aria-label","Åbn tilbudsavis for "+name);
      }
      const identity=el("div","","wall-store-identity"),label=el("div");
      label.append(el("strong",name),el("small",dates?(result.catalogue.valid_from>today?"Næste · ":"")+dates:
        result?.loading?"Henter periode…":result?.unavailable?"Avis utilgængelig":"Periode ikke oplyst"));
      identity.append(shopLogo(key),label);source.append(identity);catalogues.append(source);
      for(const item of result?.items||[]){
        if(!item||typeof item.name!=="string"||n(item.price)===null||Number(item.price)<0||Number(item.price)>100000)continue;
        if(offerPeriod(item)&&item.valid_until<today)continue;
        rows.push({key,item});
      }
    }
    filters.replaceChildren();
    const categories=[...new Set(rows.map(({item})=>item.category).filter(value=>typeof value==="string"&&value.trim()))].sort();
    if(!categories.includes(category))category="";
    if(expanded&&categories.length){
      for(const key of ["",...categories]){
        const choice=button(key||"Alle kategorier",()=>{category=key;paint()});
        choice.setAttribute("aria-pressed",String(category===key));filters.append(choice);
      }
    }
    const matching=rows.filter(({item})=>(!category||item.category===category)&&item.name.toLocaleLowerCase("da-DK").includes(query));
    cards.replaceChildren();
    for(const {key,item} of matching.slice(0,expanded?48:3)){
      const row=el("article","","wall-offer-row"),product=el("div","","wall-offer-product");
      if(expanded){
        const brand=el("div","","wall-offer-brand");brand.append(shopLogo(key),el("span",STORES[key][0]));product.append(brand);
      }
      product.append(el("strong",item.name));
      const dates=offerPeriod(item);
      if(expanded&&item.note)product.append(el("small",item.note,"wall-muted"));
      product.append(el("small",dates?"Gælder "+dates:"Vareperiode ikke oplyst","wall-offer-dates"));
      row.append(product,el("b",money(item.price)+" kr."));
      if(expanded){
        if(typeof item.image==="string"&&/^https:\/\/(?:rema-product-images\.digital\.rema1000\.dk|digitalassets\.sallinggroup\.com)\//.test(item.image)){
          const image=el("img","","wall-product-image");image.alt="";image.loading="lazy";image.referrerPolicy="no-referrer";
          image.src=item.image;image.onerror=()=>image.remove();row.append(image);
        }
        const amount=list.quantity(key,item);
        const add=button(amount?"Tilføj én mere ("+amount+")":"+ Tilføj til liste",async()=>{
          add.disabled=true;
          if(!await list.add(key,item))add.disabled=false;
        });
        row.append(add);
      }
      cards.append(row);
    }
    message.hidden=!!matching.length;
    message.textContent=keys.some(key=>results.get(key)?.loading)?"Henter tilbud…":
      query?"Ingen varer matcher søgningen.":expanded?"Se varerne i butikkernes tilbudsaviser.":"Åbn ugens tilbud";
  }
  async function load(key) {
    if(results.has(key))return;
    const sensor=validState(board._hass,widget.offerSources?.[key]);
    const supplied=dataRows(sensor,["offers","items"]);
    results.set(key,{items:supplied,loading:true});
    board.wallOffers??=new Map();
    const profile=board.newsProfileName(),cacheKey=profile+"/"+key;
    const previous=board.wallOffers.get(cacheKey);
    const request=previous&&Date.now()-previous.time<300000?previous.request:
      board._hass.callWS({type:"tiny_liveboard/offers",retailer:key,profile}).catch(()=>({unavailable:true}));
    if(!previous||request!==previous.request){
      if(board.wallOffers.size>=24)board.wallOffers.delete(board.wallOffers.keys().next().value);
      board.wallOffers.set(cacheKey,{time:Date.now(),request});
    }
    const result=await request;
    results.set(key,{items:supplied.length?supplied:Array.isArray(result?.items)?result.items:[],
      catalogue:result?.catalogue,unavailable:result?.unavailable});
    paint();
  }
  function select(key) {
    selection=key;category="";
    for(const control of tabs.children)control.setAttribute("aria-pressed",String(control.dataset.shop===key));
    for(const market of key==="all"?markets:[key])void load(market);
    paint();
  }
  if(expanded){
    const chooseAll=button("Alle butikker",()=>select("all"));chooseAll.dataset.shop="all";tabs.append(chooseAll);
    for(const key of markets){
      const choose=button("",()=>select(key));
      choose.append(shopLogo(key),el("span",STORES[key][0]));choose.dataset.shop=key;tabs.append(choose);
    }
    search.oninput=()=>{query=search.value.trim().toLocaleLowerCase("da-DK");paint()};
    main.append(catalogues,filters,cards,message);
    const split=el("div","","wall-shop-split");split.append(main,list.panel);
    root.append(search,tabs,split);
  }else{
    root.append(catalogues,cards,message);
    if(!board.previewMode){
      const jump=button("Indkøbsliste"+(board.wallShoppingCount===undefined?"":" ("+board.wallShoppingCount+")"),
        ()=>openWallView(board,"wall-offers",widget));
      jump.classList.add("wall-basket-jump");root.append(jump);
    }
  }
  select(selection);
}

function newsContent(root, board, items) {
  const tabs=el("div","","wall-tabs"), list=el("div","","wall-headlines");
  root.append(tabs,list);
  const api=(action,url="")=>board._hass.callWS({type:"tiny_liveboard/news_archive",profile:board.newsProfileName(),action,url});
  let saved=[],filter="";
  const filters=[["","Alle"],["Indland","Indland"],["Udland","Udland"],["Trafik","Vejr & trafik"],["Teknologi","Teknologi"],["*","Gemte"]];
  const paint=()=>{
    tabs.replaceChildren();
    for(const [key,label] of filters){
      const choice=button(label+(key==="*"&&saved.length?" ("+saved.length+")":""),()=>{filter=key;paint()});
      choice.setAttribute("aria-pressed",String(filter===key));tabs.append(choice);
    }
    const matches=filter==="*"?saved:items.filter(item=>!filter||
      (filter==="Trafik"?/trafik|vejr/i:new RegExp(filter,"i")).test([item.source,item.publisher,...(item.categories||[])].join(" ")));
    list.replaceChildren();
    for(const [index,item] of matches.slice(0,40).entries()){
      const article=el("article","","wall-panel");
      article.append(el("small",[item.publisher||item.source,
        item.published?dateText(item.published*1000,board._hass.config?.time_zone||"UTC",{day:"numeric",month:"short"})+" "+timeText(item.published*1000,board._hass.config?.time_zone||"UTC"):""].filter(Boolean).join(" · "),"wall-muted"));
      if(index===0&&item.image){
        try {
          const imageURL=new URL(item.image);
          if(imageURL.protocol==="https:"&&!imageURL.username&&!imageURL.password){
            const image=el("img");image.src=imageURL.href;image.alt="";image.referrerPolicy="no-referrer";
            image.onerror=()=>image.remove();article.append(image);
          }
        } catch {}
      }
      article.append(el("h3",item.title));
      if(item.body)article.append(el("p",item.body.slice(0,index===0?300:135)));
      article.append(button("Læs artiklen",()=>board.showNews(matches,index)));
      if(item.url&&filter!=="*"){
        const flag=button(saved.some(row=>row.url===item.url)?"Gemt":"Gem artikel",async()=>{
          flag.disabled=true;
          try {await api("save",item.url);saved=(await api("list")).items||[];paint();}
          catch {flag.textContent="Kunne ikke gemmes";flag.disabled=false;}
        });
        article.append(flag);
      }
      list.append(article);
    }
    if(!list.childElementCount)list.append(el("p","Ingen artikler i denne visning.","wall-muted"));
  };
  paint();
  void api("list").then(result=>{if(root.isConnected){saved=result.items||[];paint()}},()=>{});
}

function agendaForm(zone, date, profile, board, saved) {
  const toolbar=el("div","","wall-agenda-tools");
  const form=el("form","","wall-agenda-form");
  form.hidden=true;
  const status=el("p","","wall-agenda-status");
  status.setAttribute("role","status");
  const guidance=el("p","","wall-muted");
  guidance.hidden=true;
  const target=el("select"),kind=el("select");
  target.required=true;
  target.setAttribute("aria-label","Kalender");
  kind.setAttribute("aria-label","Type");
  kind.add(new Option("Aftale med klokkeslæt","timed"));
  kind.add(new Option("Heldagsbegivenhed","day"));
  kind.add(new Option("Fødselsdag · årlig","birthday"));
  const field=(type,value="",limit=0)=>{
    const node=el("input");
    node.type=type;
    node.value=value;
    if(limit)node.maxLength=limit;
    return node;
  };
  const title=field("text","",300),start=field("date"),end=field("date");
  const from=field("time","09:00"),to=field("time","10:00");
  const location=field("text","",300),notes=el("textarea");
  notes.maxLength=2000;
  notes.rows=2;
  title.required=start.required=true;
  start.max=end.max="9998-12-30";
  const wrap=(name,node)=>{
    const label=el("label");
    label.append(el("span",name),node);
    return label;
  };
  const lastDay=wrap("Slutdato (sidste dag)",end),starts=wrap("Fra kl.",from),ends=wrap("Til kl.",to);
  function mode() {
    const timed=kind.value==="timed", birthday=kind.value==="birthday";
    lastDay.hidden=birthday;end.required=!birthday;
    starts.hidden=ends.hidden=!timed;from.required=to.required=timed;
    end.min=start.value;
  }
  kind.onchange=mode;
  start.onchange=()=>{if(end.value<start.value)end.value=start.value;mode()};
  const add=button("+ Ny aftale",()=>{
    if(!form.hidden)return;
    start.value=end.value=date();
    if(preferredId)target.value=preferredId;
    status.textContent="";
    form.hidden=false;
    mode();
    title.focus();
  });
  const save=button("Gem i kalender",null);
  save.type="submit";
  const cancel=button("Annuller",()=>{form.reset();form.hidden=true;mode();add.focus()});
  const actions=el("div","","wall-agenda-tools");
  actions.append(save,cancel);
  form.append(wrap("Kalender",target),wrap("Type",kind),wrap("Titel",title),wrap("Startdato",start),lastDay,starts,ends,
    wrap("Sted (valgfrit)",location),wrap("Noter (valgfrit)",notes),actions);
  const local=el("small","Tidszone: "+zone),defaultLabel=el("small");
  const google=el("a","Åbn Google Kalender ↗","wall-button wall-offer-link");
  google.href="https://calendar.google.com/";google.target="_blank";google.rel="noopener noreferrer";
  toolbar.append(add,defaultLabel,local,google);
  let preferredId="";
  let busy=false;
  form.onsubmit=async event=>{
    event.preventDefault();
    if(busy||!target.value)return;
    const type=kind.value;
    const startDate=start.value, targetId=target.value;
    const until=type==="birthday"?startDate:type==="day"?offsetDay(end.value,1):end.value;
    busy=save.disabled=cancel.disabled=true;
    status.textContent="Gemmer…";
    try{
      await board._hass.callWS({type:"tiny_liveboard/calendar_create",profile,entity:targetId,
        summary:title.value,start:startDate,end:until,start_time:from.value,end_time:to.value,
        all_day:type!=="timed",birthday:type==="birthday",location:location.value,description:notes.value});
      form.reset();form.hidden=true;
      status.textContent="Gemt i kalenderen.";
      saved(type==="birthday"?null:startDate);
      add.focus();
    }catch(error){status.textContent=error?.message||"Kunne ikke gemme. Kontrollér kalenderen, før du prøver igen."}
    finally{busy=false;save.disabled=!target.value;cancel.disabled=false}
  };
  function targets(items,preferred) {
    preferredId=items.some(item=>item.id===preferred)?preferred:"";
    defaultLabel.textContent=preferredId?"Nye aftaler: "+items.find(item=>item.id===preferredId).name:"";
    const selected=target.value,next=items.map(({id,name})=>new Option(name,id));
    if(JSON.stringify([...target.options].map(option=>[option.value,option.text]))!==JSON.stringify(next.map(option=>[option.value,option.text]))){
      target.replaceChildren(...next);
      if(next.some(option=>option.value===selected))target.value=selected;
    }
    save.disabled=busy||!target.value;
    guidance.hidden=!!target.value;
    guidance.textContent="Vælg en kalender med skriveadgang i Studio → Datakilder → Kalender. Hvis kalenderen allerede er valgt, skal du kontrollere Home Assistants skriveadgang og deling i Google.";
    add.disabled=!target.value;
  }
  add.disabled=true;
  return {nodes:[toolbar,form,status,guidance],targets};
}

function agendaContent(root,board,dialog) {
  const zone=board._hass.config?.time_zone||"UTC";
  const profile=board.newsProfileName();
  const today=()=>dayKey(new Date(),zone);
  let start=today(),month=start.slice(0,7),generation=0,days=[],monthButtons=[];
  const grid=el("div","","wall-agenda-days"),side=el("aside","","wall-agenda-sidebar"),layout=el("div","","wall-agenda");
  const upcoming=el("div","","wall-upcoming");
  const editor=agendaForm(zone,()=>start,profile,board,date=>{
    board.agendaState=null;
    board.refreshAgendaWidgets();
    if(date){start=date;month=date.slice(0,7)}
    paint();
  });
  layout.append(grid,side);root.append(...editor.nodes,layout);
  function paint() {
    grid.replaceChildren();
    days=Array.from({length:4},(_,index)=>{
      const key=offsetDay(start,index), date=new Date(key+"T12:00:00Z");
      const col=el("section","","wall-panel");
      col.append(el("h3",dateText(date,zone,{weekday:"long",day:"numeric",month:"short"})));
      if(key===today())col.classList.add("today");
      const list=el("div");col.append(list);grid.append(col);return [key,list];
    });
    const first=new Date(month+"-01T12:00:00Z"),next=new Date(first);
    next.setUTCMonth(next.getUTCMonth()+1);
    const goMonth=delta=>{
      const target=new Date(first);target.setUTCMonth(target.getUTCMonth()+delta);
      month=target.toISOString().slice(0,7);start=month+"-01";paint();
    };
    const navigation=el("div","","wall-month-nav");
    const previous=button("‹",()=>goMonth(-1)),following=button("›",()=>goMonth(1));
    previous.setAttribute("aria-label","Forrige måned");following.setAttribute("aria-label","Næste måned");
    navigation.append(previous,el("strong",dateText(first,zone,{month:"long",year:"numeric"})),following);
    const dates=el("div","","wall-month");
    for(const label of ["M","T","O","T","F","L","S"])dates.append(el("small",label));
    for(let i=0;i<(first.getUTCDay()+6)%7;i++)dates.append(el("span"));
    monthButtons=[];
    for(let d=first;d<next;d=new Date(d.getTime()+86400000)){
      const key=d.toISOString().slice(0,10), label=dateText(d,zone,{dateStyle:"full"});
      const select=button(String(d.getUTCDate()),()=>{start=key;paint()});
      select.setAttribute("aria-label",label);
      select.setAttribute("aria-pressed",String(key===start));
      dates.append(select);monthButtons.push([key,select,label]);
    }
    side.replaceChildren(navigation,dates,button("I dag",()=>{start=today();month=start.slice(0,7);paint()}),
      el("h3","Næste begivenheder"),upcoming);
    upcoming.textContent="Henter kalender…";
    void load();
  }
  async function load() {
    const current=++generation;
    const nextMonth=new Date(month+"-01T12:00:00Z");
    nextMonth.setUTCMonth(nextMonth.getUTCMonth()+1);
    try{
      const result=await board._hass.callWS({type:"tiny_liveboard/calendar",profile,start:month+"-01",
        end:offsetDay(nextMonth.toISOString().slice(0,10),7)});
      if(current!==generation||!dialog.open)return;
      editor.targets(result.writable||[],result.preferred);
      const events=result.items||[];
      const occurs=(event,day)=>event.startDay<=day&&(event.endDay||event.startDay)>=day;
      for(const [key,select,label] of monthButtons){
        const relevant=events.filter(event=>occurs(event,key));
        select.classList.toggle("wall-has-event",relevant.length>0);
        const holidays=relevant.filter(event=>event.holiday).map(event=>event.title);
        select.classList.toggle("wall-holiday",holidays.length>0);
        select.setAttribute("aria-label",[label,...holidays].join(" · "));
        select.title=holidays.join(", ");
      }
      for(const [day,list] of days){
        const relevant=events.filter(event=>occurs(event,day));
        list.replaceChildren();
        relevant.forEach((event,index)=>{
          const item=el("div","","wall-event");item.dataset.tint=String(index%4);
          if(event.holiday)item.classList.add("wall-holiday");
          item.append(el("strong",event.holiday?"Helligdag":event.allDay?"Hele dagen":timeText(event.when*1000,zone)),
            el("span",event.title));
          if(event.location)item.append(el("small",event.location));
          list.append(item);
        });
        if(!relevant.length)list.append(el("p",result.unavailable?"Kalender utilgængelig":"Ingen aftaler","wall-muted"));
      }
      upcoming.replaceChildren();
      for(const event of events.filter(event=>event.until*1000>Date.now()&&(event.endDay||event.startDay)>=start).slice(0,6))
        upcoming.append(el("p",dateText(event.when*1000,zone,{day:"numeric",month:"short"})+" · "+
          (event.holiday?"Helligdag":event.allDay?"Hele dagen":timeText(event.when*1000,zone))+" · "+event.title));
      if(!upcoming.childElementCount)upcoming.textContent="Ingen kommende begivenheder i perioden.";
      if(result.unavailable)upcoming.append(el("p","En valgt kalender er midlertidigt utilgængelig.","wall-muted"));
    }catch{
      if(current===generation&&dialog.open)upcoming.textContent="Kalenderen kunne ikke hentes.";
    }
  }
  paint();
  const timer=setInterval(()=>{
    if(!dialog.isConnected||!dialog.open){clearInterval(timer);return}
    if(!document.hidden)void load();
  },120000);
  dialog.addEventListener("close",()=>clearInterval(timer),{once:true});
}

export function paintWallStatus(root, board, widget, force=false) {
  const zone=board._hass.config?.time_zone||"UTC", state=validState(board._hass,widget.entity);
  const date=new Date(),day=dayKey(date,zone);
  const marker=[Math.floor(date.getTime()/60000),zone,state?.state,state?.attributes?.temperature,navigator.onLine].join("/");
  if(!force&&root.wallMarker===marker)return;
  root.wallMarker=marker;
  const label=el("span",(dateText(date,zone,{weekday:"long",day:"numeric",month:"short",year:"numeric"})+" · Uge "+weekNumber(day)).toUpperCase(),"wall-date");
  const clock=el("strong",timeText(date,zone),"wall-clock");
  const value=state?.attributes?.temperature;
  const [icon,condition]=weather(state?.state);
  const right=el("div","","wall-status-right");
  if(state)right.append(el("span",[icon,n(value)===null?"":number(value)+(state.attributes.temperature_unit||""),condition].filter(Boolean).join(" ")));
  if(!navigator.onLine)right.append(el("small","Offline"));
  root.replaceChildren(label,clock,right);
}

export function openWallView(board, kind, widget={}, items=[]) {
  const titles={calendar:"Kalender","wall-weather":"Vejrudsigt","wall-prices":"Priser & statistik · el & benzin",
    "wall-offers":"Ugens tilbud",news:"Nyheder · seneste overskrifter"};
  const dialog=el("dialog","","news-reader wall-detail");
  const header=el("header");
  const heading=el("h2",titles[kind]);heading.id="wall-detail-title";
  header.append(heading,button("× Luk",()=>dialog.close()));
  dialog.setAttribute("aria-labelledby",heading.id);
  const root=el("div","","wall-view-body");dialog.append(header,root);
  if(!board.wallLayout)dialog.classList.add("wall-modal");
  board.showDashboardDialog(dialog);
  if(kind==="calendar")agendaContent(root,board,dialog);
  if(kind==="wall-weather")weatherContent(root,board,widget,true);
  if(kind==="wall-prices")priceContent(root,board,widget,true);
  if(kind==="wall-offers")shopContent(root,board,widget,true);
  if(kind==="news")newsContent(root,board,items);
}

export function paintWallTile(root,board,widget) {
  if(widget.kind==="wall-status"){paintWallStatus(root,board,widget,true);return}
  root.classList.add("wall-tile-body");
  if(widget.kind==="wall-weather")weatherContent(root,board,widget,false);
  if(widget.kind==="wall-prices")priceContent(root,board,widget,false);
  if(widget.kind==="wall-offers")shopContent(root,board,widget,false);
}

export const wallCSS = `
.board.wall-dashboard{
  --wall-bg:#101827;--wall-surface:#1a293a;--wall-border:#35495b;--wall-text:#f2f6fa;--wall-muted:#a8b8c8;
  color:var(--wall-text);background:radial-gradient(ellipse at 48% 5%,#273e51 0%,#142233 56%,var(--wall-bg) 85%);
  font-family:system-ui,sans-serif;
}
.board.wall-dashboard .camera,.board.wall-dashboard .ha-widget:not([data-kind="news"]):not([data-kind="wall-status"]){
  background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:14px;
}
.board.wall-dashboard .camera{background:#0b1521}
.board.wall-dashboard .camera-display-name{bottom:8px;left:8px;border-radius:20px;padding:7px 12px}
.board.wall-dashboard .camera[data-live="true"] .camera-display-name::after{content:"  ·  LIVE ●";color:#ff6961;font-weight:700}
.board.wall-dashboard .camera[hidden],.board.wall-dashboard .ha-widget[hidden]{display:none!important}
.board.wall-dashboard .ha-widget[data-kind="wall-status"]{border-radius:0;background:var(--wall-surface);border-bottom:1px solid var(--wall-border)}
.wall-status-content{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:center;padding:0 1.75vw!important;overflow:hidden}
.wall-date{font-size:clamp(10px,1.3vw,21px);font-weight:650;color:var(--wall-muted)}
.wall-clock{font-size:clamp(20px,3.1vw,56px);font-variant-numeric:tabular-nums;line-height:1}
.wall-status-right{justify-self:end;text-align:right;font-size:clamp(10px,1.2vw,20px)}
.board.wall-dashboard .widget-title{text-transform:uppercase;font-weight:680;flex:none;font-size:clamp(11px,1.3vw,24px);padding:10px 12px}
.board.wall-dashboard .widget-expandable.widget-titled>.widget-title{padding-inline:12px 48px;min-height:0}
.board.wall-dashboard .widget-fullscreen{left:auto;right:4px;top:3px;min-width:36px;min-height:34px;background:#23374c;border:1px solid var(--wall-border)}
.board.wall-dashboard .camera .capture-tools{top:12px;bottom:auto;right:auto;left:12px;border-radius:24px!important}
.wall-camera-toolbar{position:absolute;top:12px;right:12px;z-index:16;display:flex;gap:6px}
.wall-card-icon{display:none}
.board.wall-dashboard .wall-card-icon{display:inline-flex;color:#9fc4e5;vertical-align:middle;margin-right:8px;--mdc-icon-size:1.04em}
.wall-camera-toolbar.wall-camera-compact{left:8px;right:8px;top:8px;gap:4px;justify-content:flex-end;align-items:flex-start}
.wall-camera-compact .wall-button,.wall-camera-quality{font-size:clamp(10px,1vw,15px);background:#15263be8}
.wall-camera-compact .wall-button{min-height:36px;padding:4px 8px}
.wall-camera-quality{margin-right:auto;white-space:nowrap;color:#d9e8f4;border-radius:6px;padding:5px 8px}
.wall-camera-quality[hidden]{display:none}
.wall-camera-feedback{background:#15263be8;border-radius:6px;padding:5px 8px;max-width:45%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:.8em}
.wall-camera-feedback:empty,.wall-camera-toolbar:not(.wall-camera-compact) .wall-camera-feedback{display:none}
.wall-agenda-next{display:block;color:#a8d7fc;border-radius:5px;background:#263f55;padding:5px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wall-camera-toolbar[hidden],.wall-camera-toolbar button[hidden]{display:none}
.wall-button{color:inherit;background:#24374a;border:1px solid var(--wall-border,#35495b);border-radius:8px;min-height:36px;padding:4px 12px}
.wall-button[aria-pressed=true]{background:#365571}
.wall-button:focus-visible,.wall-detail a:focus-visible{outline:2px solid #8cc9ff}
.board.wall-dashboard .ha-widget[data-kind="news"]{border-top:1px solid var(--wall-border);font-size:clamp(12px,1.35vw,22px)}
.wall-news-open{color:inherit;font-weight:700;background:var(--wall-surface);border:0;min-height:36px;padding:0 12px;align-self:stretch}
.wall-tile-body{padding:0 12px 10px!important;font-size:clamp(10px,1vw,18px)}
.board.wall-dashboard .widget-agenda{padding:0 12px;font-size:clamp(10px,1vw,18px)}
.board.wall-dashboard .widget-agenda div{border-top:1px solid var(--wall-border);padding:6px 0}
.wall-muted,.wall-panel small{color:var(--wall-muted,#a8b8c8);font-size:.84em}
.wall-detail[open]{position:absolute;z-index:32;inset:auto;top:var(--wall-detail-top);left:0;width:100%!important;
 height:var(--wall-detail-height);max-width:none;max-height:none;box-sizing:border-box;margin:0;
 color:var(--wall-text);background:var(--wall-bg);border:0;border-radius:0;padding:0 1.75%;overflow:auto;
 font-size:clamp(13px,1.2vw,22px)!important;
}
.wall-detail>header{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;justify-content:space-between;
 background:var(--wall-bg);border-bottom:1px solid var(--wall-border);padding:9px 0}
.wall-detail h2,.wall-detail h3,.wall-panel h3{margin:0;text-transform:uppercase}
.wall-detail h2{font-size:1.28em}
.wall-detail h3{font-size:1em}
.wall-view-body{display:grid;gap:12px;padding:12px 0}
.wall-panel,.wall-weather-summary,.wall-day{background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:12px;padding:12px;min-width:0}
.wall-weather-summary,.wall-price-grid,.wall-headlines,.wall-agenda{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.wall-current{display:flex;align-items:center;gap:10px}
.wall-current div{display:grid;gap:2px}
.wall-current strong{font-size:2.55em;line-height:1.08;letter-spacing:-.03em}
.wall-weather-icon{font-size:2.4em}
.wall-conditions{columns:2;list-style:none;padding:0;margin:0}
.wall-conditions li{padding:6px 0;break-inside:avoid}
.wall-days{display:grid;grid-template-columns:repeat(auto-fit,minmax(58px,1fr));gap:5px;margin-top:8px}
.wall-day{display:grid;align-content:start;text-align:center;gap:3px;padding:5px}
.wall-day-icon{font-size:1.35em}
.wall-tile-body .wall-weather-summary,.wall-tile-body .wall-price-grid{grid-template-columns:1fr;gap:4px}
.wall-tile-body .wall-panel,.wall-tile-body .wall-weather-summary,.wall-tile-body .wall-day{border:0;padding:0;background:transparent}
.wall-tile-body .wall-days{grid-template-columns:repeat(5,minmax(0,1fr))}
.wall-price-value{display:block;font-size:1.12em;margin-bottom:4px}
.wall-chart{position:relative;display:flex;gap:3px;padding:6px 0;overflow:hidden}
.wall-chart-column{flex:1;min-width:0;text-align:center;display:flex;flex-direction:column;justify-content:end}
.wall-chart-column small{font-size:.65em;white-space:nowrap;overflow:hidden}
.wall-plot{height:clamp(35px,8vh,100px);position:relative;background:repeating-linear-gradient(0deg,#72869a22 0 1px,transparent 1px 25%)}
.wall-plot i{position:absolute;left:10%;width:80%;bottom:0;height:var(--point);background:#55ae7d;border-radius:3px 3px 0 0}
.wall-plot i.peak{background:#ecab4b}
.wall-chart-weather .wall-plot i{background:#507a9e55}
.wall-chart-history .wall-plot i{background:#507a9e25}
.wall-chart-line{position:absolute;inset:auto 0 19px;width:100%;height:clamp(35px,8vh,100px);pointer-events:none}
.wall-chart-weather .wall-chart-line{bottom:32px}
.wall-chart-line polyline{fill:none;stroke:#9ebbd6;stroke-width:2}

.wall-tile-body .wall-plot{height:clamp(24px,4.7vh,65px)}
.wall-tabs{display:flex;flex-wrap:wrap;gap:5px}
.wall-store-tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(98px,1fr));gap:7px}
.wall-store-tabs button{min-width:0;min-height:64px;display:grid;place-items:center;gap:4px;padding:7px}
.wall-store-tabs button[aria-pressed=true]{border-color:#7baedb;background:#2c4962}
.wall-store-logo{object-fit:contain;display:block;width:76px;height:28px;max-width:100%;border-radius:3px}
.wall-store-logo[hidden]{display:none}
.wall-store-hero{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;padding:12px;border:1px solid var(--wall-border);border-radius:10px;background:var(--wall-surface)}
.wall-store-identity{display:flex;align-items:center;gap:10px;min-width:0}
.wall-store-identity img{width:88px;height:36px;flex-shrink:0}
.wall-store-identity strong,.wall-store-identity small{display:block;overflow-wrap:anywhere}
.wall-store-identity small,.wall-offer-dates{color:#b1ccdf}
.wall-offer-link{display:inline-flex;align-items:center;text-decoration:none}
.wall-store-search{width:min(100%,360px);min-height:42px;padding:6px 12px;box-sizing:border-box;border:1px solid var(--wall-border);border-radius:8px;color:inherit;background:var(--wall-surface);font:inherit}
.wall-shop-split{display:grid;grid-template-columns:minmax(0,3fr) minmax(240px,1fr);align-items:start;gap:12px}
.wall-shop-main{min-width:0;display:grid;gap:9px}
.wall-catalogues{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:7px}
.wall-catalogues a{color:inherit;text-decoration:none;padding:7px}
.wall-catalogues a:hover,.wall-catalogues a:focus-visible{border-color:#82b5df}
.wall-catalogues .wall-store-identity img{width:45px;height:24px}
.wall-catalogues strong,.wall-catalogues small{font-size:.77em}
.wall-shop-filters:empty{display:none}
.wall-detail .wall-offer-grid{grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:10px}
.wall-detail .wall-offer-row{display:grid;align-content:start;grid-template-columns:minmax(0,1fr) minmax(46px,31%);grid-template-rows:auto auto 1fr auto;min-height:145px;background:linear-gradient(145deg,#21364a,#172435)}
.wall-detail .wall-offer-product{grid-row:1;grid-column:1/-1}
.wall-offer-brand{display:flex;align-items:center;gap:6px;color:#b1ccdf;font-size:.73em;margin-bottom:4px}
.wall-offer-brand img{width:39px;height:19px}
.wall-detail .wall-offer-row b{grid-column:1;grid-row:2;align-self:center}
.wall-product-image{grid-column:2;grid-row:2/4;width:100%;height:62px;object-fit:contain}
.wall-detail .wall-offer-row button{grid-column:1/-1;min-height:40px}
.wall-basket{position:sticky;top:66px;display:grid;gap:10px;background:linear-gradient(150deg,#22384b,#172435)}
.wall-basket h3{padding-bottom:8px;border-bottom:1px solid var(--wall-border)}
.wall-basket-store{display:flex;align-items:center;gap:7px;margin:6px 0;color:#a8cdf0;font-size:.85em}
.wall-basket-store img{width:34px;height:18px}
.wall-basket-item{display:flex;align-items:center;gap:7px;border-bottom:1px solid var(--wall-border);padding:4px 0}
.wall-basket-item label{display:flex;align-items:center;gap:6px;min-width:0;flex:1;overflow-wrap:anywhere;cursor:pointer}
.wall-basket-item label input{width:18px;height:18px;flex-shrink:0}
.wall-basket-item input:checked+span{text-decoration:line-through}
.wall-basket-item small{white-space:nowrap}
.wall-basket-item button{min-width:36px;padding:0 6px}
.wall-basket-add{display:flex;gap:5px}
.wall-basket-add input,.wall-basket textarea{box-sizing:border-box;min-width:0;width:100%;font:inherit;background:#101e2c;color:inherit;border:1px solid var(--wall-border);border-radius:8px;padding:7px}
.wall-basket-add button{white-space:nowrap;padding-inline:8px}
.wall-basket-total{display:flex;flex-wrap:wrap;justify-content:space-between;gap:5px;background:#283f55;border-radius:8px;padding:8px;font-size:.92em}
.wall-basket-share textarea{margin-top:5px}
.wall-basket-jump{margin:4px 0;align-self:start;min-height:32px}
@media(max-width:850px){.wall-shop-split{grid-template-columns:1fr}.wall-basket{position:static}}
.wall-offer-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:8px}
.wall-offer-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:11px;border:1px solid var(--wall-border);background:var(--wall-surface);border-radius:8px;min-width:0}
.wall-offer-product{min-width:0;overflow-wrap:anywhere}
.wall-offer-row b{white-space:nowrap;font-variant-numeric:tabular-nums;color:#f9dd91}
.wall-offer-row small{display:block;margin-top:3px}
.wall-tile-body .wall-offer-grid{grid-template-columns:1fr;gap:0}
.wall-tile-body .wall-store-hero{padding:4px 0;border:0;background:none}
.wall-tile-body .wall-store-identity img{width:49px;height:24px}
.wall-tile-body .wall-store-identity strong{display:none}
.wall-tile-body .wall-offer-row{border:0;border-top:1px solid var(--wall-border);padding:4px 0;border-radius:0}
.wall-tile-body .wall-offer-product strong{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden}
.wall-tile-body .wall-offer-dates{font-size:.77em;margin-top:1px}
.wall-headlines{align-items:start}
.wall-headlines article:first-child{grid-row:span 4}
.wall-headlines article img{display:block;max-height:28vh;width:100%;object-fit:cover;margin:8px 0;border-radius:8px}
.wall-headlines article p{margin:5px 0;color:var(--wall-muted)}
.wall-headlines .wall-button{margin:5px 5px 0 0}
.wall-detail.wall-modal[open]{--wall-bg:#101827;--wall-surface:#1a293a;--wall-border:#35495b;--wall-text:#f2f6fa;--wall-muted:#a8b8c8;position:fixed;inset:0;max-width:min(1200px,96vw);width:96vw!important;height:auto;max-height:92vh;margin:auto}
.wall-agenda-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.wall-agenda-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:8px;padding:10px 0}
.wall-agenda-form[hidden],.wall-agenda-form label[hidden]{display:none}
.wall-agenda-form label{display:grid;align-content:start;gap:4px;min-width:0}
.wall-agenda-form input,.wall-agenda-form select,.wall-agenda-form textarea{box-sizing:border-box;min-width:0;width:100%;min-height:44px;background:var(--wall-surface,#1b2b3a);color:inherit;border:1px solid var(--wall-border,#35495b);border-radius:8px;padding:6px;color-scheme:dark;font:inherit}
.wall-agenda-status{min-height:1.3em;margin:4px 0 10px}
.wall-month .wall-has-event{box-shadow:inset 0 -3px #68abe0}
.wall-month .wall-holiday,.wall-event.wall-holiday{color:#ffd988;border-color:#a47c38}
.wall-agenda{grid-template-columns:minmax(0,4fr) minmax(175px,1fr)}
.wall-agenda-days{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.wall-agenda-days .wall-panel{min-height:31vh}
.wall-agenda-days .today{border-color:#5b8db9}
.wall-agenda-sidebar{padding:0 8px;background:var(--wall-surface)}
.wall-month-nav{display:flex;align-items:center;justify-content:space-between}
.wall-month{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center;margin:8px 0}
.wall-month button{min-height:26px;padding:1px;font-size:.8em}
.wall-event{background:#254763;border-left:3px solid #78bdf5;border-radius:5px;margin-top:9px;padding:7px;display:grid;gap:2px;overflow-wrap:anywhere}
.wall-event[data-tint="1"]{background:#493f68;border-color:#ab95ec}
.wall-event[data-tint="2"]{background:#65522f;border-color:#f0bb58}
.wall-event[data-tint="3"]{background:#6e493b;border-color:#ec967a}
.wall-detail.media-gallery .media-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
.wall-gallery-controls{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:10px 0}
.wall-gallery-controls .wall-tabs{margin-right:auto}
.wall-gallery-controls select[hidden]{display:none}
.wall-gallery-controls button[aria-pressed=true]{background:#365571}
.wall-detail.media-gallery .media-grid section{position:relative;background:var(--wall-surface);border:1px solid var(--wall-border);border-radius:10px;overflow:hidden}
.wall-media-type{position:absolute;z-index:1;top:6px;left:6px;background:#102033e8;padding:4px 7px;border-radius:4px;font-size:.73em;pointer-events:none}
.wall-detail.media-gallery .media-grid img,.wall-detail.media-gallery .media-grid video{aspect-ratio:16/9;object-fit:contain}
@media(max-width:700px){
  .wall-detail .wall-weather-summary,.wall-detail .wall-price-grid,.wall-detail .wall-headlines,.wall-agenda{grid-template-columns:1fr}
  .wall-headlines article:first-child{grid-row:auto}
  .wall-agenda-days,.wall-detail.media-gallery .media-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .wall-agenda-days .wall-panel{min-height:0}
}
`;
