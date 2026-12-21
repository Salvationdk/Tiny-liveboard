import {miniatureArtwork} from "./board-schematic.js?v=0.1.81";
import {boardTemplates,buildBoardTemplate} from "./board-templates.js?v=0.1.81";

const captions={"wall-time-profiles":"Tidsprofiler","wall-morning-controls":"Hurtigbetjening","wall-status":"Status","wall-prices":"Energi","wall-offers":"Tilbud",image:"Billedramme","clock":"Ur","calendar":"Kalender","wall-weather":"Vejr","wall-radar":"Radar","news":"Nyheder"};
import {overviewCameraInset} from "./board-layout.js?v=0.1.81";

const element=(doc,tag,text)=>{
  const node=doc.createElement(tag);
  if(text)node.textContent=text;
  return node;
};
const setBox=(el,box)=>Object.assign(el.style,{
  left:box.x+"%",top:box.y+"%",width:box.w+"%",height:box.h+"%",
});

const groups=new Map([
  ["overview",new Set(["camera-agenda","morning-dk","morning-mist","today"])],
  ["rest",new Set(["standby","photo-frame"])],
]);
const choices=[["all","Alle"],["overview","Infotavler"],["focus","Fokusvisninger"],["rest","Standby og billeder"]];
const matches=(item,filter)=>filter==="all"||(filter==="focus"?!groups.get("overview").has(item.id)&&
  !groups.get("rest").has(item.id):groups.get(filter).has(item.id));

