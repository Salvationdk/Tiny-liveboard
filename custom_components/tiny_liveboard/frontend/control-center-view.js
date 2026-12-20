// Read-only view. The caller supplies the authorized controlCenterModel result.
export function controlCenterView(model,doc=document,preview,searchState={query:""}){
  const root=doc.createElement("section");
  root.setAttribute("aria-label","Skærmoversigt");
  root.className="studio-screen-overview";
  const add=(parent,tag,value,cls)=>{const el=doc.createElement(tag);el.textContent=value;if(cls)el.className=cls;parent.append(el);return el};
  const toolbar=add(root,"div","","studio-screen-toolbar"),title=add(toolbar,"div","");
  add(title,"h2","Mine skærme");
  add(title,"p",model.online+" online · "+model.offline+" offline · "+model.total+" i alt");
  if(!model.rows.length){add(root,"p","Ingen registrerede skærme.");return root}
  const searchLabel=add(toolbar,"label","Søg blandt skærme");
  const search=add(searchLabel,"input","");
  search.type="search";
  search.placeholder="Skærmnavn";
  search.value=searchState.query;
  const list=doc.createElement("ul");list.className="tl-screen-cards";
  const cards=[];
  for(const row of model.rows){
    const item=add(list,"li","");cards.push([row.name,item]);item.setAttribute("data-primary",String(row.primary));
    const head=add(item,"div","","tl-screen-heading");
    add(head,"h3",row.name+(row.primary?" · Primær":""));
    add(head,"span",row.online?"Online":"Offline","tl-screen-badge").setAttribute("data-online",String(row.online));
    const drawing=row.online&&row.active&&preview?.(row.active.name);
    if(drawing){const frame=add(item,"div","","tl-screen-mini");frame.append(drawing)}
    add(item,"p","Aktivt LiveBoard: "+(row.active?.title||"Ikke tilgængeligt"),"tl-screen-status");
    add(item,"p","Fast tildeling: "+(row.assigned?.title||"Automatisk"),"tl-screen-status");
  }
  root.append(list);
  const empty=add(root,"p","Ingen skærme matcher søgningen.");
  const filter=()=>{
    searchState.query=search.value;
    const query=search.value.toLocaleLowerCase("da").trim();
    let shown=0;
    for(const [name,item] of cards){
      item.hidden=!name.toLocaleLowerCase("da").includes(query);
      if(!item.hidden)shown++;
    }
    empty.hidden=shown!==0;
  };
  search.oninput=filter;filter();
  return root;
}

// The sketch only depicts saved positions. No labels, entity IDs, imagery,
// URLs, live state or camera actions are read or rendered here.
export function screenLayoutSketch(profile,doc=document){
  const rows=Array.isArray(profile?.widgets)?profile.widgets.slice(0,22):[];
  const valid=w=>w&&!w.hidden&&!w.removed&&[w.x,w.y,w.w,w.h].every(Number.isFinite)&&
    w.x>=0&&w.y>=0&&w.w>0&&w.h>0&&w.x+w.w<=100.001&&w.y+w.h<=100.001;
  const boxes=rows.filter(valid);
  for(const id of ["c0","c1","news"]){
    const w=profile?.layout?.[id];
    if(valid(w)&&!profile.elementSettings?.[id]?.hidden)boxes.push({...w,kind:id==="news"?"news":"camera"});
  }
  if(!boxes.length)return null;
  const ns="http://www.w3.org/2000/svg";
  const node=(tag,attrs)=>{const e=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e};
  // This is a schematic viewport, not a reported physical display resolution.
  const svg=node("svg",{viewBox:"0 0 160 90",preserveAspectRatio:"xMidYMid meet",role:"img","aria-label":"Skitse af gemt layout"});
  const palette={camera:"#1a7398",news:"#7958a1",calendar:"#625bb3",clock:"#2073a8","wall-weather":"#286bb6","wall-radar":"#177964","wall-prices":"#1d8283"};
  for(const w of boxes){
    const x=w.x*1.6,y=w.y*.9,width=w.w*1.6,height=w.h*.9;
    svg.append(node("rect",{x,y,width,height,rx:Math.min(3,width/4,height/4),
      fill:Object.prototype.hasOwnProperty.call(palette,w.kind)?palette[w.kind]:"#294c6b",stroke:"#7caed2","stroke-width":".5"}));
    if(width>15&&height>10)svg.append(node("path",{d:"M "+(x+3)+" "+(y+4)+" h "+Math.min(width-6,13),
      stroke:"#c4e7ff","stroke-width":"1",fill:"none"}));
  }
  return svg;
}
