export function googleAccountPanel(hass) {
  function element(tag, text = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function button(text, fn) {
    const node = element("button", text);
    node.type = "button";
    node.onclick = fn;
    return node;
  }
  function field(label, type = "text") {
    const wrapper = element("label", label + " ");
    const input = element("input");
    input.type = type;
    input.autocomplete = type === "password" ? "new-password" : "off";
    input.spellcheck = false;
    wrapper.append(input);
    return {wrapper, input};
  }
  const panel = element("section");
  const config = element("details"), summary = element("summary", "Indstil Google OAuth-klient");
  const id = field("OAuth-klient-id"), secret = field("Klienthemmelighed", "password"), redirect = field("Registreret HTTPS-returadresse", "url");
  id.input.maxLength = 260;
  secret.input.maxLength = 256;
  redirect.input.maxLength = 512;
  redirect.input.placeholder = "https://dit-home-assistant-domæne/api/tiny_liveboard/google/callback";
  const info = element("p", "Valgfrit. Google-kontoen ændrer ikke dit Home Assistant-login. Åbn godkendelsen i en almindelig browser, ikke på vægpanelet.");
  const output = element("output");
  output.setAttribute("role", "status");
  const link = element("a", "Åbn Google-godkendelsen i browseren");
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.hidden = true;
  let state = null, busy = false;

  async function send(action, values = {}) {
    if (busy) return null;
    busy = true;
    try {
      const result = await hass.callWS({type:"tiny_liveboard/google_link", action, ...values});
      state = result;
      refreshView();
      return result;
    } catch (error) {
      output.textContent = error?.message || "Google-indstillingerne kunne ikke åbnes.";
      return null;
    } finally { busy = false; }
  }

  const check = button("Tjek kontostatus", () => send("status"));
  const save = button("Gem OAuth-klient", async () => {
    const values = {client_id:id.input.value.trim(), secret:secret.input.value.trim(), redirect:redirect.input.value.trim()};
    secret.input.value = "";
    await send("configure", values);
  });
  const start = button("Forbered Google-login", async () => {
    link.hidden = true;
    link.removeAttribute("href");
    const result = await send("begin");
    if (!result?.authorization_url) return;
    try {
      const url = new URL(result.authorization_url);
      if (url.origin !== "https://accounts.google.com" || url.pathname !== "/o/oauth2/v2/auth") throw Error();
      link.href = url.href;
      link.hidden = false;
    } catch { output.textContent = "Google-adressen kunne ikke verificeres."; }
  });
  const confirm = button("Bekræft denne Google-konto", () => send("confirm"));
  const cancel = button("Annullér tilknytning", async () => {
    const result = await send("cancel");
    if (result?.revoked === false) output.textContent = "Tilknytningen er annulleret. Fjern om nødvendigt adgangen på din Google-konto.";
  });
  const disconnect = button("Frakobl Google-konto", async () => {
    if (!window.confirm("Vil du fjerne tilknytningen til Google i Tiny LiveBoard?")) return;
    const result = await send("disconnect");
    if (result?.revoked === false) output.textContent = "Frakoblet her. Tilbagekaldelse hos Google kunne ikke bekræftes.";
  });
  function refreshView() {
    start.hidden = !state?.configured || !!state?.linked || !!state?.pending;
    cancel.hidden = !state?.pending;
    confirm.hidden = !state?.confirm_email;
    disconnect.hidden = !state?.linked;
    config.hidden = !!state?.linked;
    if (!state?.pending || state?.confirm_email) {
      link.hidden = true;
      link.removeAttribute("href");
    }
    if (state?.redirect && !redirect.input.value) redirect.input.value = state.redirect;
    output.textContent = state?.linked ? "Tilknyttet: " + state.email :
      state?.confirm_email ? "Kontrollér og bekræft: " + state.confirm_email :
      state?.pending ? "Afventer Google. Åbn godkendelsen, og vælg derefter Tjek kontostatus." :
      state?.configured ? "OAuth-klienten er klar. Ingen Google-konto er tilknyttet." :
      "Ingen Google-konto tilknyttet.";
  }
  config.append(summary, id.wrapper, secret.wrapper, redirect.wrapper, save);
  panel.append(info, check, config, start, link, confirm, cancel, disconnect, output);
  refreshView();
  return panel;
}