export function templatePicker(doc,{readDraft,readWeather,canApply,onApply,onBrowse=()=>{}}){
  const root=element(doc,"div"),controls=element(doc,"div"),diagram=element(doc,"div");
  const help=element(doc,"p","Vælg en skabelon og se placeringen af kortene. Anvend erstatter kort og placeringer i udkastet, ikke det gemte layout. Du kan fortryde.");
  const name=element(doc,"select"),orientation=element(doc,"select");
  name.setAttribute("aria-label","Layoutskabelon");
  orientation.setAttribute("aria-label","Skabelonens skærmretning");
  for(const item of boardTemplates){
    const option=element(doc,"option",item.title);
    option.value=item.id;
    name.append(option);
  }
  for(const [id,title] of [["landscape","Liggende"],["portrait","Stående"]]){
    const option=element(doc,"option",title);
    option.value=id;
    orientation.append(option);
  }
  name.value=boardTemplates[0].id;
  orientation.value="landscape";
  const apply=element(doc,"button","Anvend i udkast"),summary=element(doc,"p"),status=element(doc,"output");
  apply.type="button";apply.className="studio-template-apply";
  help.className="studio-template-intro";summary.className="studio-template-summary";
  status.setAttribute("role","status");
  root.className="studio-template-picker";
  controls.className="studio-template-controls";
  diagram.className="studio-template-preview";
  diagram.setAttribute("aria-hidden","true");
  let signature="",blocked=false,activeFilter="all";
  const makePatch=()=>buildBoardTemplate(name.value,readDraft(),{
    orientation:orientation.value,weatherEntity:readWeather(),
  });
  const browse=element(doc,"button","Åbn designbibliotek");
  const gallery=element(doc,"div"),grid=element(doc,"div"),close=element(doc,"button","Tilbage");
  const heading=element(doc,"h3","Designbibliotek"),count=element(doc,"span");
  const headingBar=element(doc,"div"),filters=element(doc,"nav");
  headingBar.className="tl-library-heading";headingBar.append(heading,count,close);
  count.className="tl-library-count";count.setAttribute("aria-live","polite");
  filters.className="tl-library-filters";filters.setAttribute("aria-label","Skabelonkategorier");
  const intro=element(doc,"p","Se layoutet uden kameraer eller private data. Et valg ændrer ikke dit udkast.");
  gallery.className="tl-library";
  grid.className="tl-library-grid";
  gallery.hidden=true;
  browse.type=close.type="button";
  browse.setAttribute("aria-expanded","false");browse.className="studio-template-browse";
  gallery.append(headingBar,intro,filters,grid);
  const hide=(restoreFocus=true)=>{
    if(gallery.hidden)return;
    gallery.hidden=true;
    browse.setAttribute("aria-expanded","false");
    root.dataset.browserOpen="false";
    onBrowse(false);
    if(restoreFocus)browse.focus?.();
  };
  close.onclick=()=>hide();
  for(const [key,label] of choices){
    const button=element(doc,"button",label);
    button.type="button";button.dataset.filter=key;
    button.onclick=()=>{
      if(activeFilter===key)return;
      activeFilter=key;renderGallery();grid.scrollTop=0;
    };
    filters.append(button);
  }
  gallery.onkeydown=e=>{
    if(e.key==="Escape"){e.stopPropagation();hide()}
  };
  function renderGallery(){
    const base=readDraft(),weatherEntity=readWeather();
    const items=boardTemplates.filter(item=>matches(item,activeFilter));
    count.textContent=items.length+" af "+boardTemplates.length+" skabeloner";
    for(const button of filters.children)button.setAttribute("aria-pressed",String(button.dataset.filter===activeFilter));
    grid.replaceChildren();
    for(const item of items){
      const patch=buildBoardTemplate(item.id,base,{orientation:orientation.value,weatherEntity});
      const tile=element(doc,"button"),mini=element(doc,"span");
      tile.type="button";
      tile.setAttribute("aria-pressed",String(name.value===item.id));
      tile.setAttribute("aria-label",item.title);
      tile.setAttribute("aria-describedby","tl-template-description-"+item.id);
      tile.dataset.template=item.id;
      mini.className="tl-mini";
      mini.dataset.orientation=orientation.value;
      mini.setAttribute("aria-hidden","true");
      mini.style.backgroundColor=patch.theme?.themebg||"#031224";
      const cameras=Object.keys(patch.layout).filter(id=>patch.visibility[id]);
      const inset=overviewCameraInset(patch.layout,cameras);
      const draw=(box,kind,title,overlay=false)=>{
        const cell=element(doc,"i");
        cell.dataset.kind=kind;
        setBox(cell,box);
        cell.style.borderColor=patch.theme?.themeaccent||"#308bba";
        if(overlay)cell.style.zIndex="1";
        if(title)cell.title=title;
        const drawing=miniatureArtwork(doc,kind);
        if(drawing){cell.append(drawing)}
        else if(title)cell.textContent=title;
        mini.append(cell);
      };
      for(const id of cameras){
        draw(patch.layout[id],"camera",id===inset?.secondary?"Billed-i-billede":id==="c0"?"Kamera 1":"Kamera 2",id===inset?.secondary);
      }
      for(const w of patch.widgets){
        draw(w,w.kind,w.morningNews?"Billednyheder":captions[w.kind]||w.title);
      }
      const description=element(doc,"small",item.description);
      description.id="tl-template-description-"+item.id;
      description.className="tl-template-description";
      tile.append(element(doc,"b",item.title),mini,description);
      tile.onclick=()=>{name.value=item.id;hide();name.onchange();apply.focus?.()};
      grid.append(tile);
    }
  }
  browse.onclick=()=>{
    if(!gallery.hidden){hide();return}
    renderGallery();
    gallery.hidden=false;
    browse.setAttribute("aria-expanded","true");
    root.dataset.browserOpen="true";
    onBrowse(true);
    (grid.querySelector?.('[aria-pressed="true"]')||grid.querySelector?.("button"))?.focus();
  };
  const refresh=()=>{
    const active=canApply();
    apply.disabled=!active;
    if(!active)status.textContent="Afslut live-redigeringen for at anvende en skabelon.";
    else if(blocked)status.textContent="";
    blocked=!active;
    const patch=makePatch();
    const next=JSON.stringify([name.value,orientation.value,patch]);
    if(next===signature)return;
    signature=next;
    if(!gallery.hidden)renderGallery();
    diagram.dataset.orientation=orientation.value;
    diagram.replaceChildren();
    diagram.style.background=patch?.theme?.themebg||"";
    if(!patch)return;
    const cameras=Object.keys(patch.layout).filter(id=>patch.visibility[id]);
    const inset=overviewCameraInset(patch.layout,cameras);
    const boxes=[...cameras.map(id=>({
      caption:id===inset?.primary?"Hovedkamera":id===inset?.secondary?"Billed-i-billed":id==="c0"?"Kamera 1":"Kamera 2",
      box:patch.layout[id],inset:id===inset?.secondary,
    })),...patch.widgets.map(widget=>({caption:widget.morningNews?"Billednyheder":captions[widget.kind]||widget.title,box:widget}))];
    for(const {caption,box,inset} of boxes){
      const label=element(doc,"span",caption);
      setBox(label,box);
      if(inset)label.style.zIndex="1";
      if(patch.theme)Object.assign(label.style,{background:patch.theme.themesurface,
        color:patch.theme.themetext,borderColor:patch.theme.themeaccent});
      diagram.append(label);
    }
    const selected=boardTemplates.find(item=>item.id===name.value);
    const count=Object.values(patch.visibility).filter(Boolean).length;
    summary.textContent=selected.description+
      (selected.id==="camera-agenda"&&!count?" Ingen synlige, opsatte kameraer; aftaler og vejret får pladsen.":"");
  };
  name.onchange=orientation.onchange=()=>{status.textContent="";refresh()};
  apply.onclick=()=>{
    if(!canApply()){
      refresh();
      return;
    }
    const patch=makePatch();
    if(!patch)return;
    onApply(patch);
    status.textContent="Anvendt i udkastet. Vælg Gem for at beholde ændringen, eller Fortryd.";
    refresh();
  };
  controls.append(name,orientation);
  root.append(help,controls,summary,diagram,apply,status,browse,gallery);
  refresh();
  return {root,refresh,close:()=>hide(false)};
}

