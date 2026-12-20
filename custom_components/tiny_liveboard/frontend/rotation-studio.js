import {createRotationDraft} from "./rotation-editor.js?v=0.1.74";

export function rotationRequest(device, draft, revision){
  if(!device||draft.validate().length||draft.snapshot().entries.length>100)throw Error("Kontrollér rotationsplanen.");
  return {type:"tiny_liveboard/set_device_rotation",device,plan:draft.snapshot(),expected_revision:revision};
}

export function rotationStudio({save,blocked}){
  const element=document.createElement("fieldset");
  const legend=document.createElement("legend");legend.textContent="Rotation";
  const status=document.createElement("output");status.setAttribute("role","status");
  const body=document.createElement("div");
  element.append(legend,body,status);
  let device="",revision=0,boards=[],draft,key="",busy=false;
  const button=(label,action)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=action;return b};
  const picker=value=>{const select=document.createElement("select");for(const board of boards)select.add(new Option(board.title,board.id));select.value=value;return select};
  function render(){
    body.replaceChildren();
    if(!draft)return;
    const plan=draft.snapshot();
    const enabled=document.createElement("input");enabled.type="checkbox";enabled.checked=plan.enabled;
    const label=document.createElement("label");label.append(enabled,document.createTextNode(" Aktivér rotation"));
    enabled.onchange=()=>{draft.setEnabled(enabled.checked);render()};
    body.append(label);
    plan.entries.forEach((entry,i)=>{
      const row=document.createElement("div");
      const select=picker(entry.boardId);select.setAttribute("aria-label","LiveBoard "+(i+1));
      const seconds=document.createElement("input");seconds.type="number";seconds.min="5";seconds.max="3600";seconds.step="1";seconds.value=entry.seconds;seconds.setAttribute("aria-label","Sekunder "+(i+1));
      const change=()=>draft.edit(i,select.value,Number(seconds.value));
      select.onchange=change;seconds.oninput=change;
      const up=button("↑",()=>{draft.move(i,i-1);render()});up.disabled=i===0;
      const down=button("↓",()=>{draft.move(i,i+1);render()});down.disabled=i===plan.entries.length-1;
      row.append(select,seconds,up,down,button("Fjern",()=>{draft.remove(i);render()}));body.append(row);
    });
    const add=button("Tilføj LiveBoard",()=>{draft.add(boards[0].id);render()});add.disabled=!boards.length||plan.entries.length>=100;
    const submit=button("Gem rotation",async()=>{
      if(busy||blocked())return;
      let request;
      try{request=rotationRequest(device,draft,revision)}catch(error){status.textContent=error.message;return}
      busy=true;element.disabled=true;
      try{const config=await save(request.device,request.plan,request.expected_revision);busy=false;key="";refresh(request.device,config,boards);status.textContent="Rotation gemt."}
      catch(error){status.textContent=error?.message||"Kunne ikke gemme rotation. Udkastet er bevaret."}
      finally{busy=false;element.disabled=false}
    });
    body.append(add,submit);
  }
  function refresh(next,config,choices){
    const signature=JSON.stringify([next,config._revision,choices]);
    element.hidden=!next;
    if(busy||signature===key)return;
    key=signature;device=next;revision=config._revision??0;boards=choices;
    draft=next?createRotationDraft(config.rotations?.[next],boards.map(board=>board.id)):null;
    status.textContent="";render();
  }
  return {element,refresh};
}
