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
  header.append(node("h2", title + " · Seneste 24 timer"), control("× Til live", () => dialog.close()));
  const player = node("section"), timeline = node("section"), status = node("p"), position = node("output");
  const seek = node("input"), list = node("select"), scale = node("div"), coverage = node("div");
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
  timeline.append(scale, coverage, seek, position, list, refresh, status);
  const range = node("div"), marks = node("output");
  range.className = "wall-rewind-range";
  let from = null, until = null;
  const markFrom = control("Markér start på tidslinjen", () => { from = Number(seek.value); updateMarks(); });
  const markUntil = control("Markér slut på tidslinjen", () => { until = Number(seek.value); updateMarks(); });
  const exportClip = control("Gem markeret klip", async () => {
    exportClip.disabled = true;
    marks.textContent = "Gemmer klip…";
    try {
      await request("rewind", {slot, action: "clip", start: from, end: until});
      from = until = null;
      updateMarks();
      marks.textContent = "Klippet ligger i galleriet som en separat optagelse.";
    } catch (error) {
      marks.textContent = error?.message || "Klippet kunne ikke gemmes.";
      exportClip.disabled = false;
    }
  });
  function updateMarks() {
    markFrom.disabled = markUntil.disabled = seek.disabled;
    exportClip.disabled = from === null || until === null || until - from < 1 || until - from > MAX_CLIP;
    marks.textContent = ["Start: " + (from === null ? "—" : precise.format(new Date(from * 1000))),
      "Slut: " + (until === null ? "—" : precise.format(new Date(until * 1000)))].join(" · ");
    if (from !== null && until !== null && exportClip.disabled) marks.textContent += " · Vælg 1 sekund til 5 minutter.";
  }
  if (mayClip) {
    range.append(markFrom, markUntil, exportClip, marks);
    timeline.append(range);
  }

  dialog.append(header, player, timeline);
  board.showDashboardDialog(dialog);

  const request = (type, options = {}) => board._hass.callWS({
    type: "tiny_liveboard/" + type, profile: board.activeProfile || "", ...options,
  });
  const zone = board._hass.config?.time_zone;
  const full = new Intl.DateTimeFormat("da-DK", {timeZone: zone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"});
  const clock = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit"});
  const precise = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit"});
  if (mayClip) updateMarks();
  const time = stamp => full.format(new Date(stamp * 1000));
  let rows = [], selected = null, generation = 0, pending = false, scrubbing = false;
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
    position.textContent = time(stamp) + " · " + durationText(stamp - item.modified) + " i optagelsen";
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
        if (index >= 0 && next && next.modified <= item.modified + item.duration + 4) void play(next);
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
  seek.oninput = () => { scrubbing = true; position.textContent = time(Number(seek.value)); };
  seek.onchange = () => {
    scrubbing = false;
    const stamp = Number(seek.value);
    const item = [...rows].reverse().find(row => row.modified <= stamp && stamp < row.modified + row.duration);
    if (item) { status.textContent = ""; void play(item, stamp - item.modified); }
    else { player.querySelector("video")?.pause(); gap(); }
  };
  list.onchange = () => {
    scrubbing = false;
    const item = rows.find(row => row.file === list.value);
    if (item) { status.textContent = ""; void play(item); }
  };

  async function load() {
    if (pending) return;
    pending = refresh.disabled = true;
    try {
      const response = await request("rewind", {slot});
      if (!dialog.open) return;
      const now = Math.floor(response.now), first = now - HOURS * 3600;
      rows = Array.isArray(response.items) ? response.items : [];
      scale.replaceChildren();
      for (let hour = 0; hour <= HOURS; hour += 6) {
        scale.append(node("span", hour === HOURS ? "Nu" : clock.format(new Date((first + hour * 3600) * 1000))));
      }
      coverage.replaceChildren();
      const periods = [];
      for (const row of rows) {
        const end = row.modified + row.duration, last = periods[periods.length - 1];
        if (last && row.modified - last.end <= 4) last.end = Math.max(last.end, end);
        else periods.push({start: row.modified, end});
      }
      for (const period of periods) {
        const bar = node("i");
        const from = Math.max(first, period.start), to = Math.min(now, period.end);
        bar.style.left = 100 * (from - first) / (HOURS * 3600) + "%";
        bar.style.width = 100 * Math.max(0, to - from) / (HOURS * 3600) + "%";
        coverage.append(bar);
      }
      seek.min = String(first);
      seek.max = String(now);
      seek.disabled = list.disabled = !rows.length;
      list.replaceChildren(new Option("Vælg tidspunkt", ""), ...rows.slice().reverse().map(row => new Option(time(row.modified), row.file)));
      if (selected) list.value = selected;
      else {
        seek.value = String(rows.length ? Math.floor(rows[rows.length - 1].modified) : now);
        position.textContent = rows.length ? "Vælg et tidspunkt med video." : "Arkivet er tomt.";
      }
      if (mayClip && from === null && until === null && markFrom.disabled !== seek.disabled) updateMarks();
      status.textContent = [response.status, rows.length ? "Ældste optagelse " + time(rows[0].modified) : "Ingen færdige optagelser endnu"].filter(Boolean).join(" · ");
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
