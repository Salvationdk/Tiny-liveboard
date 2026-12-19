export function manualBoardChoices(model){
  const collator=new Intl.Collator("da",{sensitivity:"base"});
  return [...(model?.profiles?.values()||[])].sort((a,b)=>collator.compare(a.title,b.title)||collator.compare(a.name,b.name));
}

export function neighboringBoard(rows,active,direction){
  if(rows.length<2||Math.abs(direction)!==1)return null;
  const index=rows.findIndex(row=>row.name===active);
  const target=index<0?(direction>0?0:rows.length-1):(index+direction+rows.length)%rows.length;
  return rows[target].name;
}

export function swipeBoard(start,end){
  if(!start||!end||start.id!==end.id||end.time-start.time>750||end.time<start.time)return 0;
  const dx=end.x-start.x,dy=end.y-start.y;
  if(Math.abs(dx)<55||Math.abs(dx)<Math.abs(dy)*1.6)return 0;
  return dx<0?1:-1;
}

export function boardSwitchControls(doc,{state,onSelect}){
  const create=(tag,text)=>{
    const node=doc.createElement(tag);
    if(text)node.textContent=text;
    return node;
  };
  const root=create("div"),toggle=create("button","LiveBoard"),menu=create("div");
  const select=create("select"),apply=create("button","Skift"),auto=create("button","Følg automatisk");
  const pad=create("div","Stryg til næste eller forrige"),status=create("output");
  let down=null,busy=false,lastChoices="",opened=false,lastActive=null;
  root.className="tl-board-switch";
  menu.className="tl-board-switch-menu";
  pad.className="tl-board-swipe";
  status.setAttribute("role","status");
  select.setAttribute("aria-label","Vælg LiveBoard");
  for(const button of [toggle,apply,auto])button.type="button";
  toggle.setAttribute("aria-expanded","false");
  const refresh=()=>{
    const {rows,active,manual,locked,available}=state();
    root.hidden=!available||rows.length===0;
    const key=JSON.stringify(rows);
    if(key!==lastChoices){
      const selection=select.value;
      select.replaceChildren();
      for(const row of rows){
        const option=create("option",row.title===row.name?row.title:row.title+" · "+row.name);
        option.value=row.name;
        select.append(option);
      }
      select.value=rows.some(row=>row.name===selection)?selection:
        rows.some(row=>row.name===active)?active:rows[0]?.name||"";
      lastChoices=key;
    }
    if(active!==lastActive&&rows.some(row=>row.name===active))select.value=active;
    lastActive=active;
    const blocked=locked||busy||!available;
    apply.disabled=select.disabled=blocked;
    auto.disabled=blocked||!manual;
    pad.hidden=blocked||rows.length<2;
    toggle.setAttribute("aria-expanded",String(opened));
    menu.hidden=!opened;
  };
  const choose=async name=>{
    if(busy||state().locked||!state().available)return;
    busy=true;status.textContent="";refresh();
    try{
      await onSelect(name);
      status.textContent=name===null?"Automatisk valg er aktivt.":"LiveBoard er skiftet.";
    }catch(error){status.textContent=error?.message||"LiveBoard kunne ikke skiftes.";}
    finally{busy=false;refresh()}
  };
  toggle.onclick=()=>{opened=!opened;refresh();if(opened&&!select.disabled)select.focus()};
  root.onkeydown=event=>{
    if(event.key==="Escape"&&opened){opened=false;refresh();toggle.focus();event.stopPropagation();}
  };
  apply.onclick=()=>{if(select.value)void choose(select.value)};
  auto.onclick=()=>void choose(null);
  const point=event=>({id:event.pointerId,x:event.clientX,y:event.clientY,time:event.timeStamp});
  pad.onpointerdown=event=>{
    if(!event.isPrimary||event.pointerType!=="touch")return;
    down=point(event);
    pad.setPointerCapture?.(event.pointerId);
  };
  pad.onpointercancel=()=>{down=null};
  pad.onpointerup=event=>{
    const dir=swipeBoard(down,point(event));down=null;
    const {rows,active}=state(), name=neighboringBoard(rows,active,dir);
    if(name)void choose(name);
  };
  menu.append(select,apply,auto,pad,status);
  root.append(toggle,menu);
  refresh();
  return {root,refresh};
}

export const boardSwitchCSS=`
.tl-board-switch{position:relative;display:inline-block}
.tl-board-switch[hidden],.tl-board-switch [hidden]{display:none!important}
.tl-board-switch-menu{position:absolute;inset:calc(100% + 4px) 0 auto auto;width:clamp(170px,42vw,250px);
  display:grid;gap:4px;padding:8px;box-sizing:border-box;background:var(--tl-bg,#10141d);
  border:1px solid var(--tl-accent,#38bdf8);border-radius:8px;color:var(--tl-text,#fff)}
.tl-board-switch-menu select{width:100%;min-width:0;font:inherit}
.tl-board-swipe{touch-action:pan-y;user-select:none;text-align:center;padding:8px;border:1px dashed currentColor}
.tl-board-switch-menu output{font-size:.8rem;overflow-wrap:anywhere}
`;
