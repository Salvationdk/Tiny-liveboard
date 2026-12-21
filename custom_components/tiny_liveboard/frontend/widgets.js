import {framePaths} from "./photo-frame.js?v=0.1.81";
import {STORES, WALL_KINDS} from "./wall.js?v=0.1.81";
import {debugEvent, errorKind} from "./diagnostics.js?v=0.1.81";
import {cloneConfig} from "./compat.js?v=0.1.81";

export const widgetKinds = [
  ["lovelace", "Lovelace-kort"], ["news","Nyhedsbjælke"],
  ["wall-time-profiles","Tidsstyrede profiler"],["wall-status","Vægpanel · dato og ur"],["wall-morning-controls","Smart Home · hurtigbetjening"],["wall-weather","Vejrudsigt"],["wall-radar","DMI nedbørsradar"],["wall-prices","El- og benzinpriser"],["wall-offers","Ugens tilbud"],
  ["clock","Ur"], ["calendar","Kalender"], ["text","Tekst"], ["image","Billede eller billedramme"], ["state", "Sensor eller status"],
  ["toggle", "Tænd / sluk"], ["button", "Trykknap"], ["brightness", "Lysstyrke"],
  ["temperature", "Termostat"], ["history", "Historikgraf"], ["gauge", "Måleinstrument"]
];

export function widgetConfigured(widget) {
  if (widget.kind === "lovelace") return validCard(widget.card);
  return ["news","clock","calendar","text","image",...WALL_KINDS].includes(widget.kind) || !!widget.entity;
}

export function appendOptions(select, options, value) {
  for (const [key, label] of options) select.add(new Option(label, key));
  select.value = value;
}

const widgetDomains = {
  toggle: ["light", "switch", "fan", "input_boolean"],
  button: ["button", "input_button"],
  brightness: ["light"],
  temperature: ["climate"]
};

