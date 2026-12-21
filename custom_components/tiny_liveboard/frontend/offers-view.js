import {cachedRequest} from "./request-cache.js?v=0.1.81";
import {el,button,n,money,dateText,dayKey,validState,dataRows} from "./wall-utils.js?v=0.1.81";
export const STORES = {
  rema: "REMA 1000",
  netto: "Netto",
  kvickly: "Kvickly",
  discount365: "365discount",
  lidl: "Lidl",
  foetex: "føtex",
};
function shopLogo(key) {
  const logo=el("img","","wall-store-logo");
  logo.alt="";
  logo.src=new URL("./store-logos/"+key+".png?v=0.1.81",import.meta.url).href;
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

export function activeOffer(item,today) {
  if(typeof item?.name!=="string"||!item.name.trim()||item.name.length>240||
    typeof item.image!=="string"||item.image.length>2048||/\s/.test(item.image)||
    typeof item.price==="string"&&!/^\d+(?:\.\d{1,2})?$/.test(item.price.trim())||
    n(item.price)===null||Number(item.price)<=0||Number(item.price)>100000||
    !offerPeriod(item)||item.valid_from>today||item.valid_until<today)return null;
  try{
    const url=new URL(item.image);
    if(url.protocol!=="https:"||url.username||url.password||url.pathname==="/"||/\.(?:pdf|html?)$/i.test(url.pathname))return null;
    return url.href;
  }catch{return null}
}

export function shopContent(root,board,widget,expanded,openOffers,onSnapshot) {
  let query="",category="",selection="all",sortMode="default",limit=48;
  const compact=!expanded&&board.cfg?.widgets?.some(w=>w?.kind==="wall-status"&&w.wallNavigation===true&&
    !w.hidden&&!w.removed&&board.scheduledVisible(w));
  const pageSize=4;
  let page=0;
  if(compact)root.classList.add("morning-offer-shelf");
  const results=new Map(),failedImages=new Set(),pending=new Set(),statuses=new Map();
  const tabs=el("div","","wall-store-tabs"),cards=el("div","","wall-offer-grid"),message=el("p","","wall-muted");
  const sourceStatus=el("p","","wall-muted");sourceStatus.setAttribute("role","status");
  const paging=el("nav","","morning-offer-pages"),pageLabel=el("span");
  paging.setAttribute("aria-label","Bladr i tilbud");
  pageLabel.setAttribute("aria-live","polite");
  const prevPage=button("‹",()=>{if(page>0){page--;cards.scrollLeft=0;paint()}});
  const nextPage=button("›",()=>{page++;cards.scrollLeft=0;paint()});
  prevPage.setAttribute("aria-label","Forrige tilbud");
  nextPage.setAttribute("aria-label","Næste tilbud");
  paging.hidden=true;paging.append(prevPage,pageLabel,nextPage);
  const filters=el("div","","wall-tabs wall-shop-filters");
  const search=el("input","","wall-store-search");
  search.type="search";search.placeholder="Søg efter en vare";search.setAttribute("aria-label","Søg efter en vare");
  const main=el("div","","wall-shop-main");
  const count=el("strong","","wall-result-count");
  count.setAttribute("aria-live","polite");
  const markets=Object.keys(STORES);
  const zone="Europe/Copenhagen";
  let loadedDay=dayKey(new Date(),zone);
  const dialog=root.closest("dialog"),profile=board.newsProfileName(),viewer=board._hass.user?.id;
  if(expanded&&dialog?.classList.contains("wall-modal")){
    dialog.style.setProperty("--wall-detail-height","100%");dialog.style.setProperty("--wall-detail-top","0px");
  }
  const live=()=>cards.isConnected&&board.newsProfileName()===profile&&board._hass.user?.id===viewer;
  let queued=false;
  function repaint(){
    if(queued)return;
    queued=true;
    requestAnimationFrame(()=>{queued=false;paint()});
  }
  function paint() {
    if(!live())return;
    const today=dayKey(new Date(),zone);
    const available=new Map();
    const valid=items=>{
      const seen=new Set();
      return items.flatMap(item=>{
        const image=activeOffer(item,today);
        if(!image||failedImages.has(image))return [];
        const key=JSON.stringify([item.name.trim().toLocaleLowerCase("da-DK"),Number(item.price),item.valid_from,item.valid_until,item.description||""]);
        if(seen.has(key))return [];
        seen.add(key);return [{item,image}];
      });
    };
    for(const key of markets){
      const state=validState(board._hass,widget.offerSources?.[key]);
      const supplied=valid(dataRows(state,["offers","items"]).slice(0,200));
      const rows=supplied.length?supplied:valid(results.get(key)||[]);
      if(rows.length)available.set(key,rows);
    }
    if(selection!=="all"&&!available.has(selection))selection="all";
    for(const control of tabs.children){
      const key=control.dataset.shop;
      control.hidden=key==="all"?available.size<2:!available.has(key);
      control.setAttribute("aria-pressed",String(key===selection));
    }
    tabs.hidden=!available.size;
    search.hidden=!available.size;
    const groups=selection==="all"?[...available]:[[selection,available.get(selection)]];
    const rows=groups.flatMap(([key,items])=>items.map((row,index)=>({key,index,...row})));
    rows.sort((a,b)=>a.index-b.index);
    filters.replaceChildren();
    const categories=[...new Set(rows.map(({item})=>item.category).filter(value=>typeof value==="string"&&value.trim()))].sort();
    if(!categories.includes(category))category="";
    if(expanded&&categories.length){
      for(const key of ["",...categories]){
        const choice=button(key||"Alle kategorier",()=>{category=key;paint()});
        choice.setAttribute("aria-pressed",String(category===key));filters.append(choice);
      }
    }
    const matching=rows.filter(({item})=>(!category||item.category===category)&&
      [item.name,item.description].some(text=>typeof text==="string"&&text.toLocaleLowerCase("da-DK").includes(query)));
    if(sortMode==="price")matching.sort((a,b)=>Number(a.item.price)-Number(b.item.price));
    if(sortMode==="expiry")matching.sort((a,b)=>a.item.valid_until.localeCompare(b.item.valid_until));
    cards.replaceChildren();
    count.textContent=matching.length+" tilbud · "+(selection==="all"?"Alle butikker":STORES[selection]);
    count.hidden=!expanded||!available.size;
    let visible=0;
    const report=()=>onSnapshot?.({visible,selection:selection==="all"?"Alle butikker":STORES[selection],
      category,matched:matching.length,pending:pending.size>0});
    report();
    const pages=Math.max(1,Math.ceil(matching.length/pageSize));
    if(compact){
      page=Math.max(0,Math.min(pages-1,page));
      paging.hidden=pages<=1;prevPage.disabled=page===0;nextPage.disabled=page>=pages-1;
      pageLabel.textContent=(page+1)+" / "+pages;
    }
    const shownRows=compact?matching.slice(page*pageSize,(page+1)*pageSize):matching.slice(0,expanded?limit:3);
    for(const {key,item,image} of shownRows){
      const row=el("article","","wall-offer-row"),product=el("div","","wall-offer-product");
      const brand=el("div","","wall-offer-brand");brand.append(shopLogo(key),el("span",STORES[key]));product.append(brand);
      product.append(el("strong",item.name));
      if(expanded&&typeof item.description==="string")product.append(el("small",item.description.slice(0,160),"wall-muted"));
      if(typeof item.note==="string"&&item.note.trim())product.append(el("small",item.note.slice(0,160),"wall-muted"));
      product.append(el("small","Gælder "+offerPeriod(item),"wall-offer-dates"));
      const visual=el("img","","wall-product-image");
      // Keep the entire offer out of view until a real picture has loaded.
      row.style.display="none";
      let shown=false;
      visual.alt=item.name;visual.referrerPolicy="no-referrer";
      visual.onerror=()=>{
        if(row.isConnected&&live()){failedImages.add(image);row.remove();repaint()}
      };
      visual.onload=()=>{
        if(!row.isConnected||!live())return;
        if(!visual.naturalWidth||!visual.naturalHeight){visual.onerror();return}
        if(dayKey(new Date(),zone)!==today){repaint();return}
        row.style.removeProperty("display");message.hidden=true;
        if(!shown){shown=true;visible++;report()}
      };
      visual.src=image;
      row.append(product,el("b",money(item.price)+" kr."),visual);
      cards.append(row);
    }
    if(expanded&&matching.length>limit)cards.append(button("Vis flere tilbud ("+(matching.length-limit)+")",()=>{limit+=48;paint()}));
    message.hidden=false;
    message.textContent=matching.length?"Henter produktbilleder…":pending.size?"Henter tilbud…":query&&available.size?"Ingen varer matcher søgningen.":
      "Ingen gyldige tilbud med billede lige nu.";
    const issues=[...new Set(statuses.values())];
    sourceStatus.hidden=!issues.length;
    sourceStatus.textContent=issues.map(status=>({
      unavailable:"En tilbudskilde er utilgængelig.",
      prej_auth:"Prej-nøglen blev afvist. Kontrollér nøglen i integrationens indstillinger.",
      prej_quota:"Prej har nået sin forespørgselsgrænse. Der prøves automatisk igen.",
      prej_unavailable:"Nogle tilbud fra Prej er midlertidigt utilgængelige."
    })[status]||"En tilbudskilde er utilgængelig.").join(" ");
  }
  async function load(key) {
    if(pending.has(key))return;
    pending.add(key);
    const cacheKey=JSON.stringify([profile,key,loadedDay]);
    const request=cachedRequest(board,"wallOffers",cacheKey,async()=>{
      let timer;
      try{
        return await Promise.race([board._hass.callWS({type:"tiny_liveboard/offers",retailer:key,profile}),
          new Promise(resolve=>{timer=setTimeout(()=>resolve({unavailable:true}),55000)})]);
      }finally{clearTimeout(timer)}
    },{limit:24,fallback:{items:[],status:"unavailable"},valid:v=>Array.isArray(v?.items)&&!v.status&&!v.unavailable});
    const result=await request;
    pending.delete(key);
    if(!live())return;
    if(cacheKey!==JSON.stringify([board.newsProfileName(),key,loadedDay])){void load(key);return}
    results.set(key,Array.isArray(result?.items)?result.items:[]);
    if(result?.unavailable||!Array.isArray(result?.items))statuses.set(key,"unavailable");
    else if(result?.status)statuses.set(key,result.status);
    else statuses.delete(key);
    repaint();
  }
  function select(key) {selection=key;category="";paint()}
  if(expanded){
    const chooseAll=button("Alle butikker",()=>select("all"));chooseAll.dataset.shop="all";tabs.append(chooseAll);
    for(const key of markets){
      const choose=button("",()=>select(key));
      choose.append(shopLogo(key),el("span",STORES[key]));choose.dataset.shop=key;tabs.append(choose);
    }
    search.oninput=()=>{query=search.value.trim().toLocaleLowerCase("da-DK");limit=48;paint()};
    const sort=el("select");sort.setAttribute("aria-label","Sortér tilbud");for(const [value,label] of [["default","Butiksrækkefølge"],["price","Laveste pris"],["expiry","Udløber først"]])sort.add(new Option(label,value));sort.onchange=()=>{sortMode=sort.value;limit=48;paint()};
    main.append(count,filters,cards,message,sourceStatus);
    root.append(search,sort,tabs,main);
  }else{
    if(compact){
      cards.tabIndex=0;
      cards.setAttribute("role","region");
      cards.setAttribute("aria-label","Aktuelle tilbud med billede");
    }
    if(compact)root.append(paging);
    root.append(cards,message,sourceStatus);
    if(!board.previewMode)root.append(button("Se alle tilbud",()=>openOffers?.()));
  }
  for(const key of markets)void load(key);
  // A card can be constructed before being attached to the dashboard.
  queueMicrotask(paint);
  let updated=Date.now();
  const sources=()=>Object.values(widget.offerSources||{}).map(id=>board._hass.states[id]);
  let previous=sources();
  const update=()=>{
    if(!live()){cleanup();cards.replaceChildren();tabs.replaceChildren();filters.replaceChildren();onSnapshot?.(null);return}
    if(document.hidden)return;
    const now=Date.now(),today=dayKey(new Date(now),zone),current=sources();
    const changed=current.some((state,index)=>previous[index]!==state);
    previous=current;
    if(loadedDay!==today||now-updated>=300000){
      if(loadedDay!==today){results.clear();statuses.clear()}
      loadedDay=today;updated=now;
      failedImages.clear();
      for(const key of markets)void load(key);
      paint();
    }else if(changed)paint();
  };
  const timer=setInterval(update,5000);
  // Danish midnight always falls on a UTC hour, including on DST change days.
  let boundary;
  const hour=()=>{
    boundary=setTimeout(()=>{if(live())hour();update()},3600000-Date.now()%3600000);
  };
  hour();
  const cleanup=()=>{clearInterval(timer);clearTimeout(boundary);document.removeEventListener("visibilitychange",update)};
  document.addEventListener("visibilitychange",update);
  dialog?.addEventListener("close",cleanup,{once:true});
}
