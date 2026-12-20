const ID = /^[0-9a-f]{32}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIMED = /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:\d{2})$/;
const REFRESH = 65000;
const BACKOFF = 120000;
const REQUEST_TIMEOUT = 12000;

export function googleBusyText(result, now, zone) {
  if (!["complete", "incomplete"].includes(result?.status) ||
      !Array.isArray(result.blocks) || result.blocks.length > 20) return "";
  try {
    const clock = new Intl.DateTimeFormat("da-DK", {timeZone: zone, hour: "2-digit", minute: "2-digit"});
    const date = new Intl.DateTimeFormat("da-DK", {timeZone: zone, day: "numeric", month: "short"});
    const today = new Intl.DateTimeFormat("sv-SE", {timeZone: zone, year: "numeric",
      month: "2-digit", day: "2-digit"}).format(new Date(now));
    const dayLabel = value => new Date(value + "T12:00:00Z").toLocaleDateString("da-DK",
      {timeZone: "UTC", day: "numeric", month: "short"});
    const blocks = [];
    for (const row of result.blocks) {
      if (typeof row?.all_day !== "boolean" || typeof row.start !== "string" ||
          typeof row.end !== "string" || row.start.length > 64 || row.end.length > 64) return "";
      if (row.all_day) {
        if (!DAY.test(row.start) || !DAY.test(row.end) || row.start >= row.end ||
            ![row.start, row.end].every(v => new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v)) return "";
        if (row.end > today) blocks.push(row.start <= today ? "i dag hele dagen" : dayLabel(row.start) + " hele dagen");
      } else {
        const first = new Date(row.start), last = new Date(row.end);
        if (!TIMED.test(row.start) || !TIMED.test(row.end) || !(last > first)) return "";
        if (+last > now) blocks.push(first <= now ? "nu til " + clock.format(last) :
          date.format(first) + " " + clock.format(first) + "–" +
          (date.format(first) === date.format(last) ? "" : date.format(last) + " ") + clock.format(last));
      }
    }
    const partial = result.status === "incomplete" || blocks.length > 3;
    return blocks.length ? "Google · Optaget " + blocks.slice(0, 3).join(" · ") +
      (partial ? " (uddrag)" : "") : partial ? "Google · Ufuldstændig oversigt" : "Google · Ingen kommende optaget-tider";
  } catch { return ""; }
}

export function googleScreenReader({scope, paint, now = Date.now, timeout = setTimeout, clear = clearTimeout}) {
  let key = null, generation = 0, pending = false, next = 0, visibleUntil = 0, result = null, timer;
  const same = (a, b) => !!a && !!b && a.user === b.user && a.socket === b.socket &&
    a.generation === b.generation && a.board === b.board && a.device === b.device && a.zone === b.zone;
  const wipe = () => {result = null; visibleUntil = 0; paint("");};
  function reset() {
    generation++;
    clear(timer);
    timer = undefined;
    key = null;
    pending = false;
    next = 0;
    wipe();
  }
  function tick() {
    const current = scope();
    if (!current || !ID.test(current.device) || !ID.test(current.board)) {
      if (key || result || pending) reset();
      return;
    }
    if (!same(current, key)) {
      reset();
      key = current;
    }
    const at = now();
    if (result && at >= visibleUntil) wipe();
    if (result) paint(googleBusyText(result, at, current.zone));
    if (pending || at < next) return;
    pending = true;
    const run = generation;
    timer = timeout(() => {
      if (run !== generation) return;
      generation++;
      pending = false;
      next = now() + BACKOFF;
      wipe();
    }, REQUEST_TIMEOUT);
    // Keep only a short-lived, title-free time projection in memory.
    Promise.resolve().then(() => current.call({type: "tiny_liveboard/google_calendar_display", device: current.device}))
      .then(reply => {
        if (run !== generation) return;
        if (!same(current, scope())) { reset(); return; }
        const value = googleBusyText(reply, now(), current.zone);
        next = now() + (value || reply?.status === "throttled" ? REFRESH : BACKOFF);
        if (!value) { wipe(); return; }
        result = {status:reply.status, blocks:reply.blocks.map(({start,end,all_day})=>({start,end,all_day}))};
        visibleUntil = next;
        paint(value);
      })
      .catch(() => { if (run === generation) { next = now() + BACKOFF; wipe(); } })
      .finally(() => { if (run === generation) { clear(timer); timer = undefined; pending = false; } });
  }
  return {tick, reset};
}

