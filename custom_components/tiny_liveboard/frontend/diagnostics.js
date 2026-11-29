const STORAGE_KEY = "tiny-liveboard-diagnostics";
const LIMIT = 180;
const requested = new URLSearchParams(location.search).get("debug") === "1";
let enabled = requested;
let entries = [];
let skipped = 0;
try {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
  if (saved) {
    enabled ||= saved.enabled === true;
    skipped = saved.skipped || 0;
    entries = Array.isArray(saved.entries) ? saved.entries.slice(-LIMIT) : [];
  }
} catch {}

function persist() {
  try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({enabled, entries, skipped})); } catch {}
}

export function diagnosticsEnabled() { return enabled; }

// Callers supply fixed event names and labels. No exception text, names, URLs or
// payloads cross this boundary. Measurements are deliberately restricted to numbers.
export function debugEvent(surface, event, result, metrics = {}) {
  if (!enabled) return;
  const numeric = Object.fromEntries(Object.entries(metrics).filter(([, value]) => Number.isFinite(value)));
  const time = new Date().toISOString();
  const previous = entries[entries.length - 1];
  if (event === "remote_preview" && !Object.keys(numeric).length &&
      previous?.event === event && previous.surface === surface && previous.result === result &&
      Date.parse(time) - Date.parse(previous.lastSeen || previous.time) < 1000) {
    previous.repeats = (previous.repeats || 1) + 1;
    previous.lastSeen = time;
    persist();
    return;
  }
  entries.push({time, surface, event, result, ...numeric});
  if (entries.length > LIMIT) {
    entries.shift();
    skipped++;
  }
  persist();
}

export function errorKind(error) {
  const codes = ["conflict", "unauthorized", "offline", "busy", "invalid_layout", "invalid_card",
    "invalid_config", "not_found", "unavailable", "connection_error", "timeout"];
  if (codes.includes(error?.code)) return error.code;
  const names = ["ReferenceError", "TypeError", "SyntaxError", "TimeoutError", "AbortError", "NotSupportedError"];
  return names.includes(error?.name) ? error.name : "failed";
}

function captureFrontendError(event) {
  if (!event.filename) return;
  const filename = new URL(event.filename, location.href);
  const moduleDir = new URL("./", import.meta.url);
  if (filename.origin !== moduleDir.origin || !filename.pathname.startsWith(moduleDir.pathname)) return;
  const file = filename.pathname.slice(moduleDir.pathname.length);
  if (!/^(bootstrap|display|remote|widgets|camera|layout|studio|themes|compat|diagnostics)\.js$/.test(file)) return;
  debugEvent("client", "frontend_exception", errorKind(event.error), {line: event.lineno, column: event.colno});
}

function updateErrorCapture() {
  if (typeof window === "undefined") return;
  if (enabled) window.addEventListener("error", captureFrontendError);
  else window.removeEventListener("error", captureFrontendError);
}
updateErrorCapture();

export function recordNews(surface, event, response) {
  if (!enabled) return;
  const statuses = Object.values(response.status || {});
  const failed = statuses.filter(item => item.ok === false).length;
  const articles = Array.isArray(response.items) ? response.items.length : 0;
  debugEvent(surface, event, failed ? (articles ? "partial" : "source_error") : articles ? "articles" : "empty",
    {articles, sources: statuses.length, failed});
  for (const [index, item] of statuses.entries()) {
    if (item.ok !== false) continue;
    const status = /^HTTP ([1-5][0-9]{2})$/.exec(item.error || "");
    debugEvent(surface, "news_source", "failed",
      {source: index + 1, articles: item.count, cached: item.cached_count, httpStatus: status ? Number(status[1]) : undefined});
  }
}

export function cameraResult(text) {
  if (!text) return "";
  if (text.startsWith("LIVE")) {
    return text.includes("MSE") ? "frames_mse" : text.includes("Home Assistant") ? "frames_ha" : "frames_webrtc";
  }
  if (/stoppet/i.test(text)) return "frames_stalled";
  if (/ingen livevideo/i.test(text)) return "no_live_video";
  if (/prøver MJPEG/i.test(text)) return "trying_mjpeg";
  if (/MJPEG|stillbillede/i.test(text)) return "image_without_verified_frames";
  if (/forbinder|modtager/i.test(text)) return "connecting";
  if (/utilgængelig|svarer ikke|ingen video/i.test(text)) return "unavailable";
  if (/prøver igen/i.test(text)) return "retry";
  if (/konfigurer|vælg kamera/i.test(text)) return "not_configured";
  return "status_changed";
}

