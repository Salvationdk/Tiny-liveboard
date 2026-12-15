const HOURS = 24;
const MAX_CLIP = 300;

// Use only intervals with saved video; old markers remain ordinary motion.
export function filterArchiveEvents(markers, kind, covering) {
  return (Array.isArray(markers) ? markers : []).filter(e => e && Number.isFinite(e.time) && covering(e.time) && (kind === "all" || (e.kind || "motion") === kind));
}
export function archiveCoverage(rows, latest) {
  const first = latest - HOURS * 3600;
  let covered = 0, end = first;
  for (const row of rows.slice().sort((a,b)=>a.modified-b.modified)) {
    const start = Math.max(first,row.modified), stop = Math.min(latest,row.modified+row.duration);
    if(stop>Math.max(start,end)){covered+=stop-Math.max(start,end);end=stop;}
  }
  return covered;
}

function node(tag, text = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function control(label, action) {
  const button = node("button", label);
  button.type = "button";
  button.onclick = action;
  return button;
}

function durationText(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
}

export function clipControls(video, save) {
  const wrap = node("div"), line = node("div"), status = node("p");
  wrap.className = "wall-clip-controls";
  line.className = "wall-clip-buttons";
  status.setAttribute("role", "status");
  function field(label) {
    const title = node("label", label), input = node("input");
    input.type = "number";
    input.min = "0";
    input.step = "0.1";
    input.value = "0";
    title.append(input);
    return [title, input];
  }
  const [startLabel, start] = field("Fra sekunder");
  const [endLabel, end] = field("Til sekunder");
  const enabled = [];
  function add(label, action) {
    const button = control(label, action);
    enabled.push(button);
    line.append(button);
    return button;
  }
  let busy = false;
  function seek(delta) {
    if (Number.isFinite(video.duration)) {
      video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + delta));
    }
  }
  add("−10 sek.", () => seek(-10));
  add("+10 sek.", () => seek(10));
  if (save) {
    add("Markér fra", () => { start.value = (Math.floor(video.currentTime * 10) / 10).toFixed(1); });
    add("Markér til", () => { end.value = (Math.floor(video.currentTime * 10) / 10).toFixed(1); });
    const commit = add("Gem klip", async () => {
      if (busy) return;
      const from = start.valueAsNumber, until = end.valueAsNumber;
      if (!Number.isFinite(from) || !Number.isFinite(until) || from < 0 ||
          until > video.duration || until - from < 1 || until - from > MAX_CLIP) {
        status.textContent = "Vælg mellem 1 sekund og 5 minutter inden for optagelsen.";
        return;
      }
      busy = commit.disabled = true;
      status.textContent = "Gemmer klip…";
      try {
        await save(from, until);
        status.textContent = "Klippet er gemt i galleriet.";
      } catch (error) {
        status.textContent = error?.message || "Klippet kunne ikke gemmes.";
      } finally {
        busy = commit.disabled = false;
      }
    });
    wrap.append(startLabel, endLabel);
  }
  video.addEventListener("loadedmetadata", () => {
    if (!Number.isFinite(video.duration)) return;
    start.max = end.max = String(video.duration);
    end.value = (Math.floor(Math.min(video.duration, MAX_CLIP) * 10) / 10).toFixed(1);
    enabled.forEach(button => { button.disabled = false; });
  });
  enabled.forEach(button => { button.disabled = true; });
  wrap.prepend(line);
  wrap.append(status);
  return wrap;
}