export function googleCalendarSettings(doc, {call, active, onSaved}) {
  const make = (name, value = "") => {
    const node = doc.createElement(name);
    node.textContent = value;
    return node;
  };
  const root = make("fieldset"), legend = make("legend", "Google Kalender på skærm");
  const help = make("p", "Slå kun til på en skærm, hvor andre må se dine optaget-tider. Ingen titler, noter eller deltagere. Virker kun på en skærm registreret med din aktive administratorbruger og med et kalenderkort på det valgte LiveBoard.");
  const load = make("button", "Hent skærme og LiveBoards"), save = make("button", "Aktivér skærmvisning");
  const disable = make("button", "Slå skærmvisning fra"), note = make("output");
  const boardLabel = make("label", "LiveBoard "), deviceLabel = make("label", "Skærm ");
  const board = make("select"), device = make("select");
  board.setAttribute("aria-label", "LiveBoard"); device.setAttribute("aria-label", "Skærm");
  const confirmLabel = make("label", "Jeg vil vise optaget-tider fra min primære Google Kalender her "), confirm = make("input");
  note.setAttribute("role", "status");
  confirm.type = "checkbox";
  load.type = save.type = disable.type = "button";
  boardLabel.append(board); deviceLabel.append(device); confirmLabel.append(confirm);
  root.append(legend, help, load, boardLabel, deviceLabel, confirmLabel, save, disable, note);
  let state = null, linked = false, busy = false;
  const refresh = () => {
    load.disabled = busy;
    board.disabled = device.disabled = confirm.disabled = busy || !linked || !state;
    save.disabled = busy || !linked || !state || !confirm.checked || !ID.test(board.value) || !ID.test(device.value);
    disable.disabled = busy || !state?.enabled;
  };
  const rows = (select, values, picked, empty) => {
    const option = (title, id) => {const node = make("option", title); node.value = id; return node;};
    select.replaceChildren(option(empty, ""));
    const seen = new Set();
    for (const row of Array.isArray(values) ? values.slice(0, 128) : []) {
      if (typeof row?.id !== "string" || !ID.test(row.id) || typeof row.name !== "string" ||
          seen.has(row.id)) continue;
      seen.add(row.id);
      select.append(option(row.name.slice(0, 100), row.id));
    }
    select.value = seen.has(picked) ? picked : "";
  };
  const choice = value => Number.isSafeInteger(value?.revision) && value.revision >= 0 &&
    typeof value.enabled === "boolean" && (!value.enabled || (
      typeof value.device_id === "string" && ID.test(value.device_id) &&
      typeof value.board_id === "string" && ID.test(value.board_id)));
  load.onclick = async () => {
    if (busy || !active()) return;
    busy = true; state = null; linked = false; confirm.checked = false; refresh();
    try {
      const current = await call({type: "tiny_liveboard/google_link", action: "display_status"});
      if (!active()) return;
      if (!choice(current?.calendar_display) || !Array.isArray(current.boards) ||
          !Array.isArray(current.devices)) throw Error();
      state = current.calendar_display;
      linked = current.calendar_linked === true;
      rows(board, current.boards, state.board_id, "Vælg LiveBoard");
      rows(device, current.devices, state.device_id, "Vælg skærm");
      note.textContent = !linked ? "Godkend først læseadgang til Google Kalender." :
        state.enabled ? "Aktiveret. Kun den gemte kombination kan vise optaget-tider." :
        "Slået fra. Vælg skærm og LiveBoard for at aktivere.";
    } catch { if (active()) note.textContent = "Indstillingerne kunne ikke hentes. Prøv igen."; }
    finally { busy = false; if (active()) refresh(); }
  };
  async function change(enabled) {
    if (!active() || busy || !state || (enabled ? save.disabled : disable.disabled)) return;
    const request = {type: "tiny_liveboard/google_link", action: "display_configure",
      display_revision: state.revision, display_enabled: enabled};
    if (enabled) Object.assign(request, {display_board: board.value, display_device: device.value});
    busy = true; confirm.checked = false; refresh();
    try {
      const reply = (await call(request))?.calendar_display;
      if (!active()) return;
      if (!choice(reply) || reply.revision !== request.display_revision + 1 || reply.enabled !== enabled ||
          (enabled && (reply.board_id !== request.display_board || reply.device_id !== request.display_device))) throw Error();
      state = reply;
      note.textContent = enabled ? "Gemt: optaget-tider på den valgte skærm og det valgte LiveBoard." : "Skærmvisning er slået fra.";
      onSaved?.();
    } catch {
      state = null;
      if (active()) note.textContent = "Gemning kunne ikke bekræftes. Hent indstillingerne igen; der forsøges ikke automatisk.";
    } finally { busy = false; if (active()) refresh(); }
  }
  save.onclick = () => change(true);
  disable.onclick = () => change(false);
  confirm.onchange = refresh;
  board.onchange = device.onchange = () => {confirm.checked = false; refresh();};
  refresh();
  return root;
}