const registryCache=new WeakMap();
function entityRegistries(hass){
  const connection=hass.connection||hass;
  if(!registryCache.has(connection)){
    const list=type=>hass.callWS({type}).then(rows=>Array.isArray(rows)?rows:[]).catch(()=>[]);
    registryCache.set(connection,Promise.all([
      list("config/entity_registry/list"),
      list("config/device_registry/list"),
      list("config/area_registry/list")
    ]));
  }
  return registryCache.get(connection);
}
export function entityPicker(hass, selected, onChange, {
  domains, multiple = false, placeholder = "Vælg entitet", title = "Entitet"
} = {}) {
  const label = document.createElement("label");
  label.textContent = title;
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Søg efter navn eller ID";
  search.setAttribute("aria-label", search.placeholder);
  const select = document.createElement("select");
  select.setAttribute("aria-label", placeholder);
  select.multiple = multiple;
  if (multiple) select.size = 5;
  const choices = Object.entries(hass.states)
    .filter(([id]) => !domains || domains.includes(id.split(".")[0]))
    .map(([id, state]) => [id, state.attributes?.friendly_name || id])
    .sort((a, b) => a[1].localeCompare(b[1], "da"));
  const preview=document.createElement("span");
  preview.className="entity-choice-status";preview.setAttribute("role","status");
  const filterPanel=document.createElement("details"),summary=document.createElement("summary");
  summary.textContent="Filtrér entiteter";filterPanel.append(summary);
  const filters={};
  for(const [key,name] of [["domain","Entitetstype"],["area","Område"],["device","Enhed"],["integration","Integration"]]){
    const field=document.createElement("select");
    field.setAttribute("aria-label",name);
    field.add(new Option("Alle · "+name,""));
    field.onchange=()=>update();
    filters[key]=field;filterPanel.append(field);
  }
  const entityData=new Map();
  for(const type of [...new Set(choices.map(([id])=>id.split(".")[0]))].sort()){
    filters.domain.add(new Option(type,type));
  }
  filterPanel.ontoggle=async()=>{
    if(!filterPanel.open||filterPanel.dataset.loaded)return;
    filterPanel.dataset.loaded="true";
    const [entities,devices,areas]=await entityRegistries(hass);
    const groups={
      device:new Map(devices.map(device=>[device.id,device.name_by_user||device.name||device.id])),
      area:new Map(areas.map(area=>[area.area_id,area.name])),
      integration:new Map()
    };
    const deviceArea=new Map(devices.map(device=>[device.id,device.area_id]));
    for(const entity of entities){
      if(entity.platform)groups.integration.set(entity.platform,entity.platform);
      entityData.set(entity.entity_id,{area:entity.area_id||deviceArea.get(entity.device_id),device:entity.device_id,integration:entity.platform});
    }
    for(const [key,options] of Object.entries(groups)){
      for(const [id,name] of [...options].sort((a,b)=>a[1].localeCompare(b[1],"da")))filters[key].add(new Option(name,id));
      filters[key].disabled=!options.size;
    }
    update();
  };
  const update = () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
        const matches = choices.filter(([id, name]) => {
      const metadata=entityData.get(id)||{};
      return terms.every(term=>(name+" "+id).toLowerCase().includes(term))&&
        (!filters.domain.value||id.startsWith(filters.domain.value+"."))&&
        ["area","device","integration"].every(key=>!filters[key].value||metadata[key]===filters[key].value);
    });
    const ids = new Set([...selected, ...matches.slice(0, 16).map(([id]) => id)]);
    select.replaceChildren();
    if (!multiple) select.add(new Option(placeholder, ""));
    for (const id of ids) {
      const name = hass.states[id]?.attributes?.friendly_name || id;
      select.add(new Option(name === id ? id : name + " (" + id + ")", id, false, selected.includes(id)));
    }
    if (!multiple) select.value = selected[0] || "";
    const id=selected[0],state=hass.states[id];
    preview.replaceChildren();
    if(state){
      const icon=document.createElement("ha-icon");
      const value=state.attributes?.icon||"mdi:information-outline";
      if(/^mdi:[a-z0-9-]+$/.test(value))icon.setAttribute("icon",value);
      icon.setAttribute("aria-hidden","true");
      preview.append(icon,document.createTextNode(" "+state.state+(state.attributes?.unit_of_measurement?" "+state.attributes.unit_of_measurement:"")));
    }else if(id)preview.textContent="Entiteten er utilgængelig";
  };
  search.oninput = update;
  select.onchange = () => {
    selected = Array.from(select.selectedOptions, option => option.value).filter(Boolean);
    onChange(selected);
    update();
  };
  update();
  if (!multiple) Object.defineProperty(label, "value", {
    get: () => selected[0] || "",
    set: value => {
      selected = value ? [value] : [];
      search.value = "";
      update();
    }
  });
  label.append(search, filterPanel, select, preview);
  return label;
}

const validCard = card => typeof card?.type === "string" && !!card.type.trim();

function cardsInView(view) {
  const list = value => Array.isArray(value) ? value : [];
  return [...list(view.cards), ...list(view.sections).flatMap(section => list(section?.cards))]
    .filter(validCard);
}

function touchTarget(element) {
  if (element.localName === "button") element.type = "button";
  element.style.minHeight = "44px";
  element.style.minWidth = "44px";
  return element;
}