export function rewindHistory(board, slot, title, mayClip) {
  const dialog = node("dialog");
  dialog.className = "news-reader wall-rewind";
  const header = node("header");
  const live = control("● Gå til live", () => dialog.close());
  live.className = "wall-rewind-live";
  header.append(node("h2", title + " · Seneste 24 timer"), live);
  const player = node("section"), timeline = node("section"), status = node("p"), position = node("output");
  const seek = node("input"), list = node("select"), scale = node("div"), coverage = node("div");
  const events = node("div"), speeds = node("div"), eventList = node("select");
  events.className = "wall-rewind-events";
  speeds.className = "wall-rewind-speeds";
  eventList.setAttribute("aria-label", "Kamerahændelser");
  eventList.hidden = true;
  player.className = "wall-rewind-player";
  timeline.className = "wall-panel wall-rewind-timeline";
  seek.type = "range";
  seek.step = "1";
  seek.disabled = true;
  seek.setAttribute("aria-label", "Tilbagespoling over 24 timer");
  list.setAttribute("aria-label", "Gemte optagelser");
  list.disabled = true;
  coverage.className = "wall-rewind-coverage";
  scale.className = "wall-rewind-scale";
  status.setAttribute("role", "status");
  const refresh = control("Opdatér arkiv", () => load());
  const navigation = node("div"); navigation.className = "wall-rewind-range";
  let hours = HOURS, archive = null, eventTimes = [], windowEnd = null;
  const zoom = node("select"); zoom.setAttribute("aria-label","Tidslinjens længde");
  for(const h of [1,6,12,24]) zoom.add(new Option(h+" timer",String(h)));
  zoom.value=String(HOURS);
  zoom.onchange=()=>{hours=Number(zoom.value);windowEnd=null;if(archive)renderArchive(archive,true)};
  const previous=control("‹ Forrige hændelse",()=>jumpEvent(-1)), next=control("Næste hændelse ›",()=>jumpEvent(1));
  const earlier=control("‹ Tidligere",()=>shiftWindow(-1)), later=control("Senere ›",()=>shiftWindow(1));
  const eventFilter=node("select");eventFilter.setAttribute("aria-label","Hændelsestype");
  for(const [label,value] of [["Alle hændelser","all"],["Bevægelse","motion"],["Personer","person"]])eventFilter.add(new Option(label,value));
  eventFilter.onchange=()=>{if(archive)renderArchive(archive,true)};
  navigation.append(zoom,earlier,later,eventFilter,previous,next);
  timeline.append(navigation, scale, coverage, events, seek, position, speeds, list, eventList, refresh, status);
  const range = node("div"), marks = node("output");
  range.className = "wall-rewind-range";
  let from = null, until = null, savingClip = false;
  const markFrom = control("Markér start på tidslinjen", () => { from = Number(seek.value); updateMarks(); });
  const markUntil = control("Markér slut på tidslinjen", () => { until = Number(seek.value); updateMarks(); });
  const exportClip = control("Gem markeret klip", async () => {
    if(savingClip)return;
    savingClip = exportClip.disabled = true;
    marks.textContent = "Gemmer klip…";
    try {
      await request("rewind", {slot, action: "clip", start: from, end: until});
      from = until = null;
      savingClip = false;
      updateMarks();
      marks.textContent = "Klippet ligger i galleriet som en separat optagelse.";
    } catch (error) {
      savingClip = false;
      updateMarks();
      marks.textContent = error?.message || "Klippet kunne ikke gemmes.";
    }
  });
  function updateMarks() {
    markFrom.disabled = markUntil.disabled = seek.disabled;
    exportClip.disabled = savingClip || from === null || until === null || until - from < 1 || until - from > MAX_CLIP;
    marks.textContent = ["Start: " + (from === null ? "—" : precise.format(new Date(from * 1000))),
      "Slut: " + (until === null ? "—" : precise.format(new Date(until * 1000)))].join(" · ");
    if (from !== null && until !== null && !savingClip && exportClip.disabled) marks.textContent += " · Vælg 1 sekund til 5 minutter.";
  }
  if (mayClip) {
    range.append(markFrom, markUntil, exportClip, marks);
    timeline.append(range);
  }

  dialog.append(header, player, timeline);
  board.showDashboardDialog(dialog);
  const stage = board.wallLayout ? dialog.parentElement : null;
  stage?.classList.add("wall-rewind-open");
  dialog.classList.toggle("wall-rewind-with-inset", !!stage?.querySelector(".wall-camera-inset:not([hidden])"));
  const inset = stage?.querySelector(".wall-camera-inset:not([hidden])");
  if (inset) {
    let mode = 0;
    const modes = ["right", "left", "hidden"];
    const toggle = control("PiP: højre", () => {
      mode = (mode + 1) % modes.length;
      stage.dataset.rewindPip = modes[mode];
      dialog.classList.toggle("wall-rewind-with-inset", mode !== 2);
      toggle.textContent = ["PiP: højre", "PiP: venstre", "PiP: skjult"][mode];
    });
    stage.dataset.rewindPip = modes[mode];
    header.insertBefore(toggle, live);
    const grip=node("button","↔ Flyt PiP");grip.type="button";grip.className="wall-pip-grip";grip.setAttribute("aria-label","Træk for at flytte kamerabilledet");
    inset.append(grip);
    let drag=null;
    grip.onpointerdown=e=>{
      if(mode===2)return;
      e.preventDefault();e.stopPropagation();
      const box=inset.getBoundingClientRect();
      drag={x:e.clientX-box.left,y:e.clientY-box.top};
      grip.setPointerCapture(e.pointerId);
    };
    grip.onpointermove=e=>{
      if(!drag)return;
      const bounds=stage.getBoundingClientRect(),box=inset.getBoundingClientRect(),bar=timeline.getBoundingClientRect(),head=header.getBoundingClientRect();
      const top=Math.max(0,head.bottom-bounds.top),bottom=Math.min(bounds.height,bar.top-bounds.top);
      if(bottom-top<box.height)return;
      const x=Math.max(0,Math.min(bounds.width-box.width,e.clientX-bounds.left-drag.x));
      const y=Math.max(top,Math.min(bottom-box.height,e.clientY-bounds.top-drag.y));
      stage.dataset.rewindPip="custom";
      inset.style.setProperty("--rewind-pip-x",100*x/bounds.width+"%");
      inset.style.setProperty("--rewind-pip-y",100*y/bounds.height+"%");
      toggle.textContent="PiP: flyttet";
    };
    grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=()=>{drag=null};
    dialog.addEventListener("close",()=>{grip.remove();inset.style.removeProperty("--rewind-pip-x");inset.style.removeProperty("--rewind-pip-y")},{once:true});
  }
  dialog.addEventListener("close", () => {
    stage?.classList.remove("wall-rewind-open");
    if(stage) delete stage.dataset.rewindPip;
  }, {once: true});

  const request = (type, options = {}) => board._hass.callWS({
    type: "tiny_liveboard/" + type, profile: board.activeProfile || "", ...options,
  });
  const zone = board._hass.config?.time_zone;
  const full = new Intl.DateTimeFormat("da-DK", {timeZone: zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
  const clock = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit"});
  const precise = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit"});
  if (mayClip) updateMarks();
  const time = stamp => full.format(new Date(stamp * 1000));
  let rows = [], selected = null, generation = 0, pending = false, scrubbing = false, speed = 1;
  const speedButtons = [1, 2, 4].map(rate => control(rate + "×", () => {
    speed = rate;
    const video = player.querySelector("video");
    if (video) video.playbackRate = rate;
    speedButtons.forEach((button, index) => button.setAttribute("aria-pressed", String([1, 2, 4][index] === rate)));
  }));
  speedButtons[0].setAttribute("aria-pressed", "true");
  speeds.append(node("span", "Hastighed"), ...speedButtons);
  const clearPlayer = () => {
    const video = player.querySelector("video");
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  };
  dialog.addEventListener("close", () => { generation++; clearPlayer(); }, {once: true});

  const gap = () => { status.textContent = "Der er ingen optagelse på det valgte tidspunkt."; };
  const at = (item, stamp) => {
    seek.value = String(Math.floor(stamp));
    position.textContent = "Optagelse · " + precise.format(new Date(stamp * 1000)) + " · " + durationText(stamp - item.modified);
    list.value = item.file;
  };
  async function play(item, offset = 0) {
    const token = ++generation;
    selected = item.file;
    at(item, item.modified + offset);
    clearPlayer();
    player.replaceChildren(node("p", "Henter optagelse…"));
    try {
      const result = await request("media_gallery", {action: "resolve", kind: item.kind, file: item.file});
      if (!dialog.open || token !== generation) return;
      const video = node("video"), message = node("p");
      video.controls = true;
      video.playsInline = true;
      video.preload = "auto";
      video.playbackRate = speed;
      video.onloadedmetadata = () => {
        if (offset >= video.duration) {
          gap();
          return;
        }
        video.currentTime = offset;
        void video.play().catch(() => {});
      };
      video.ontimeupdate = () => {
        if (token === generation && !scrubbing) at(item, item.modified + video.currentTime);
      };
      video.onended = () => {
        const index = rows.findIndex(row => row.file === item.file), next = rows[index + 1];
        if (index >= 0 && next && next.modified <= item.modified + item.duration + 2) void play(next);
      };
      video.onerror = () => { message.textContent = "Optagelsen kan ikke afspilles i denne browser."; };
      player.replaceChildren(video, clipControls(video, mayClip ? (start, end) => request("media_gallery", {
        action: "clip", kind: item.kind, file: item.file, start, end,
      }) : null), message);
      video.src = board._hass.hassUrl ? board._hass.hassUrl(result.url) : result.url;
    } catch (error) {
      if (dialog.open && token === generation) player.replaceChildren(node("p", error?.message || "Optagelsen kunne ikke åbnes."));
    }
  }
  function seekTo(stamp) {
    scrubbing = false;
    const item = covering(stamp);
    if (item) { status.textContent = ""; void play(item, stamp - item.modified); }
    else {
      generation++;
      selected = null;
      clearPlayer();
      player.replaceChildren();
      seek.value = String(Math.floor(stamp));
      list.value = "";
      position.textContent = time(stamp);
      gap();
    }
  }
  const covering = stamp => {
    for (let index = rows.length - 1; index >= 0; index--) {
      const row = rows[index];
      if (row.modified <= stamp && stamp < row.modified + row.duration) return row;
    }
    return null;
  };
  const preview=node("figure"), previewImage=node("img"), previewLabel=node("figcaption");
  preview.className="wall-rewind-preview";preview.hidden=true;previewImage.alt="Miniature af optagelsen";preview.append(previewImage,previewLabel);timeline.insertBefore(preview,position);
  let previewTimer=null, previewToken=0;
  function hidePreview(){clearTimeout(previewTimer);previewToken++;preview.hidden=true;previewImage.removeAttribute("src")}
  function schedulePreview(stamp){
    hidePreview();
    const item=covering(stamp);if(!item)return;
    const token=previewToken;
    previewTimer=setTimeout(async()=>{
      try{
        const result=await request("media_gallery",{action:"thumbnail",kind:item.kind,file:item.file});
        if(token!==previewToken||!dialog.open||!scrubbing||!result.image)return;
        previewImage.src=result.image;previewLabel.textContent="Miniature af optagelsen · "+time(item.modified);preview.hidden=false;
      }catch{}
    },250);
  }
  dialog.addEventListener("close",hidePreview,{once:true});
  seek.oninput = () => { scrubbing = true; position.textContent = time(Number(seek.value)); schedulePreview(Number(seek.value)); };
  seek.onchange = () => {hidePreview();seekTo(Number(seek.value));};
  seek.onpointercancel=()=>{scrubbing=false;hidePreview()};
  eventList.onchange = () => {
    if (eventList.value) seekTo(Number(eventList.value));
    eventList.value = "";
  };
  list.onchange = () => {
    scrubbing = false;
    const item = rows.find(row => row.file === list.value);
    if (item) { status.textContent = ""; void play(item); }
  };

  function jumpEvent(direction){
    const stamp=Number(seek.value);
    const target=direction<0?eventTimes.filter(t=>Math.floor(t)<stamp).pop():eventTimes.find(t=>Math.floor(t)>stamp);
    if(target==null)return;
    if(target<Number(seek.min)||target>Number(seek.max)){windowEnd=Math.min(Number(archive.now),target+hours*1800);renderArchive(archive,true)}
    seekTo(target);
  }
  function shiftWindow(direction){
    if(!archive)return;
    const now=Number(archive.now);
    windowEnd=Math.max(now-HOURS*3600+hours*3600,Math.min(now,Number(seek.max)+direction*hours*3600));
    renderArchive(archive,true);
  }
  function renderArchive(response,preserve=false){
      const old=Number(seek.value);
      const latest=Math.floor(response.now);
      const now=Math.min(latest,Math.max(latest-HOURS*3600+hours*3600,windowEnd??latest)), first=now-hours*3600;
      rows = Array.isArray(response.items) ? response.items.slice().sort((a,b)=>a.modified-b.modified) : [];
      const filtered=filterArchiveEvents(response.markers,eventFilter.value,covering);
      eventTimes=filtered.map(e=>e.time).filter(t=>Number.isFinite(t)&&covering(t)).sort((a,b)=>a-b);
      previous.disabled=next.disabled=!eventTimes.length;
      earlier.disabled=first<=latest-HOURS*3600;later.disabled=now>=latest;
      scale.replaceChildren();
      for(let i=0;i<=4;i++)scale.append(node("span",i===4&&now===latest?"Nu":clock.format(new Date((first+i*hours*900)*1000))));

      coverage.replaceChildren();
      events.replaceChildren();
      eventList.replaceChildren(new Option("Vælg hændelse", ""));
      const markers = filtered.filter(
        event => Number.isFinite(event?.time) && event.time >= first && event.time <= now && covering(event.time));
      const columns = new Set();
      for (const {time: stamp, kind} of markers.slice().reverse()) {
        const label = (kind === "person" ? "Person" : "Bevægelse") + " · " + time(stamp);
        eventList.add(new Option(label, stamp));
        const column = Math.floor(100 * (stamp - first) / (hours * 3600));
        if (columns.has(column)) continue;
        columns.add(column);
        const marker = control("●", () => seekTo(stamp));
        marker.style.left = column + "%";
        marker.title = label;
        marker.setAttribute("aria-label", label);
        events.append(marker);
      }
      eventList.hidden = !markers.length;
      const periods = [];
      for (const row of rows) {
        const end = row.modified + row.duration, last = periods[periods.length - 1];
        if (last && row.modified - last.end <= 2) last.end = Math.max(last.end, end);
        else periods.push({start: row.modified, end});
      }
      for (const period of periods) {
        const bar = node("i");
        const from = Math.max(first, period.start), to = Math.min(now, period.end);
        if(to<=from)continue;
        bar.style.left = 100 * (from - first) / (hours * 3600) + "%";
        bar.style.width = 100 * Math.max(0, to - from) / (hours * 3600) + "%";
        coverage.append(bar);
      }
      seek.min = String(first);
      seek.max = String(now);
      seek.disabled = list.disabled = !rows.length;
      list.replaceChildren(new Option("Vælg tidspunkt", ""), ...rows.slice().reverse().map(row => new Option(time(row.modified), row.file)));
      if(preserve||selected){seek.value=String(Math.max(first,Math.min(now,old)));if(selected)list.value=selected;}
      else {
        seek.value = String(rows.length ? Math.max(first,Math.min(now,Math.floor(rows[rows.length - 1].modified))) : now);
        position.textContent = rows.length ? "Vælg et tidspunkt med video." : "Arkivet er tomt.";
      }
      if (mayClip && !savingClip) updateMarks();
      const coveredSeconds=archiveCoverage(rows,latest);
      const gib=rows.reduce((sum,row)=>sum+(Number(row.size)||0),0)/1073741824;
      status.textContent = [response.status, "Arkiv: "+(coveredSeconds/3600).toFixed(1)+" timers dækning · "+gib.toFixed(2)+" GiB for kameraet", rows.length ? "Ældste optagelse " + time(rows[0].modified) : "Ingen færdige optagelser endnu"].filter(Boolean).join(" · ");
  }
  async function load(){
    if(pending)return;
    pending=refresh.disabled=true;
    try{
      const response=await request("rewind",{slot});
      if(!dialog.open)return;
      const preserve=!!archive;
      archive=response;
      if(!scrubbing)renderArchive(response,preserve);
    } catch (error) {
      if (dialog.open) status.textContent = error?.message || "Arkivet kunne ikke hentes.";
    } finally {
      pending = refresh.disabled = false;
    }
  }
  void load();
  const timer = setInterval(() => {
    if (!dialog.isConnected || !dialog.open) clearInterval(timer);
    else if (!document.hidden) void load();
  }, 60000);
  dialog.addEventListener("close", () => clearInterval(timer), {once: true});
}