export function diagnosticsPanel(version, onEnable = () => {}) {
  const panel = document.createElement("details");
  panel.open = true;
  const summary = document.createElement("summary");
  summary.textContent = "Testlog";
  const description = document.createElement("p");
  description.textContent = "Start logning, genskab fejlen og hent loggen. På vægskærmen kan du tilføje ?debug=1 til Tiny LiveBoard-adressen før testen.";
  const status = document.createElement("output");
  status.setAttribute("role", "status");
  const button = (label, action) => {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = label;
    control.onclick = action;
    return control;
  };
  const toggle = button("", () => {
    enabled = !enabled;
    if (enabled) {
      debugEvent("client", "logging", "started");
    }
    onEnable();
    updateErrorCapture();
    persist();
    paint();
  });
  const reportText = () => {
    const ua = navigator.userAgent;
    const report = {
      format: "tiny-liveboard-testlog-v1", version, exported: new Date().toISOString(),
      client: {
        chromiumMajor: Number(/(?:Chrome|Chromium)\/(\d+)/.exec(ua)?.[1]) || null,
        androidMajor: Number(/Android (\d+)/.exec(ua)?.[1]) || null,
        webView: /; wv\)/.test(ua), width: window.innerWidth, height: window.innerHeight
      },
      skipped, entries
    };
    return JSON.stringify(report, null, 2);
  };
  const download = button("Hent testlog", () => {
    const url = URL.createObjectURL(new Blob([reportText()], {type: "application/json"}));
    const link = document.createElement("a");
    link.href = url;
    link.download = "tiny-liveboard-testlog.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    paint();
  });
  const recent = document.createElement("pre");
  recent.style.cssText = "max-height:11em;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere";
  recent.hidden = true;
  const show = button("Vis seneste hændelser", () => {
    recent.hidden = false;
    recent.textContent = entries.slice(-16).map(item =>
      [new Date(item.time).toLocaleTimeString(), item.surface, item.event, item.result].join(" · ")
    ).join("\n") || "Ingen hændelser endnu";
  });
  const raw = document.createElement("textarea");
  raw.readOnly = true;
  raw.hidden = true;
  raw.rows = 6;
  raw.style.cssText = "width:100%;box-sizing:border-box";
  raw.setAttribute("aria-label", "Testlog som tekst");
  const copy = button("Vis log til kopiering", () => {
    raw.value = reportText();
    raw.hidden = false;
    raw.focus();
    raw.select();
  });
  const clear = button("Ryd testlog", () => {
    entries = [];
    skipped = 0;
    recent.hidden = raw.hidden = true;
    recent.textContent = raw.value = "";
    persist();
    paint();
  });
  const paint = () => {
    toggle.textContent = enabled ? "Stop logning" : "Start logning";
    status.textContent = enabled ? "Logning aktiv i denne fane" : "Logning stoppet";
    download.disabled = copy.disabled = clear.disabled = entries.length === 0 && !enabled;
  };
  panel.append(summary, description, toggle, download, copy, show, clear, status, recent, raw);
  paint();
  return panel;
}

export function installDebugPanel(host, version, onEnable, open = false) {
  if (!requested && !open) return;
  if (open) {
    enabled = true;
    updateErrorCapture();
    debugEvent("dashboard", "remote_debug", "opened");
    onEnable?.();
  }
  const existing = host.querySelector(".tl-debug-panel");
  if (existing && !open) return;
  existing?.remove();
  const wrapper = document.createElement("div");
  wrapper.className = "tl-debug-panel";
  wrapper.style.cssText = "position:absolute;top:4px;left:4px;z-index:80;max-width:min(92%,420px);max-height:90%;overflow:auto;background:#15273b;color:white;padding:6px;font:14px system-ui;border-radius:6px";
  const panel = diagnosticsPanel(version, onEnable);
  panel.open = open;
  wrapper.append(panel);
  host.append(wrapper);
}