export function existingCards(hass, onCard, placement) {
  const field = document.createElement("fieldset");
  field.className = "studio-card-picker";
  const dashboard = document.createElement("select");
  const views = document.createElement("select");
  dashboard.setAttribute("aria-label", "Home Assistant-betjeningspanel");
  views.setAttribute("aria-label", "Visning i betjeningspanelet");
  const dashboards = new Map(Object.values(hass.panels || {})
    .filter(panel => panel?.component_name === "lovelace" && panel.url_path && panel.url_path !== "lovelace")
    .map(panel => [panel.url_path, panel.title || panel.url_path]));
  appendOptions(dashboard, [["", "Standarddashboard"], ...dashboards], "");
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Søg efter kort, entitet eller type";
  search.setAttribute("aria-label", search.placeholder);
  const grid = document.createElement("div");
  grid.className = "studio-card-grid";
  const load = document.createElement("button");
  load.textContent = "Genindlæs kort";
  const useView = document.createElement("button");
  useView.textContent = "Tilføj visning som kortstak";
  const reference = document.createElement("button");
  reference.textContent = "Vis original som webside";
  const status = document.createElement("output");
  status.setAttribute("role", "status");
  let loadedViews = [], choices = [], originalUrl = "", started = false;
  const drawCards = () => {
    const query = search.value.trim().toLocaleLowerCase("da-DK");
    grid.replaceChildren();
    const shown = choices.filter(card => [card.title, card.name, card.entity, card.type]
      .some(value => String(value||"").toLocaleLowerCase("da-DK").includes(query)));
    for (const card of shown.slice(0, 100)) {
      const name = card.title || card.name || card.entity || card.type;
      const tile = document.createElement("div");
      tile.className = "studio-card-option";
      const grip = document.createElement("div");
      grip.className = "studio-card-grip";
      const glyph = document.createElement("ha-icon");
      const icon = {entities:"format-list-bulleted",tile:"view-grid-outline",camera:"cctv",
        "picture-entity":"image-outline","weather-forecast":"weather-partly-cloudy",calendar:"calendar-outline",
        markdown:"text-box-outline","history-graph":"chart-line"};
      glyph.setAttribute("icon","mdi:"+(icon[card.type]||"card-outline"));
      glyph.setAttribute("aria-hidden","true");
      const title = document.createElement("strong"), type = document.createElement("small");
      title.textContent = name; type.textContent = card.type;
      grip.append(glyph,title,type);
      if(placement){
        grip.draggable = true;
        grip.title = "Træk kortet ind på layoutet";
        grip.ondragstart = event => {
          placement.begin(card);
          event.dataTransfer.effectAllowed = "copy";
          event.dataTransfer.setData("text/plain","Tiny LiveBoard-kort");
        };
        grip.ondragend = placement.clear;
        grip.onpointerdown = event => {
          if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
          grip.setPointerCapture(event.pointerId);
          placement.begin(card);
        };
        grip.onpointerup = event => {
          if(event.pointerType!=="touch"&&event.pointerType!=="pen")return;
          placement.clear();
          const point = placement.point(event.clientX,event.clientY);
          if(point)onCard(cloneConfig(card),point);
        };
        grip.onpointercancel = placement.clear;
      }
      const add = touchTarget(document.createElement("button"));
      add.textContent = "Tilføj";
      add.setAttribute("aria-label","Tilføj "+name);
      add.onclick = ()=>onCard(cloneConfig(card));
      tile.append(grip,add);grid.append(tile);
    }
    status.textContent = choices.length
      ? (shown.length ? shown.length+" kort"+(shown.length>100?" · afgræns med søgning":"") : "Ingen kort matcher søgningen.")
      : loadedViews.length ? "Denne visning har ingen faste kort." : "";
  };
  const drawView = () => {
    const view = loadedViews[views.value];
    choices = view ? cardsInView(view) : [];
    views.hidden = !loadedViews.length;
    search.hidden = useView.hidden = !choices.length;
    const base = dashboard.value || "lovelace";
    const viewPath = view?.path || views.value;
    originalUrl = view && /^[a-z0-9_-]+$/i.test(base) && /^[a-z0-9_-]+$/i.test(viewPath)
      ? "/" + base + "/" + viewPath : "";
    reference.hidden = !originalUrl;
    drawCards();
  };
  const loadCards = async () => {
    started = true;
    load.disabled = dashboard.disabled = true;
    loadedViews = [];
    views.replaceChildren();
    search.value = "";
    drawView();
    status.textContent = "Henter betjeningspanelet…";
    try {
      const url_path = dashboard.value;
      const config = await hass.callWS({type: "lovelace/config", ...(url_path ? {url_path} : {})});
      loadedViews = Array.isArray(config.views) ? config.views : [];
      debugEvent("studio", "lovelace_views", loadedViews.length ? "loaded" : "empty", {views: loadedViews.length});
      appendOptions(views, loadedViews.map((view, i) => [String(i), view?.title || "Visning " + (i + 1)]), "0");
      drawView();
      if (!loadedViews.length) status.textContent = "Ingen gemte visninger fundet. Vælg et andet panel eller indsæt kortets YAML.";
    } catch (error) {
      debugEvent("studio", "lovelace_views", errorKind(error));
      status.textContent = error?.code === "unauthorized"
        ? "Du har ikke adgang til dette betjeningspanel."
        : "Panelet kunne ikke hentes. Automatisk genererede paneler kan kræve et gemt layout.";
    } finally {
      load.disabled = dashboard.disabled = false;
    }
  };
  dashboard.onchange = load.onclick = loadCards;
  views.onchange = drawView;
  search.oninput = drawCards;
  field.loadInitial = () => {
    if(started)return;
    void loadCards();
    void hass.callWS({type:"lovelace/dashboards/list"}).then(rows=>{
      if(!field.isConnected||!Array.isArray(rows))return;
      const selected=dashboard.value;
      for(const row of rows){
        if(typeof row?.url_path==="string"&&row.url_path&&row.url_path!=="lovelace")
          dashboards.set(row.url_path,row.title||row.url_path);
      }
      dashboard.replaceChildren();
      appendOptions(dashboard,[["","Standarddashboard"],...dashboards],selected);
    }).catch(()=>{});
  };
  useView.onclick = () => { if (choices.length) onCard({type: "vertical-stack", cards: cloneConfig(choices)}); };
  reference.onclick = () => { if (originalUrl) onCard({type: "iframe", url: originalUrl}); };
  drawView();
  const controls = document.createElement("div"), actions = document.createElement("div");
  controls.className = "studio-card-controls";
  actions.className = "studio-card-actions";
  for (const control of [dashboard, views, search, load, useView, reference]) touchTarget(control);
  controls.append(dashboard,views,search);
  actions.append(load,useView,reference);
  field.append(controls,grid,status,actions);
  return field;
}

