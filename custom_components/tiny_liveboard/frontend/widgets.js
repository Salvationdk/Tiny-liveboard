import {cloneConfig} from "./compat.js?v=0.1.30";

export const widgetKinds = [
  ["lovelace", "Lovelace-kort"], ["weather", "Vejrwidget"], ["state", "Sensor eller status"],
  ["toggle", "Tænd / sluk"], ["button", "Trykknap"], ["brightness", "Lysstyrke"],
  ["temperature", "Termostat"], ["history", "Historikgraf"], ["gauge", "Måleinstrument"]
];

export const weatherViews = [
  ["current", "Vejret lige nu"], ["hourly", "Timeprognose"], ["daily", "Døgnprognose"],
  ["rain", "Nedbør og lyn"], ["wind", "Vind og vindkort"], ["alerts", "Vejrvarsler"],
  ["sun", "Sol og måne"], ["observations", "DMI-stationsmålinger"], ["advice", "Pollen og hverdagsvejr"]
];

export function widgetConfigured(widget) {
  if (widget.kind === "lovelace") return !!widget.card?.type;
  return widget.kind === "weather" || !!widget.entity;
}

export function appendOptions(select, options, value) {
  for (const [key, label] of options) select.add(new Option(label, key));
  select.value = value;
}

const widgetDomains = {
  toggle: ["light", "switch", "fan", "input_boolean"],
  button: ["button", "input_button"],
  brightness: ["light"],
  temperature: ["climate"],
  weather: ["weather"]
};

export function entityPicker(hass, selected, onChange, {
  domains, multiple = false, placeholder = "Vælg entitet", title = "Entitet"
} = {}) {
  const label = document.createElement("label");
  label.textContent = title;
  const search = document.createElement("input");
  search.type = "search";
  search.placeholder = "Søg efter navn eller ID";
  search.setAttribute("aria-label", search.placeholder);
  const select = document.createElement("select");
  select.setAttribute("aria-label", placeholder);
  select.multiple = multiple;
  if (multiple) select.size = 5;
  const choices = Object.entries(hass.states)
    .filter(([id]) => !domains || domains.includes(id.split(".")[0]))
    .map(([id, state]) => [id, state.attributes?.friendly_name || id])
    .sort((a, b) => a[1].localeCompare(b[1], "da"));
  const update = () => {
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    const matches = choices.filter(([id, name]) => terms.every(term => (name + " " + id).toLowerCase().includes(term)));
    const ids = new Set([...selected, ...matches.slice(0, 16).map(([id]) => id)]);
    select.replaceChildren();
    if (!multiple) select.add(new Option(placeholder, ""));
    for (const id of ids) {
      const name = hass.states[id]?.attributes?.friendly_name || id;
      select.add(new Option(name === id ? id : name + " (" + id + ")", id, false, selected.includes(id)));
    }
    if (!multiple) select.value = selected[0] || "";
  };
  search.oninput = update;
  select.onchange = () => {
    selected = Array.from(select.selectedOptions, option => option.value).filter(Boolean);
    onChange(selected);
  };
  update();
  if (!multiple) Object.defineProperty(label, "value", {
    get: () => selected[0] || "",
    set: value => {
      selected = value ? [value] : [];
      search.value = "";
      update();
    }
  });
  label.append(search, select);
  return label;
}

function cardChoices(config) {
  return (config.views || []).flatMap((view, index) => [
    ...(view.cards || []),
    ...(view.sections || []).flatMap(section => section.cards || [])
  ].filter(card => typeof card?.type === "string").map(card => [
    card, (view.title || "Visning " + (index + 1)) + " · " +
      (card.title || card.name || card.entity || card.type)
  ]));
}

