import {boardTemplates,buildBoardTemplate} from "./board-templates.js?v=0.1.78";

const captions={"wall-time-profiles":"Tidsprofiler","wall-morning-controls":"Hurtigbetjening","wall-status":"Status","wall-prices":"Energi","wall-offers":"Tilbud",image:"Billedramme","clock":"Ur","calendar":"Kalender","wall-weather":"Vejr","wall-radar":"Radar","news":"Nyheder"};
import {overviewCameraInset} from "./board-layout.js?v=0.1.78";

const element=(doc,tag,text)=>{
  const node=doc.createElement(tag);
  if(text)node.textContent=text;
  return node;
};
const setBox=(el,box)=>Object.assign(el.style,{
  left:box.x+"%",top:box.y+"%",width:box.w+"%",height:box.h+"%",
});

export function templatePicker(doc,{readDraft,readWeather,canApply,onApply}){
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
  apply.type="button";
  status.setAttribute("role","status");
  root.className="studio-template-picker";
  controls.className="studio-template-controls";
  diagram.className="studio-template-preview";
  diagram.setAttribute("aria-hidden","true");
  let signature="",blocked=false;
  const makePatch=()=>buildBoardTemplate(name.value,readDraft(),{
    orientation:orientation.value,weatherEntity:readWeather(),
  });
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
  root.append(help,controls,summary,diagram,apply,status);
  refresh();
  return {root,refresh};
}

export const templatePickerCSS=`
.studio-template-picker{display:grid;gap:6px;min-width:0}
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