const templates = [
  ["tile", "Flise"], ["entities", "Entiteter"], ["glance", "Overblik"],
  ["history-graph", "Historikgraf"], ["weather-forecast", "Vejrudsigt"],
  ["thermostat", "Termostat"], ["media-control", "Medieafspiller"],
  ["markdown", "Tekst (Markdown)"]
];
const multipleTemplates = ["entities", "glance", "history-graph"];
const templateDomains = {"weather-forecast": ["weather"], thermostat: ["climate"], "media-control": ["media_player"]};

function cardEditor(hass, widget, change) {
  const editor = document.createElement("div");
  const method = document.createElement("select");
  method.setAttribute("aria-label", "Sådan indsættes Lovelace-kortet");
  appendOptions(method, [["existing", "Fra mit HA-dashboard"], ["template", "Enkel kortskabelon"], ["code", "Indsæt kortets YAML eller JSON"]], widget.card ? "code" : "existing");
  const body = document.createElement("div");
  const setCard = card => {
    change("card", card);
    debugEvent("studio", "lovelace_config", "applied");
  };
  const draw = () => {
    body.replaceChildren();
    if (method.value === "existing") {
      const picker=existingCards(hass, card => {
        setCard(card);
        method.value = "code";
        draw();
      });
      body.append(picker);
      picker.loadInitial();
      return;
    }
    if (method.value === "template") {
      const type = document.createElement("select");
      type.setAttribute("aria-label", "Kortskabelon");
      appendOptions(type, templates, "tile");
      const fields = document.createElement("div");
      const paint = () => {
        const kind = type.value;
        const card = {type: kind};
        fields.replaceChildren();
        if (kind === "markdown") {
          const content = document.createElement("textarea");
          content.placeholder = "Indhold til tekstkort";
          content.setAttribute("aria-label", content.placeholder);
          content.oninput = () => { card.content = content.value; };
          fields.append(content);
        } else {
          fields.append(entityPicker(hass, [], ids => {
            if (multipleTemplates.includes(kind)) card.entities = ids;
            else card.entity = ids[0];
          }, {domains: templateDomains[kind], multiple: multipleTemplates.includes(kind)}));
        }
        const apply = document.createElement("button"), status = document.createElement("small");
        apply.textContent = "Anvend skabelon";
        status.setAttribute("role", "status");
        apply.onclick = () => {
          if (!(card.content?.trim() || card.entity || card.entities?.length)) {
            status.textContent = kind === "markdown" ? "Skriv kortets tekst." : "Vælg mindst én entitet.";
            return;
          }
          setCard(card);
          method.value = "code";
          draw();
        };
        fields.append(apply, status);
      };
      type.onchange = paint;
      body.append(type, fields);
      paint();
      return;
    }
    const code = document.createElement("textarea");
    code.setAttribute("aria-label", "Lovelace-konfiguration");
    code.placeholder = "Indsæt ét kort fra Home Assistants kodeeditor";
    code.value = widget.card ? JSON.stringify(widget.card, null, 2) : "";
    code.rows = 6;
    const apply = document.createElement("button"), status = document.createElement("small");
    apply.textContent = "Anvend kortkode";
    status.setAttribute("role", "status");
    code.oninput = () => code.setCustomValidity("Anvend kortkoden, før du gemmer.");
    apply.onclick = async () => {
      apply.disabled = code.disabled = true;
      try {
        const card = await hass.callWS({type: "tiny_liveboard/parse_card", source: code.value});
        debugEvent("studio", "lovelace_parse", "accepted");
        if (!editor.isConnected) return;
        setCard(card);
        code.setCustomValidity("");
        status.textContent = "Kortet er klar.";
      } catch (error) {
        debugEvent("studio", "lovelace_parse", errorKind(error));
        code.setCustomValidity("Kunne ikke læse kortet. Angiv ét kort med type i YAML eller JSON.");
      } finally {
        apply.disabled = code.disabled = false;
        if (code.isConnected) code.reportValidity();
      }
    };
    body.append(code, apply, status);
  };
  method.onchange = draw;
  editor.append(method, body);
  draw();
  return editor;
}