function existingCards(hass, onCard) {
  const field = document.createElement("fieldset");
  const dashboard = document.createElement("select");
  dashboard.setAttribute("aria-label", "Lovelace-dashboard");
  const path = Object.values(hass.panels || {})
    .filter(panel => panel.component_name === "lovelace")
    .map(panel => [panel.url_path, panel.title || panel.url_path]);
  appendOptions(dashboard, [["", "Standarddashboard"], ...path], "");
  const load = document.createElement("button");
  load.textContent = "Hent kort fra dashboard";
  const cards = document.createElement("select");
  cards.setAttribute("aria-label", "Eksisterende Lovelace-kort");
  const use = document.createElement("button");
  use.textContent = "Brug valgt kort";
  const status = document.createElement("small");
  status.setAttribute("role", "status");
  cards.hidden = use.hidden = true;
  let choices = [];
  dashboard.onchange = () => { cards.hidden = use.hidden = true; status.textContent = ""; };
  load.onclick = async () => {
    load.disabled = dashboard.disabled = true;
    cards.hidden = use.hidden = true;
    status.textContent = "Henter kort…";
    try {
      const url_path = dashboard.value;
      const config = await hass.callWS({type: "lovelace/config", ...(url_path ? {url_path} : {})});
      choices = cardChoices(config);
      cards.replaceChildren();
      appendOptions(cards, choices.map(([, label], i) => [String(i), label]), "0");
      cards.hidden = use.hidden = !choices.length;
      status.textContent = choices.length ? "" : "Ingen faste kort fundet. Automatisk byggede dashboards kan kræve kortets YAML.";
    } catch {
      status.textContent = "Kunne ikke hente dashboardets kort. Brug kortets YAML i stedet.";
    } finally {
      load.disabled = dashboard.disabled = false;
    }
  };
  use.onclick = () => { if (choices[cards.value]) onCard(cloneConfig(choices[cards.value][0])); };
  field.append(dashboard, load, cards, use, status);
  return field;
}

const templates = [
  ["tile", "Flise"], ["entities", "Entiteter"], ["glance", "Overblik"],
  ["history-graph", "Historikgraf"], ["weather-forecast", "Vejrudsigt"],
  ["thermostat", "Termostat"], ["media-control", "Medieafspiller"],
  ["markdown", "Tekst (Markdown)"]
];
const multipleTemplates = ["entities", "glance", "history-graph"];
const templateDomains = {"weather-forecast": ["weather"], thermostat: ["climate"], "media-control": ["media_player"]};

function cardEditor(hass, widget, change) {
  const editor = document.createElement("div");
  const method = document.createElement("select");
  method.setAttribute("aria-label", "Sådan indsættes Lovelace-kortet");
  appendOptions(method, [["existing", "Fra mit HA-dashboard"], ["template", "Enkel kortskabelon"], ["code", "Indsæt kortets YAML eller JSON"]], widget.card ? "code" : "existing");
  const body = document.createElement("div");
  const setCard = card => change("card", card);
  const draw = () => {
    body.replaceChildren();
    if (method.value === "existing") {
      body.append(existingCards(hass, card => {
        setCard(card);
        method.value = "code";
        draw();
      }));
      return;
    }
    if (method.value === "template") {
      const type = document.createElement("select");
      type.setAttribute("aria-label", "Kortskabelon");
      appendOptions(type, templates, "tile");
      const fields = document.createElement("div");
      const paint = () => {
        const kind = type.value;
        const card = {type: kind};
        fields.replaceChildren();
        if (kind === "markdown") {
          const content = document.createElement("textarea");
          content.placeholder = "Indhold til tekstkort";
          content.setAttribute("aria-label", content.placeholder);
          content.oninput = () => { card.content = content.value; };
          fields.append(content);
        } else {
          fields.append(entityPicker(hass, [], ids => {
            if (multipleTemplates.includes(kind)) card.entities = ids;
            else card.entity = ids[0];
          }, {domains: templateDomains[kind], multiple: multipleTemplates.includes(kind)}));
        }
        const apply = document.createElement("button"), status = document.createElement("small");
        apply.textContent = "Anvend skabelon";
        status.setAttribute("role", "status");
        apply.onclick = () => {
          if (!(card.content?.trim() || card.entity || card.entities?.length)) {
            status.textContent = kind === "markdown" ? "Skriv kortets tekst." : "Vælg mindst én entitet.";
            return;
          }
          setCard(card);
          method.value = "code";
          draw();
        };
        fields.append(apply, status);
      };
      type.onchange = paint;
      body.append(type, fields);
      paint();
      return;
    }
    const code = document.createElement("textarea");
    code.setAttribute("aria-label", "Lovelace-konfiguration");
    code.placeholder = "Indsæt ét kort fra Home Assistants kodeeditor";
    code.value = widget.card ? JSON.stringify(widget.card, null, 2) : "";
    code.rows = 6;
    const apply = document.createElement("button"), status = document.createElement("small");
    apply.textContent = "Anvend kortkode";
    status.setAttribute("role", "status");
    code.oninput = () => code.setCustomValidity("Anvend kortkoden, før du gemmer.");
    apply.onclick = async () => {
      apply.disabled = code.disabled = true;
      try {
        const card = await hass.callWS({type: "tiny_liveboard/parse_card", source: code.value});
        if (!editor.isConnected) return;
        setCard(card);
        code.setCustomValidity("");
        status.textContent = "Kortet er klar.";
      } catch {
        code.setCustomValidity("Kunne ikke læse kortet. Angiv ét kort med type i YAML eller JSON.");
      } finally {
        apply.disabled = code.disabled = false;
        if (code.isConnected) code.reportValidity();
      }
    };
    body.append(code, apply, status);
  };
  method.onchange = draw;
  editor.append(method, body);
  draw();
  return editor;
}

