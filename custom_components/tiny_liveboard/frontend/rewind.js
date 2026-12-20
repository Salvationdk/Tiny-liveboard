const HOURS = 24;
const MAX_CLIP = 300;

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
      if (!Number.isFinite(video.duration) || !Number.isFinite(from) || !Number.isFinite(until) || from < 0 ||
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

export function rewindHistory(board, slot, title, mayClip, embedded=null) {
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
  eventList.setAttribute("aria-label", "Bevægelseshændelser");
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
  const previous=control("‹ Forrige bevægelse",()=>jumpEvent(-1)), next=control("Næste bevægelse ›",()=>jumpEvent(1));
  const earlier=control("‹ Tidligere",()=>shiftWindow(-1)), later=control("Senere ›",()=>shiftWindow(1));
  navigation.append(zoom,earlier,later,previous,next);
  timeline.append(navigation, scale, coverage, events, seek, position, speeds, list, eventList, refresh, status);
  const range = node("div"), marks = node("output");
  range.className = "wall-rewind-range";
  let from = null, until = null, exporting = false;
  const markFrom = control("Markér start på tidslinjen", () => { from = Number(seek.value); updateMarks(); });
  const markUntil = control("Markér slut på tidslinjen", () => { until = Number(seek.value); updateMarks(); });
  const exportClip = control("Gem markeret klip", async () => {
    if (exporting || exportClip.disabled) return;
    exporting = markFrom.disabled = markUntil.disabled = exportClip.disabled = true;
    marks.textContent = "Gemmer klip…";
    try {
      await request("rewind", {slot, action: "clip", start: from, end: until});
      from = until = null;
      marks.textContent = "Klippet ligger i galleriet som en separat optagelse.";
    } catch (error) {
      marks.textContent = error?.message || "Klippet kunne ikke gemmes.";
    } finally {
      exporting = false;
      updateMarks(true);
    }
  });
  function updateMarks(keepMessage = false) {
    if (exporting) return;
    markFrom.disabled = markUntil.disabled = seek.disabled;
    const complete = from !== null && until !== null;
    const validLength = complete && until - from >= 1 && until - from <= MAX_CLIP;
    const covered = validLength && periods.some(p => p.start <= from && until <= p.end);
    exportClip.disabled = seek.disabled || !covered;
    if (keepMessage) return;
    marks.textContent = ["Start: " + (from === null ? "—" : precise.format(new Date(from * 1000))),
      "Slut: " + (until === null ? "—" : precise.format(new Date(until * 1000)))].join(" · ");
    if (complete && !covered) marks.textContent += validLength
      ? " · Der mangler video i perioden." : " · Vælg 1 sekund til 5 minutter.";
  }
  if (mayClip) {
    range.append(markFrom, markUntil, exportClip, marks);
    timeline.append(range);
  }

  dialog.append(header, player, timeline);
  if(embedded){
    dialog.className="surveillance-player";
    embedded.stage.append(dialog);
    dialog.show();
    live.onclick=()=>stopPlayback();
    dialog.addEventListener("close",embedded.close,{once:true});
  }else board.showDashboardDialog(dialog);
  const stage = !embedded && board.wallLayout ? dialog.parentElement : null;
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
    grip.onclick = e => e.stopPropagation();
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

  const request = (type, options = {}) => {
    if(embedded&&!embedded.valid())throw Error("Adgang ophørt");
    return board._hass.callWS({
    type: "tiny_liveboard/" + type, profile: board.activeProfile || "", ...options,
    });
  };
  const zone = board._hass.config?.time_zone;
  const full = new Intl.DateTimeFormat("da-DK", {timeZone: zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
  const clock = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit"});
  const precise = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit"});
  let periods = [];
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
      video.onloadedmetadata = video.onended = video.ontimeupdate = video.onerror = null;
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  };
  dialog.addEventListener("close", () => { generation++; clearPlayer(); }, {once: true});

  const gap = () => { status.textContent = "Der er ingen optagelse på det valgte tidspunkt."; };
  function reveal(stamp) {
    if (stamp >= Number(seek.min) && stamp <= Number(seek.max)) return;
    const latest = Math.floor(archive.now);
    windowEnd = stamp + hours * 1800 >= latest ? null : Math.floor(stamp + hours * 1800);
    renderArchive(archive, true);
  }
  const at = (item, stamp) => {
    reveal(stamp);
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
      if (!dialog.open || token !== generation || (embedded&&!embedded.valid())) return;
      const video = node("video"), message = node("p");
      video.controls = true;
      video.playsInline = true;
      video.preload = "auto";
      video.playbackRate = speed;
      video.onloadedmetadata = () => {
        if (token !== generation || !dialog.open) return;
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
        if (token !== generation || !dialog.open || scrubbing || index < 0 || !next) return;
        const end = item.modified + item.duration;
        if (Math.abs(next.modified - end) <= 0.001) void play(next);
        else gap();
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
    reveal(stamp);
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
    seekTo(target);
  }
  function shiftWindow(direction){
    if(!archive)return;
    player.querySelector("video")?.pause();
    const now=Math.floor(archive.now);
    windowEnd=Math.max(now-HOURS*3600+hours*3600,Math.min(now,Number(seek.max)+direction*hours*3600));
    if(windowEnd===now)windowEnd=null;
    renderArchive(archive,true);
    position.textContent = time(Number(seek.value));
  }
  function renderArchive(response,preserve=false){
      const old=Number(seek.value);
      const latest=Math.floor(response.now);
      const now=Math.min(latest,Math.max(latest-HOURS*3600+hours*3600,windowEnd??latest)), first=now-hours*3600;
      rows = Array.isArray(response.items) ? response.items.slice().sort((a,b)=>a.modified-b.modified) : [];
      eventTimes = (Array.isArray(response.markers) ? response.markers : []).map(e => e?.time)
        .filter(t => Number.isFinite(t) && t >= latest-HOURS*3600 && t <= response.now && covering(t))
        .sort((a,b) => a-b);
      previous.disabled=next.disabled=!eventTimes.length;
      earlier.disabled=first<=latest-HOURS*3600;later.disabled=now>=latest;
      scale.replaceChildren();
      for(let i=0;i<=4;i++)scale.append(node("span",i===4&&now===latest?"Nu":clock.format(new Date((first+i*hours*900)*1000))));

      coverage.replaceChildren();
      events.replaceChildren();
      eventList.replaceChildren(new Option("Vælg bevægelseshændelse", ""));
      const markers = eventTimes.filter(t => t >= first && t <= now);
      const columns = new Set();
      for (const stamp of markers.slice().reverse()) {
        const label = "Bevægelse · " + time(stamp);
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
      periods = [];
      for (const row of rows) {
        const end = row.modified + row.duration, last = periods[periods.length - 1];
        if (last && row.modified - last.end <= 0.001) last.end = Math.max(last.end, end);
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
      if (mayClip && (from !== null || until !== null || markFrom.disabled !== seek.disabled)) updateMarks();
      status.textContent = [response.status, rows.length ? "Ældste optagelse " + time(rows[0].modified) : "Ingen færdige optagelser endnu"].filter(Boolean).join(" · ");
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
      embedded?.archive(response);
    } catch (error) {
      if(embedded&&dialog.open){stopPlayback();embedded.archive(null)}
      if (dialog.open) status.textContent = error?.message || "Arkivet kunne ikke hentes.";
    } finally {
      pending = refresh.disabled = false;
    }
  }
  function stopPlayback(){
    generation++;selected=null;clearPlayer();player.replaceChildren();
    dialog.classList.remove("playing","clipping");
  }
  void load();
  const timer = setInterval(() => {
    if (!dialog.isConnected || !dialog.open) clearInterval(timer);
    else if (!document.hidden) void load();
  }, 60000);
  dialog.addEventListener("close", () => clearInterval(timer), {once: true});
  if(embedded)return {dialog,seek:seekTo,position:()=>Number(seek.value),live:stopPlayback,
    destroy(){clearInterval(timer);stopPlayback();dialog.close();dialog.remove()}};

}