function contentInputs(widget,change,sources){
  const fields=document.createDocumentFragment();
  const field=(key,title,type,fallback)=>{
    const label=document.createElement("label"),control=document.createElement(Array.isArray(type)?"select":type==="textarea"?"textarea":"input");
    label.textContent=title;
    if(Array.isArray(type))appendOptions(control,type,widget[key]??fallback);
    else if(type==="checkbox"){
      control.type="checkbox";control.checked=widget[key]??fallback;
    }else{
      if(type!=="textarea")control.type=type;
      control.value=widget[key]??fallback;
      if(type==="number"){control.min=5;control.max=300}
      if(type==="url")control.type="text";
      control.maxLength=2048;
    }
    if(key==="frameImages"){
      control.rows=4;
      control.placeholder="/local/ferie/strand.jpg";
      control.oninput=()=>control.setCustomValidity(framePaths(control.value)?"":"Brug højst 40 billedstier under /local/ uden links eller parametre.");
    }
    if(key==="frameSeconds")control.required=true;
    control.onchange=()=>{
      if(key==="frameImages")control.oninput();
      if(control.reportValidity())change(key,type==="checkbox"?control.checked:type==="number"?Number(control.value):control.value);
    };
    label.append(control);fields.append(label);
  };
  if(widget.kind==="news"){
    field("morningNews","Vis nyheder som billedkort","checkbox",false);
    field("newsSpeed","Sekunder pr. gennemløb","number",60);
    field("newsDirection","Rulleretning",[["left","Mod venstre"],["right","Mod højre"],["none","Stille"]],"left");
    for(const [key,label,fallback] of [["newsHeadline","Overskrift",true],["newsDescription","Beskrivelse",false],
      ["newsDate","Dato og tidspunkt",false],["newsIcon","Kildeikon",true],["newsName","Kildenavn",false],
      ["newsClock","Ur og dato i bjælken",true],["newsCalendar","Kalender og gemte nyheder",false]])field(key,label,"checkbox",fallback);
    const label=document.createElement("label"),search=document.createElement("input"),select=document.createElement("select");
    label.textContent="Vælg egne kilder · tomt valg følger profilen";
    search.type="search";search.placeholder="Søg i nyhedskilder";
    select.multiple=true;select.size=5;
    const paint=()=>{
      select.replaceChildren();
      for(const source of sources)if(widget.newsFeeds?.includes(source)||source.toLowerCase().includes(search.value.toLowerCase())){
        select.add(new Option(source,source,false,widget.newsFeeds?.includes(source)));
      }
    };
    search.oninput=paint;select.onchange=()=>change("newsFeeds",[...select.selectedOptions].slice(0,20).map(option=>option.value));
    paint();label.append(search,select);fields.append(label);
  }else if(widget.kind==="clock"){
    field("clockFormat","Tidsformat",[["24","24 timer"],["12","12 timer"]],"24");
    field("clockDate","Vis dato","checkbox",true);
    field("clockStyle","Urtype",[["digital","Digital"],["analog","Analog"],["standby","Nattilstand / Standby"]],"digital");
    field("clockSeconds","Vis sekunder","checkbox",false);
    field("clockDateStyle","Datoformat",[["short","Kort"],["long","Lang"],["full","Med ugedag"]],"long");
    field("clockZone","Tidszone",[["local","Home Assistant"],["Europe/Copenhagen","Danmark"],["Europe/London","London"],["America/New_York","New York"],["Asia/Tokyo","Tokyo"],["UTC","UTC"]],"local");
  }else if(widget.kind==="text"){
    field("text","Tekst","textarea","");
  }else if(widget.kind==="image"){
    field("imageUrl","Billedadresse (HTTPS eller /local/…)","url","");
    field("frameImages","Billedramme · én /local/-sti pr. linje (erstatter enkeltbilledet)","textarea","");
    field("frameSeconds","Sekunder pr. billede (5–300)","number",30);
    field("imageFit","Tilpas billede",[["contain","Vis hele billedet"],["cover","Fyld feltet"]],"contain");
  }
  return fields;
}

