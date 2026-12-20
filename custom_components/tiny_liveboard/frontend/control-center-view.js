// Read-only view. The caller supplies the authorized controlCenterModel result.
export function controlCenterView(model,doc=document){
  const root=doc.createElement("section");
  root.setAttribute("aria-label","Kontrolcenter");
  const add=(parent,tag,value)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);return el};
  add(root,"h2","Skærmoversigt");
  add(root,"p",model.online+" online · "+model.offline+" offline · "+model.total+" i alt");
  if(!model.rows.length){add(root,"p","Ingen registrerede skærme.");return root}
  const list=doc.createElement("ul");root.append(list);
  list.className="tl-screen-cards";
  if(list.style)Object.assign(list.style,{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(204px,100%),1fr))",
    listStyle:"none",padding:"0",gap:"10px"});
  for(const row of model.rows){
    const item=doc.createElement("li");list.append(item);
    if(item.style)Object.assign(item.style,{minWidth:"0",overflowWrap:"anywhere",borderRadius:"12px",padding:"12px",
      border:"1px solid "+(row.primary?"#60dcff":"#376789"),color:"#e5f6ff",
      background:"linear-gradient(135deg,#102f4e,#071527)",boxShadow:row.primary?"inset 0 0 16px #0eaff233":"none"});
    const heading=add(item,"h3",row.name+(row.primary?" · Primær":""));
    if(heading.style)Object.assign(heading.style,{fontSize:"16px",margin:"0 0 8px"});
    const badge=add(item,"p",row.online?"Online":"Offline");
    if(badge.style)Object.assign(badge.style,{display:"inline-block",border:"1px solid currentColor",borderRadius:"20px",
      margin:"0",padding:"3px 10px",color:row.online?"#83f9b9":"#ffd09b",fontWeight:"600"});
    add(item,"p","Aktivt LiveBoard: "+(row.active?.title||"Ikke tilgængeligt"));
    add(item,"p","Fast tildeling: "+(row.assigned?.title||"Automatisk"));
  }
  return root;
}
