// Local schematic artwork: previews never request images or read live state.
const miniLines={
  camera:"M4 35 25 17 42 29 60 11 96 37 M3 41h94 M74 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
  image:"M6 38 26 17 40 29 61 10 94 38Z M75 13a5 5 0 1 0 10 0 5 5 0 1 0-10 0",
  "wall-weather":"M15 27h30a7 7 0 0 0 0-14 10 10 0 0 0-18-4 9 9 0 0 0-14 9 5 5 0 0 0 2 9Z M60 10h26 M60 18h33 M14 39h14m7 0h14m7 0h14m7 0h14",
  "wall-radar":"M16 7 39 15 52 7 84 15v25l-26-8-17 8-25-10Z M38 15v25m19-8V8 M64 17c7-9 24-1 16 8s-24 4-16-8Z",
  "wall-prices":"M7 39h86M12 37l13-10 12 4 14-16 13 7 15-12 11 6M13 11h20",
  "wall-offers":"M7 7h24v34H7ZM38 7h24v34H38ZM69 7h24v34H69ZM14 26l5-9 6 9m20 0l5-9 6 9m20 0l5-9 6 9M12 34h14m17 0h14m17 0h14",
  "wall-time-profiles":"M23 7h65v6H23Zm0 10h65v6H23Zm0 10h65v6H23ZM12 9v23m0 8h76M23 38v4m23-4v4m25-4v4",
  "wall-morning-controls":"M10 8h35v13H10Zm45 0h35v13H55ZM10 27h35v13H10Zm45 0h35v13H55Z M16 14h12m33 0h12M16 33h12m33 0h12",
  "wall-status":"M10 13h20m10 0h13m7 0h13m7 0h10M10 34h80",
  calendar:"M18 7h65v35H18ZM18 17h65M32 6v8m36-8v8M29 24h43m-43 7h43m-43 7h43",
  news:"M10 8h30v32H10Zm40 3h37m-37 8h42m-42 9h33m-33 9h39M12 30l8-7 6 5 5-6 7 8",
  clock:"M27 8a16 16 0 1 0 0 32 16 16 0 1 0 0-32Zm0 5v11l10 3M56 19h32m-32 10h22",
};
export function miniatureArtwork(doc,kind){
  const line=miniLines[kind];
  if(!line)return null;
  const ns="http://www.w3.org/2000/svg";
  const picture=doc.createElementNS(ns,"svg"),path=doc.createElementNS(ns,"path");
  picture.setAttribute("class","tl-mini-drawing");
  picture.setAttribute("viewBox","0 0 100 48");
  picture.setAttribute("preserveAspectRatio","xMidYMid meet");
  picture.setAttribute("focusable","false");
  picture.setAttribute("aria-hidden","true");
  path.setAttribute("d",line);
  picture.append(path);
  return picture;
}
