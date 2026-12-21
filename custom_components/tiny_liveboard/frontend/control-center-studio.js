import {groupDispatchStudio} from "./control-group-switch.js?v=0.1.81";
import {controlGroupEditor} from "./control-group-editor.js?v=0.1.81";
import {createControlActions, switchBlock, controlStatusText} from "./control-center-actions.js?v=0.1.81";

const reasons = new Map([
  ["offline", "Skærmen er offline."],
  ["busy", "Skærmen er optaget. Afslut Live Remote eller vent på det igangværende skift."],
  ["conflict", "Skærmens profil er ændret. Vælg LiveBoard igen."],
  ["unauthorized", "Ingen adgang til dette LiveBoard."],
  ["not_found", "Skærmen er ikke længere registreret."],
  ["local", "Luk Studio på denne skærm, før du skifter LiveBoard."]
]);

export function controlCenterStudio({callWS, boards, active, localDevice, onSnapshot, groupActive=()=>true,
  doc=document, now=()=>performance.now(), showSchedule,onScreenChange}) {
  const make = (tag, text="") => {
    const el = doc.createElement(tag);
    el.textContent = text;
    return el;
  };
  const option = (value, text) => Object.assign(make("option", text), {value});
  const label = (text, select) => {
    const el = make("label", text);
    el.style.display = "block";
    select.style.width = "100%";
    el.append(select);
    return el;
  };
  const root = make("section"), screen = make("select"), board = make("select");
  const send = make("button", "Skift nu"), refresh = make("button", "Opdatér skærme");
  const status = make("p"), hint = make("p");
  root.setAttribute("aria-label", "Fjernskift");
  status.setAttribute("role", "status");
  hint.setAttribute("aria-live", "polite");
  send.type = refresh.type = "button";
  const heading = make("h3", "Vis layout på en skærm");
  const description = make("p", "Vælg en skærm for at planlægge skift. Vil du bare se ét layout nu, kan du skifte uden at ændre tidsplanen.");
  const buttons = make("div");
  buttons.className = "studio-screen-actions";
  buttons.append(send, refresh);
  root.append(heading, description, label("Skærm", screen), label("Gemt layout", board),
    hint, buttons, status);
  const autoHelp = make("small", "Efter et manuelt skift: vælg Følg automatisk i LiveBoard-menuen på vægpanelet for at vende tilbage til tidsplanen.");
  autoHelp.hidden = true;
  root.append(autoHelp);

  let rows = [], loading = false, switching = false, locked = false, closed = false;
  let cancel, deadline, notice = "Hent eller opdatér skærmlisten.";
  const valid = () => !closed && !locked && active();
  const selected = () => rows.find(row => row.device === screen.value);
  const blocked = (row, id) => row && row.device === localDevice ? "local" : switchBlock(row, id);
  const choices = row => Array.from(boards()).filter(item =>
    item.id && Array.isArray(row?.allowedBoardIds) && row.allowedBoardIds.includes(item.id));

  // One serial operation per editor. Bound the WebSocket itself as well as the
  // polling loop. Late responses never reach the actions instance after disposal.
  function timed(ms, message) {
    let timer;
    return new Promise((resolve, reject) => {
      timer = setTimeout(() => message ? reject(Error("timeout")) : resolve(), ms);
      cancel = () => reject(Error("closed"));
      if (message) Promise.resolve(callWS(message)).then(resolve, reject);
    }).finally(() => { clearTimeout(timer); cancel = null; });
  }
  const actions = createControlActions(message => {
    const remaining = deadline == null ? 5000 : deadline - now();
    if (!valid() || remaining <= 0) throw Error("timeout");
    return timed(remaining, message);
  });

  function render() {
    const row = selected(), busy = loading || switching || locked || closed || groupSwitch.busy;
    const available = choices(row);
    const reason = blocked(row, available[0]?.id);
    screen.disabled = busy || !rows.length;
    refresh.disabled = busy;
    board.disabled = busy || !!reason;
    send.disabled = busy || !!blocked(row, board.value) || !available.some(b => b.id === board.value);
    hint.textContent = loading ? "Henter skærmstatus…" : !row ? notice :
      reason === "unauthorized" ? "Ingen gemte layouts er tilgængelige for denne skærm." :
      reasons.get(reason) || "Viser nu: " +
      (Array.from(boards()).find(item=>item.name === row.profile)?.title || row.profile || "Standardlayout");
  }
  function changeScreen() {
    board.replaceChildren(option("", "Vælg layout"));
    for (const item of choices(selected())) board.append(option(item.id, item.title));
    render();
  }
  function showRows(fresh) {
    const old = screen.value;
    rows = fresh.filter(r => typeof r?.device === "string" && r.device);
    screen.replaceChildren(option("", "Vælg skærm"));
    for (const row of rows) {
      const suffix = row.online !== true ? " · Offline" : row.locked ? " · Live Remote" : "";
      screen.append(option(row.device, (row.name || row.device) + suffix));
    }
    screen.value = rows.some(r => r.device === old) ? old : "";
    changeScreen();
  }
  async function load() {
    loading = true;
    render();
    try {
      const fresh = await actions.snapshot();
      if (!valid()) return;
      showRows(fresh);
      onSnapshot?.(rows);
      notice = rows.length ? "Vælg det vægpanel, du vil skifte." : "Ingen registrerede skærme. Åbn Tiny LiveBoard på vægpanelet først.";
    } catch {
      if (!valid()) return;
      showRows([]);
      notice = "Skærmstatus kunne ikke hentes. Prøv at opdatere igen.";
    } finally {
      loading = false;
      if (valid()) render();
    }
  }

  async function poll() {
    while (valid() && now() < deadline) {
      await timed(Math.min(500, deadline - now()));
      if (!valid() || now() >= deadline) break;
      try {
        const result = await actions.status();
        if (now() >= deadline) break;
        if (result.status !== "requested") return result.status;
      } catch (error) {
        // Retry only the same status lookup on transient connection loss.
        if (error?.code === "not_found" || error?.code === "unauthorized" ||
            error?.message === "invalid_response") break;
      }
    }
    return "timeout";
  }

  screen.onchange = () => { status.textContent = ""; autoHelp.hidden = true; changeScreen(); onScreenChange?.(selected()); };
  board.onchange = () => { status.textContent = ""; render(); };
  refresh.onclick = () => {
    if (valid() && !loading && !switching && !groupSwitch.busy) return load();
  };
  send.onclick = async () => {
    const row = selected(), id = board.value;
    if (!valid() || switching || groupSwitch.busy || loading || blocked(row, id) || !choices(row).some(b => b.id === id)) return;
    switching = true;
    groupSwitch.paint();
    render();
    status.textContent = "Kontrollerer skærmen…";
    try {
      const snapshot = await actions.snapshot();
      if (!valid()) return;
      const fresh = snapshot.find(r => r?.device === row.device);
      const reason = blocked(fresh, id) || (fresh.profile !== row.profile ? "conflict" : null);
      if (reason) {
        status.textContent = "Skift afvist. " + reasons.get(reason);
        return;
      }
      // Server rechecks expected_profile under its lock. Never resend a switch.
      deadline = now() + 17000;
      await actions.request(row, id);
      if (!valid()) return;
      status.textContent = controlStatusText("requested");
      const result = await poll();
      if (valid()) {
        status.textContent = controlStatusText(result);
        autoHelp.hidden = result !== "applied";
      }
    } catch (error) {
      if (!valid()) return;
      const reason = reasons.get(error?.code);
      if (reason) status.textContent = "Skift afvist. " + reason;
      else if (deadline == null) status.textContent = "Ikke sendt. Skærmstatus kunne ikke kontrolleres.";
      else status.textContent = controlStatusText("timeout");
    } finally {
      deadline = null;
      actions.abandon();
      switching = false;
      groupSwitch.paint();
      if (valid()) await load();
    }
  };
  const groups = controlGroupEditor({doc, callWS, active:()=>valid() && groupActive()});
  const groupSwitch = groupDispatchStudio({doc, callWS, active:()=>valid() && groupActive(),
    boards, localDevice, now, otherSwitching:()=>switching, onBusy:render});
  const closeGroups=()=>{groups.reset();groupSwitch.reset();};
  if (showSchedule) {
    const plan = make("button", "Planlæg skift");
    plan.type = "button";
    plan.onclick = () => { if (valid()) showSchedule(selected()); };
    buttons.append(plan);
  }
  const advanced = make("details");
  advanced.className = "studio-screen-groups";
  advanced.append(make("summary", "Skærmgrupper og fælles skift"), groups.root, groupSwitch.root);
  root.append(advanced);
  showRows([]);
  return {
    root, refresh:refresh.onclick, closeGroups,
    get switching() { return switching || groupSwitch.busy; },
    setLocked(value) {
      if (locked === value || closed) return;
      locked = value;
      root.hidden = locked;
      if (locked) { cancel?.(); closeGroups(); }
      status.textContent = "";
      showRows([]);
    },
    dispose() { closed = true; cancel?.(); closeGroups(); }
  };
}
