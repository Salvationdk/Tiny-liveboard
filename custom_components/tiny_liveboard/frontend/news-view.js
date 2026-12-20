import {newsClockEditor} from "./clocks.js?v=0.1.78";
import {mountCommunication} from "./news-communication.js?v=0.1.78";
import {el,button,dateText,timeText} from "./wall-utils.js?v=0.1.78";
function mobileQR(label,text,description) {
  const group=el("div","","wall-qr");
  const result=el("div"),show=button(label,async()=>{
    if(result.childElementCount){result.replaceChildren();return}
    show.disabled=true;
    try{
      const value=text();
      if(!value)return;
      const {renderQR}=await import("./qr.js?v=0.1.78");
      if(group.isConnected)result.append(renderQR(value,description),el("small",description));
    }catch(error){result.append(el("small",error instanceof RangeError?error.message:"QR-koden kunne ikke vises."))}
    finally{show.disabled=false}
  });
  group.append(show,result);
  return group;
}

export function newsContent(root, board, items, widget, header) {
  const dialog=root.closest("dialog");
  if(dialog?.classList.contains("wall-modal")){
    dialog.style.setProperty("--wall-detail-height","100%");dialog.style.setProperty("--wall-detail-top","0px");
    dialog.style.setProperty("max-height","100%","important");dialog.style.setProperty("max-width","100%","important");
  }
  const tabs=el("div","","wall-tabs"),list=el("div","","wall-headlines");
  const lead=el("article","","wall-panel wall-news-lead"),more=el("div","","wall-news-more"),reader=el("aside","","wall-panel wall-news-peek");
  const controls=el("div","","wall-news-controls"),search=el("input","","wall-store-search"),status=el("small","","wall-muted");
  search.type="search";search.placeholder="Søg i nyheder";search.setAttribute("aria-label","Søg i nyheder");
  status.setAttribute("role","status");
  const report=text=>{status.textContent=text;status.hidden=!text};
  const profile=board.newsProfileName();
  const api=(action,url="")=>board._hass.callWS({type:"tiny_liveboard/news_archive",profile,action,url});
  const zone=board._hass.config?.time_zone||"UTC";
  const sources=el("select");sources.setAttribute("aria-label","Nyhedskilde");
  const center=el("section","","news-center"),filtersPanel=el("nav","","news-source-list");
  filtersPanel.setAttribute("aria-label","Filtrér efter kilde");
  let archiveVersion=0;
  let saved=[],filter="",current=null,reading=0,query="",source="";
  let readingSize=18;
  try{readingSize=Math.max(14,Math.min(36,Number(localStorage.getItem("tiny-liveboard-article-size"))||18))}catch{}
  const sourceName=item=>item.publisher||item.source||"";
  const filters=[["","Alle"],["Indland","Indland"],["Udland","Udland"],["Trafik","Vejr & trafik"],["Teknologi","Teknologi"],["Sport","Sport"],["*","Gemte"]];
  const meta=item=>[item.publisher||item.source,item.published?
    dateText(item.published*1000,zone,{day:"numeric",month:"short"})+" "+timeText(item.published*1000,zone):""].filter(Boolean).join(" · ");
  function imageFor(item) {
    if(typeof item.image!=="string")return null;
    try{
      const url=new URL(item.image);
      if(url.protocol!=="https:"||url.username||url.password)return null;
      const image=el("img");image.src=url.href;image.alt="";image.loading="lazy";image.referrerPolicy="no-referrer";
      image.onerror=()=>image.remove();return image;
    }catch{return null}
  }
  function bookmark(item) {
    const marked=saved.some(row=>row.url===item.url);
    const control=button(marked?"★":"☆",async()=>{
      control.disabled=true;
      try{
        const version=++archiveVersion;
        const result=await api(marked?"delete":"save",item.url);
        const updated=Array.isArray(result?.items)?result.items:(await api("list")).items||[];
        if(!root.isConnected||version!==archiveVersion||profile!==board.newsProfileName())return;
        saved=updated;
        paint();
      }catch{report("Bogmærket kunne ikke opdateres.")}finally{control.disabled=false}
    });
    const label=marked?"Fjern bogmærke":"Gem artikel";
    control.setAttribute("aria-label",label);control.title=label;
    return control;
  }
  function peek(item) {
    const generation=++reading;
    reader.replaceChildren(el("h3","Artikel · hurtigvisning"));
    if(!item){reader.append(el("p","Vælg en artikel for at læse den her.","wall-muted"));return}
    const details=el("div","","wall-news-peek-meta");
    details.append(el("small",meta(item),"wall-muted"));
    const actions=el("div","","wall-news-reader-actions");
    const text=el("p",item.body||"Kilden leverer kun overskriften.","wall-news-preview-text");
    const setSize=delta=>{
      readingSize=Math.max(14,Math.min(36,readingSize+delta));
      text.style.fontSize=readingSize+"px";
      if(delta)try{localStorage.setItem("tiny-liveboard-article-size",String(readingSize))}catch{}
    };
    for(const [label,hint,delta] of [["A−","Mindre artikeltekst",-2],["A+","Større artikeltekst",2]]){
      const size=button(label,()=>setSize(delta));size.setAttribute("aria-label",hint);actions.append(size);
    }
    if(item.url)actions.append(bookmark(item));
    details.append(actions);setSize(0);
    reader.append(details,el("h3",item.title),text);
    const original=item.original_url||item.url;
    if(/^https?:\/\//i.test(original||"")){
      const link=el("a","Åbn hos nyhedskilden ↗","wall-button wall-offer-link");
      link.href=original;link.target="_blank";link.rel="noopener noreferrer";reader.append(link,
        mobileQR("Læs på mobil · QR",()=>link.href,"Scan linket til nyhedskilden"));
    }
    if(item.url&&!item.article_complete){
      void board._hass.callWS({type:"tiny_liveboard/news_article",profile,url:item.url}).then(data=>{
        if(generation!==reading||!reader.isConnected)return;
        const body=data?.article||data?.body;
        if(typeof body==="string"&&body!==item.title&&body.length>(item.body||"").length)text.textContent=body;
      },()=>{});
    }
  }
  function paint() {
    const names=[...new Set((filter==="*"?saved:items).map(sourceName).filter(Boolean))].sort();
    if(!names.includes(source))source="";
    sources.replaceChildren(new Option("Alle kilder",""),...names.map(name=>new Option(name,name)));
    sources.value=source;sources.hidden=!names.length;
    const pool=filter==="*"?saved:items;
    filtersPanel.replaceChildren(el("strong","Kilder"));
    for(const name of ["",...names]){
      const choice=button(name||"Alle kilder",()=>{source=name;paint()});
      choice.setAttribute("aria-pressed",String(source===name));
      choice.append(el("small",String(name?pool.filter(item=>sourceName(item)===name).length:pool.length)));
      filtersPanel.append(choice);
    }
    tabs.replaceChildren();
    for(const [key,label] of filters){
      const choice=button(label+(key==="*"&&saved.length?" ("+saved.length+")":""),()=>{filter=key;paint()});
      choice.setAttribute("aria-pressed",String(filter===key));tabs.append(choice);
    }
    const token=value=>String(value||"").toLocaleLowerCase("da-DK");
    const matches=(filter==="*"?saved:items.filter(item=>!filter||
      (filter==="Trafik"?/trafik|vejr/i:new RegExp(filter,"i")).test([item.source,item.publisher,...(item.categories||[])].join(" "))))
      .filter(item=>(!source||sourceName(item)===source)&&token([item.title,item.body,item.source,item.publisher].join(" ")).includes(query)).slice(0,40);
    current=matches.find(item=>item===current||(current?.url&&item.url===current.url))||matches[0]||null;
    lead.replaceChildren();more.replaceChildren();
    for(const [index,item] of matches.entries()){
      const card=index===0?lead:el("article","","wall-panel");
      const image=imageFor(item);
      if(image)card.append(image);
      const content=el("div");
      content.append(el("small",meta(item),"wall-muted"));
      const select=button(item.title,()=>{current=item;peek(item)});
      select.classList.add("wall-news-select");
      content.append(select);
      if(item.body)content.append(el("p",item.body.slice(0,index===0?260:115)));
      card.append(content);
      if(item.url)card.append(bookmark(item));
      if(index)more.append(card);
    }
    if(!matches.length)lead.append(el("p","Ingen artikler i denne visning.","wall-muted"));
    peek(current);
  }
  const refresh=button("Opdatér",async()=>{
    refresh.disabled=true;
    report("");
    try{
      const fresh=await board._hass.callWS({type:"tiny_liveboard/news",profile,...(widget.newsFeeds?.length?{feeds:widget.newsFeeds}:{})});
      if(root.isConnected&&profile===board.newsProfileName()){
        items=Array.isArray(fresh?.items)?fresh.items:[];
        report(board.newsFailures?.(fresh?.status)||"");paint();
      }
    }catch{report("Nyhederne kunne ikke opdateres.")}
    finally{refresh.disabled=false}
  });
  search.oninput=()=>{query=search.value.trim().toLocaleLowerCase("da-DK");paint()};
  sources.onchange=()=>{source=sources.value;paint()};
  controls.append(search,sources,refresh);
  root.append(controls);
  if(!board.previewMode&&board.mediaButton)header.insertBefore(board.mediaButton(),header.lastElementChild);
  root.classList.add("news-layout");
  mountCommunication(root,board);
  list.append(lead,more,reader);
  center.append(filtersPanel,list);
  root.append(status,tabs,center);
  // Mirror the authorized calendar tile without issuing another calendar request.
  const calendar=board.shadowRoot?.querySelector('.ha-widget[data-kind="calendar"]:not([hidden]) .widget-agenda');
  if(calendar&&dialog){
    const summary=el("aside","","news-agenda wall-panel");
    const tile=calendar.closest(".ha-widget"),user=board._hass.user?.id;
    const renderAgenda=()=>{
      if(!root.isConnected||!calendar.isConnected||user!==board._hass.user?.id||profile!==board.newsProfileName()||calendar.closest("[hidden]")){
        summary.remove();center.classList.remove("with-calendar");return;
      }
      if(!summary.isConnected){center.classList.add("with-calendar");center.append(summary)}
      summary.replaceChildren(el("h3","Kalender"));
      for(const row of calendar.children)summary.append(el("p",row.textContent,row.className==="agenda-row"?"news-event":"wall-muted"));
      if(!calendar.children.length)summary.append(el("p",calendar.textContent,"wall-muted"));
    };
    const observer=new MutationObserver(renderAgenda);
    observer.observe(tile,{attributes:true,attributeFilter:["hidden"]});
    if(tile.parentElement)observer.observe(tile.parentElement,{childList:true});
    observer.observe(calendar,{childList:true,subtree:true,characterData:true});
    dialog.addEventListener("close",()=>observer.disconnect(),{once:true});
    renderAgenda();
  }
  root.append(newsClockEditor(board));
  status.hidden=true;
  paint();
  if(!items.length)refresh.click();
  void api("list").then(result=>{
    if(root.isConnected&&!archiveVersion&&profile===board.newsProfileName()){
      saved=Array.isArray(result?.items)?result.items:[];paint();
    }
  },()=>{if(!archiveVersion)report("Arkivet er utilgængeligt.")});
}