export function widgetInputs(hass, widget, change) {
  const fragment = document.createDocumentFragment();
  if (widget.kind === "lovelace") {
    fragment.append(cardEditor(hass, widget, change));
  } else {
    const weather = widget.kind === "weather";
    if (weather) {
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Vejrvisning");
      appendOptions(select, weatherViews, widget.weatherView || "current");
      select.onchange = () => change("weatherView", select.value);
      fragment.append(select);
    }
    fragment.append(entityPicker(hass, widget.entity ? [widget.entity] : [],
      ids => change("entity", ids[0] || ""), {
        domains: widgetDomains[widget.kind],
        placeholder: weather ? "Brug dashboardets vejrkilde" : "Vælg entitet"
      }));
  }
  return fragment;
}

let cardHelpers, resourceList;
const loadedResources = new Map();

async function getCardHelpers(hass) {
  if (!cardHelpers) cardHelpers = (async () => {
    if (typeof window.loadCardHelpers !== "function") {
      // Use HA's lazy loader when the custom panel opened before a Lovelace dashboard.
      const resolver = customElements.get("partial-panel-resolver")?.prototype;
      const panel = {component_name: "lovelace", url_path: "lovelace"};
      const route = resolver?._getRoutes?.call({hass}, {lovelace: panel})?.routes?.lovelace;
      if (route?.load) await route.load();
    }
    if (typeof window.loadCardHelpers !== "function") throw Error("Lovelace loader unavailable");
    return window.loadCardHelpers();
  })().catch(err => { cardHelpers = null; throw err; });
  return cardHelpers;
}

async function loadCustomResources(hass) {
  if (!resourceList) resourceList = hass.callWS({type: "lovelace/resources"})
    .catch(() => { resourceList = null; return []; });
  for (const resource of await resourceList) {
    let url;
    try { url = new URL(resource.url, location.href); } catch { continue; }
    if (!["http:", "https:"].includes(url.protocol) || loadedResources.has(url.href)) continue;
    if (resource.type === "module") {
      loadedResources.set(url.href, import(url.href).catch(() => {}));
    } else if (["css", "js"].includes(resource.type)) {
      const tag = resource.type === "css" ? "link" : "script";
      let element = Array.from(document.head.querySelectorAll(tag)).find(el => (el.href || el.src) === url.href);
      if (!element) {
        element = document.createElement(tag);
        if (tag === "link") { element.rel = "stylesheet"; element.href = url.href; }
        else element.src = url.href;
        loadedResources.set(url.href, new Promise(resolve => {
          element.onload = element.onerror = resolve;
          document.head.append(element);
        }));
      }
    }
  }
  await Promise.race([
    Promise.all(loadedResources.values()),
    new Promise(resolve => setTimeout(resolve, 6000))
  ]);
}

function containsCard(value, matches) {
  if (!value || typeof value !== "object") return false;
  if (typeof value.type === "string" && matches(value.type)) return true;
  return Object.values(value).some(child => containsCard(child, matches));
}

export async function buildCard(hass, config) {
  if (!config?.type) throw Error("Missing card type");
  if (containsCard(config, type => type === "custom:tiny-liveboard-card")) throw Error("Recursive LiveBoard card");
  const helpers = await getCardHelpers(hass);
  if (containsCard(config, type => type.startsWith("custom:"))) await loadCustomResources(hass);
  const card = helpers.createCardElement(cloneConfig(config));
  if (card.localName === "hui-error-card") throw Error("Lovelace card unavailable");
  card.hass = hass;
  return card;
}