export function widgetInputs(hass, widget, change, sources=[]) {
  const fragment = document.createDocumentFragment();
  if(widget.kind==="wall-time-profiles"){
    fragment.append("Viser TimeSwitch-planen for skærmlinket. Vælg Skærme og profiler for at redigere ugeplanen.");
    return fragment;
  }
  if(widget.kind==="wall-morning-controls"){
    fragment.append(entityPicker(hass,widget.wallDevices||[],ids=>change("wallDevices",ids.slice(0,8)),
      {domains:["switch","light","fan","input_boolean","button","input_button","media_player",
        "sensor","climate","cover","alarm_control_panel"],multiple:true,title:"Op til 8 enheder til hurtigbetjening"}));
    return fragment;
  }
  if(["wall-status","wall-weather"].includes(widget.kind)){
    fragment.append(entityPicker(hass,widget.entity?[widget.entity]:[],ids=>change("entity",ids[0]||""),
      {domains:["weather"],title:"Vejr fra Home Assistant",placeholder:"Automatisk valg af vejrentitet"}));
    if(widget.kind==="wall-status"){
      for(const [key,domains,title] of [
        ["wallTravel",["sensor"],"Køretid i topbjælken (valgfri sensor)"],
        ["wallMessage",["sensor","input_text"],"Dynamisk besked i topbjælken (valgfri)"],
      ])fragment.append(entityPicker(hass,widget[key]?[widget[key]]:[],ids=>change(key,ids[0]||""),{domains,title}));
      const navLabel=document.createElement("label"),nav=document.createElement("input");
      nav.type="checkbox";nav.checked=widget.wallNavigation===true;
      nav.onchange=()=>change("wallNavigation",nav.checked);
      navLabel.append(nav,document.createTextNode(" Vis topmenu med genveje"));fragment.append(navLabel);
      const label=document.createElement("label"),motion=document.createElement("input");
      motion.type="checkbox";motion.checked=widget.wallMotionAlert!==false;
      motion.onchange=()=>change("wallMotionAlert",motion.checked);
      label.append(motion,document.createTextNode(" Vis bevægelsesbesked ved kameraaktivitet"));fragment.append(label);
      fragment.append(entityPicker(hass,widget.wallDevices||[],ids=>change("wallDevices",ids.slice(0,8)),
        {domains:["switch","light","input_boolean","media_player"],multiple:true,title:"Enheder i topbjælken (valgfri)"}));
    }
    if(widget.kind==="wall-weather"){
      for(const [key,domains,title] of [
        ["weatherWarning",["sensor","binary_sensor"],"Varselsentitet for det valgte vejrsted (valgfri)"],
        ["weatherSun",["sun"],"Solentitet for det valgte vejrsted (valgfri)"],
      ])fragment.append(entityPicker(hass,widget[key]?[widget[key]]:[],ids=>change(key,ids[0]||""),{domains,title}));
    }
    return fragment;
  }
  if(widget.kind==="wall-prices"){
    const label=document.createElement("label"),region=document.createElement("select");
    label.textContent="Elprisområde";
    appendOptions(region,[["auto","Automatisk efter HA-placering"],["DK1","DK1 · Vestdanmark"],["DK2","DK2 · Østdanmark"]],widget.priceRegion||"auto");
    region.onchange=()=>change("priceRegion",region.value);label.append(region);fragment.append(label);
    for(const [key,title] of [["entity","Egen elprissensor (valgfri)"],["fuelEntity","Egen benzinprissensor (valgfri)"]])
      fragment.append(entityPicker(hass,widget[key]?[widget[key]]:[],ids=>change(key,ids[0]||""),{domains:["sensor"],title}));
    return fragment;
  }
  if(widget.kind==="wall-offers"){
    const hint=document.createElement("p");
    hint.textContent="REMA 1000 og Netto hentes automatisk. Andre kæder vises, når en tilkoblet sensor leverer gyldige varer med pris, eget produktbillede og fra- og til-dato.";
    fragment.append(hint);
    for(const [key,name] of Object.entries(STORES))
      fragment.append(entityPicker(hass,widget.offerSources?.[key]?[widget.offerSources[key]]:[],ids=>{
        const sources={...widget.offerSources};
        if(ids.length)sources[key]=ids[0];else delete sources[key];
        change("offerSources",sources);
      },{domains:["sensor"],title:name}));
    return fragment;
  }
  if (widget.kind === "lovelace") {
    fragment.append(cardEditor(hass, widget, change));
  } else if(["news","clock","calendar","text","image"].includes(widget.kind)){
    if(widget.kind==="clock"){
      const optional=document.createElement("div");
      optional.hidden=widget.clockStyle!=="standby";
      optional.append(entityPicker(hass,widget.entity?[widget.entity]:[],ids=>change("entity",ids[0]||""),
        {domains:["weather"],title:"Vejr i standby (valgfrit)",placeholder:"Ingen valgt vejrentitet"}));
      fragment.append(contentInputs(widget,(key,value)=>{
        change(key,value);
        if(key==="clockStyle")optional.hidden=value!=="standby";
      },sources),optional);
    }else fragment.append(contentInputs(widget,change,sources));
  } else {
    fragment.append(entityPicker(hass, widget.entity ? [widget.entity] : [],
      ids => change("entity", ids[0] || ""), {
        domains: widgetDomains[widget.kind],
        placeholder: "Vælg entitet"
      }));
  }
  return fragment;
}

