// Read-only view. The caller supplies the authorized controlCenterModel result.
export function controlCenterView(model,doc=document){
  const root=doc.createElement("section");
  root.setAttribute("aria-label","Kontrolcenter");
  const add=(parent,tag,value)=>{const el=doc.createElement(tag);el.textContent=value;parent.append(el);return el};
  add(root,"h2","Skærmoversigt");
  add(root,"p",model.online+" online · "+model.offline+" offline · "+model.total+" i alt");
  if(!model.rows.length){add(root,"p","Ingen registrerede skærme.");return root}
  const list=doc.createElement("ul");root.append(list);
  for(const row of model.rows){
    const item=doc.createElement("li");list.append(item);
    add(item,"h3",row.name+(row.primary?" · Primær":""));
    add(item,"p",row.online?"Online":"Offline");
    add(item,"p","Aktivt LiveBoard: "+(row.active?.title||"Ikke tilgængeligt"));
    add(item,"p","Fast tildeling: "+(row.assigned?.title||"Automatisk"));
  }
  return root;
}