export const templatePickerCSS=`
.studio-template-picker{display:grid;gap:6px;min-width:0}
 .tl-library[hidden]{display:none}
.tl-library{display:grid;min-width:0;gap:8px;grid-template-columns:minmax(0,1fr);padding:10px;border:1px solid #33789b;background:#041425;color:#f0f9ff;border-radius:12px}
.tl-library-grid{grid-auto-rows:max-content;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px;padding:3px}
.tl-library-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.tl-library-heading h3{margin:0;font-size:clamp(16px,1.5vw,25px)}
.tl-library-count{font-size:.86em;color:#bed9ed}
.tl-library-filters{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.editor .tl-library-filters button[aria-pressed=true]{background:#135481;border-color:#76d5ff;color:#f0fbff}
.tl-library-grid b{font-size:clamp(13px,1.1vw,18px)}
.tl-template-description{font-size:.8em;line-height:1.26;color:#b9daef;overflow-wrap:anywhere}
 .studio-template-picker[data-browser-open=true] .studio-template-preview,
.studio-template-picker[data-browser-open=true] .studio-template-intro,
.studio-template-picker[data-browser-open=true] .studio-template-summary,
.studio-template-picker[data-browser-open=true] .studio-template-apply,
.studio-template-picker[data-browser-open=true] .studio-template-browse,
.studio-template-picker[data-browser-open=true] output{display:none}
.tl-library-heading h3{margin-inline-end:auto}
@media(max-width:1049px){.tl-library-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:640px){.tl-library-grid{grid-template-columns:minmax(0,1fr)}}
.studio-template-picker .tl-library-grid button{max-height:none!important;height:auto!important;display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;gap:6px;min-width:0;height:auto;padding:8px;border:1px solid #30678b;border-radius:10px;background:linear-gradient(130deg,#103354,#031122);color:#eafaff;text-align:left;white-space:normal;cursor:pointer}
.tl-library-grid button[aria-pressed=true],.tl-library-grid button:focus-visible{border-color:#6bfaff;box-shadow:inset 0 0 14px #14c9ec66;outline:1px solid #6bfaff}
.tl-mini{flex:none;position:relative;display:block;width:100%;aspect-ratio:16/9;border-radius:5px;overflow:hidden}
.tl-mini[data-orientation=portrait]{width:48%;aspect-ratio:9/16;margin:auto}
.tl-mini i{position:absolute;box-sizing:border-box;display:grid;place-items:center;overflow:hidden;border:1px solid;border-radius:4px;font:500 10px/1 system-ui;background:linear-gradient(145deg,#153858,#081522);color:#eafaff}
.tl-mini i[data-kind=camera],.tl-mini i[data-kind=image]{background:linear-gradient(155deg,#42649d,#132538 65%,#c68846);color:#fff;font-size:16px}
.tl-mini i[data-kind=wall-prices],.tl-mini i[data-kind=wall-morning-controls]{background:linear-gradient(140deg,#094f50,#061627)}
.tl-mini i[data-kind=wall-offers]{background:linear-gradient(140deg,#674020,#161c37)}
.tl-mini i[data-kind=news]{background:linear-gradient(140deg,#413364,#111d39)}
.tl-mini .tl-mini-drawing{display:block;width:100%;height:100%;max-width:100%;max-height:100%;padding:1px;box-sizing:border-box;pointer-events:none;color:#b9eaff;opacity:.88}
.tl-mini .tl-mini-drawing path{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.tl-mini i[data-kind=wall-prices] .tl-mini-drawing,.tl-mini i[data-kind=wall-morning-controls] .tl-mini-drawing{color:#8eebc5}
.tl-mini i[data-kind=wall-offers] .tl-mini-drawing{color:#ffda8b}
.tl-mini i[data-kind=news] .tl-mini-drawing{color:#e1c4ff}
.tl-mini i[data-kind=wall-time-profiles] .tl-mini-drawing{color:#8fdefd}

.studio-template-picker p{margin:0;overflow-wrap:anywhere}
.studio-template-controls{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:4px}
.studio-template-controls select{width:100%;min-width:0}
.studio-template-preview{position:relative;width:min(100%,360px);aspect-ratio:16/9;
  align-self:start;border-radius:6px;background:var(--tl-bg,#10141d);border:1px solid var(--tl-accent,#38bdf8);overflow:hidden}
.studio-template-preview[data-orientation="portrait"]{width:min(62%,174px);aspect-ratio:9/16}
.studio-template-preview span{position:absolute;display:grid;place-items:center;overflow:hidden;
  box-sizing:border-box;border:1px solid var(--tl-accent,#38bdf8);border-radius:3px;
  color:var(--tl-text,#fff);background:var(--tl-surface,#202936);font-size:clamp(8px,2vw,12px);text-align:center}
.studio-template-picker>button{justify-self:start}
.studio-template-picker output{overflow-wrap:anywhere}
`;