let cardHelpers;
const resourceLists = new WeakMap();
const loadedResources = new Map();

async function getCardHelpers(hass) {
  if (!cardHelpers) cardHelpers = (async () => {
    if (typeof window.loadCardHelpers !== "function") {
      // Use HA's lazy loader when the custom panel opened before a Lovelace dashboard.
      const resolver = customElements.get("partial-panel-resolver")?.prototype;
      const panel = {component_name: "lovelace", url_path: "lovelace"};
      const route = resolver?._getRoutes?.call({hass}, {lovelace: panel})?.routes?.lovelace;
      if (route?.load) await route.load();
    }
    if (typeof window.loadCardHelpers !== "function") throw Error("Lovelace loader unavailable");
    const helpers = await window.loadCardHelpers();
    if (typeof helpers?.createCardElement !== "function") throw Error("Lovelace loader unavailable");
    return helpers;
  })().catch(err => { cardHelpers = null; throw err; });
  return cardHelpers;
}

function loadCustomResources(hass) {
  // Coalesce concurrent requests per HA connection, never cache a denial or
  // a stalled lookup. Ignore a late resource list after the six-second limit.
  const key = hass.connection || hass;
  if (!resourceLists.has(key)) {
    let timer, expired = false;
    const timeout = new Promise(resolve => {
      timer = setTimeout(() => { expired = true; resolve(); }, 6000);
    });
    const load = Promise.resolve().then(() => hass.callWS({type:"lovelace/resources"}))
      .then(rows => { if (!expired) return installResources(rows); })
      .catch(() => debugEvent("dashboard", "lovelace_resources", "failed"));
    resourceLists.set(key, Promise.race([load, timeout]).finally(() => {
      clearTimeout(timer);
      resourceLists.delete(key);
    }));
  }
  return resourceLists.get(key);
}

