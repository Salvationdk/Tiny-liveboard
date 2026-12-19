// One path per line. Local files only, no access tokens or remote album service.
export function framePaths(text){
  if(typeof text!=="string"||text.length>2048)return null;
  const paths=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
  if(paths.length>40||paths.some(path=>!path.startsWith("/local/")||
    !/\.(?:png|jpe?g|gif|webp|avif)$/i.test(path)||
    path.slice(7).split("/").some(part=>!part||part==="."||part===".."||/[\\%?#\x00-\x1f\x7f]/.test(part))))return null;
  return [...new Set(paths)];
}

export function mountFrame(body,widget){
  const paths=framePaths(widget.frameImages);
  body.classList.add("photo-frame");
  if(!paths?.length){
    body.textContent=paths?"Tilføj billeder fra /local/ i Studio":"Kontrollér billedlisten i Studio";
    return;
  }
  const interval=1000*Math.max(5,Math.min(300,Number(widget.frameSeconds)||30));
  const picture=document.createElement("div"),tools=document.createElement("div");
  picture.className="frame-picture";
  tools.className="frame-controls";
  body.append(picture,tools);
  let index=0,paused=false,due=0,pending=null,failed=0;
  const wrap=i=>(i+paths.length)%paths.length;
  const button=(label,glyph,action)=>{
    const node=document.createElement("button");
    node.type="button";node.textContent=glyph;node.onclick=action;
    node.title=label;node.setAttribute("aria-label",label);tools.append(node);
    return node;
  };
  const manual=step=>{failed=0;load(index+step,step)};
  button("Forrige billede","‹",()=>manual(-1));
  const pause=button("Sæt billedskift på pause","Ⅱ",()=>{
    paused=!paused;due=Date.now()+interval;
    pause.textContent=paused?"▶":"Ⅱ";
    pause.title=paused?"Fortsæt billedskift":"Sæt billedskift på pause";
    pause.setAttribute("aria-label",pause.title);
  });
  const count=document.createElement("span");
  tools.append(count);
  button("Næste billede","›",()=>manual(1));
  tools.hidden=paths.length===1;
  function load(next,step=1){
    index=wrap(next);
    const image=document.createElement("img");
    pending=image;
    image.className="widget-image";image.referrerPolicy="no-referrer";
    image.alt=(widget.title||"Billede")+" "+(index+1)+" af "+paths.length;
    image.style.objectFit=widget.imageFit==="cover"?"cover":"contain";
    image.onload=()=>{
      if(pending!==image||!body.isConnected)return;
      pending=null;failed=0;
      count.textContent=(index+1)+" / "+paths.length;
      picture.replaceChildren(image);
      due=paths.length===1?Infinity:Date.now()+interval;
    };
    image.onerror=()=>{
      if(pending!==image||!body.isConnected)return;
      pending=null;
      if(++failed<paths.length&&!document.hidden&&!body.closest("[hidden]")){load(index+step,step);return}
      picture.textContent="Billederne kunne ikke indlæses";
      count.textContent="–";
      due=Date.now()+Math.max(interval,60000);
    };
    due=Date.now()+20000;
    image.src=paths[index];
  }
  // Reuse the board's visible refresh loop. No per-widget timers survive a board switch.
  body.refreshFrame=()=>{
    if(!body.isConnected||document.hidden||body.closest("[hidden]")||Date.now()<due)return;
    if(pending){pending.onerror();return}
    if(!paused){failed=0;load(due?index+1:0)}
  };
}

export const frameCSS=`
.ha-widget[data-kind=image]>.widget-content.photo-frame{position:relative;padding:0;overflow:hidden;background:#080b10;color:white;display:grid;place-items:center;text-align:center}
.frame-picture{position:absolute;inset:0;display:grid;place-items:center;grid-template:100% / 100%}
.frame-controls:not([hidden]){position:absolute;bottom:6px;max-width:100%;display:flex;align-items:center;gap:2px;background:#07101bd9;color:#fff;border-radius:12px;overflow:auto}
.frame-controls button{border:0;background:transparent;color:inherit;min-width:44px;min-height:44px;font-size:22px}
.frame-controls button:focus-visible{outline:2px solid #9de6ff;outline-offset:-3px}
.frame-controls span{font-size:14px;white-space:nowrap;font-variant-numeric:tabular-nums}
`;