async function installResources(resources) {
  if (!Array.isArray(resources)) return;
  for (const resource of resources) {
    if (typeof resource?.url !== "string" || !resource.url.trim()) continue;
    let url;
    try { url = new URL(resource.url, location.href); } catch { continue; }
    if (!["http:", "https:"].includes(url.protocol) || loadedResources.has(url.href)) continue;
    if (resource.type === "module") {
      loadedResources.set(url.href, import(url.href).catch(() => { loadedResources.delete(url.href); }));
    } else if (["css", "js"].includes(resource.type)) {
      const tag = resource.type === "css" ? "link" : "script";
      let element = Array.from(document.head.querySelectorAll(tag)).find(el => (el.href || el.src) === url.href);
      if (!element) {
        element = document.createElement(tag);
        if (tag === "link") { element.rel = "stylesheet"; element.href = url.href; }
        else element.src = url.href;
        loadedResources.set(url.href, new Promise(resolve => {
          element.onload = () => resolve();
          element.onerror = () => { loadedResources.delete(url.href); element.remove(); resolve(); };
          document.head.append(element);
        }));
      }
    }
  }
  await Promise.all(loadedResources.values());
}

function containsCard(value, matches) {
  if (!value || typeof value !== "object") return false;
  if (typeof value.type === "string" && matches(value.type)) return true;
  return Object.values(value).some(child => containsCard(child, matches));
}

// A copied view is a plain vertical stack. Give each child its own failure
// boundary, including later HA state updates. Keep decorated stacks with HA.
function copiedStack(hass, configs) {
  const stack = document.createElement("div");
  stack.setAttribute("role", "group");
  stack.setAttribute("aria-label", "Kortstak");
  stack.style.cssText = "display:flex;flex-direction:column;gap:var(--vertical-stack-card-gap,8px)";
  const updates = configs.map(config => {
    const slot = document.createElement("div");
    slot.style.minWidth = "0";
    stack.append(slot);
    let card;
    function failed(error) {
      card = null;
      debugEvent("dashboard", "lovelace_child", errorKind(error));
      const message = document.createElement("span");
      message.setAttribute("role", "status");
      message.textContent = "Kortet kunne ikke vises. ";
      const retry = touchTarget(document.createElement("button"));
      retry.textContent = "Prøv igen";
      retry.onclick = mount;
      slot.replaceChildren(message, retry);
    }
    async function mount() {
      slot.textContent = "Henter kort…";
      try {
        card = await createCard(hass, config);
        // A module may have loaded while the panel received a new HA session.
        card.hass = hass;
        card.style.maxWidth = "100%";
        slot.replaceChildren(card);
      } catch (error) { failed(error); }
    }
    void mount();
    return () => {
      if (!card) return;
      try { card.hass = hass; } catch (error) { failed(error); }
    };
  });
  Object.defineProperty(stack, "hass", {set(next) {
    if (next === hass) return;
    hass = next;
    for (const update of updates) update();
  }});
  return stack;
}

async function createCard(hass, config) {
  if (!validCard(config)) throw Error("Missing card type");
  if (config.type === "vertical-stack" && Array.isArray(config.cards) && config.cards.length &&
      Object.keys(config).every(key => key === "type" || key === "cards")) {
    return copiedStack(hass, config.cards);
  }
  if (containsCard(config, type => /^custom:tiny-liveboard(?:-(?:card|board|panel)(?:-\d+)?)?$/i.test(type))) {
    throw Error("Recursive LiveBoard card");
  }
  const helpers = await getCardHelpers(hass);
  if (containsCard(config, type => type.startsWith("custom:") && !customElements.get(type.slice(7)))) {
    await loadCustomResources(hass);
  }
  const card = helpers.createCardElement(cloneConfig(config));
  if (!card || card.localName === "hui-error-card") throw Error("Lovelace card unavailable");
  return card;
}

export async function buildCard(hass, config) {
  const card = await createCard(hass, config);
  card.hass = hass;
  return card;
}
