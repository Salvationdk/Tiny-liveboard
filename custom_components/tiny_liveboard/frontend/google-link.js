export function googleAccountPanel(hass, {active = () => true, profiles = () => []} = {}) {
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
  const preview = element("ul");
  let state = null, busy = false, calendarReconnect = false, accessGeneration = 0;

  async function send(action, values = {}) {
    if (busy || !active()) return null;
    busy = true;
    const generation = accessGeneration;
    preview.replaceChildren();
    try {
      const result = await hass.callWS({type:"tiny_liveboard/google_link", action, ...values});
      if (!active() || generation !== accessGeneration) return null;
      state = result;
      if (!state?.calendar_linked || action === "confirm" || action === "calendar_preview") calendarReconnect = false;
      refreshView();
      return result;
    } catch (error) {
      if (!active() || generation !== accessGeneration) return null;
      if (action === "calendar_preview" && error?.code === "google_calendar_reconnect") {
        calendarReconnect = true;
        refreshView();
      } else {
        output.textContent = error?.message || "Google-indstillingerne kunne ikke åbnes.";
      }
      return null;
    } finally { busy = false; }
  }

  const check = button("Tjek kontostatus", () => send("status"));
  const save = button("Gem OAuth-klient", async () => {
    const values = {client_id:id.input.value.trim(), secret:secret.input.value.trim(), redirect:redirect.input.value.trim()};
    secret.input.value = "";
    await send("configure", values);
  });
  async function prepare(action, values) {
    link.hidden = true;
    link.removeAttribute("href");
    const result = await send(action, values);
    if (!result?.authorization_url) return;
    try {
      const url = new URL(result.authorization_url);
      if (url.origin !== "https://accounts.google.com" || url.pathname !== "/o/oauth2/v2/auth") throw Error();
      link.href = url.href;
      link.hidden = false;
    } catch { output.textContent = "Google-adressen kunne ikke verificeres."; }
  }
  const start = button("Forbered Google-login", () => prepare("begin"));
  const enableCalendar = button("Godkend læseadgang til Google Kalender", () => prepare("begin_calendar"));
  const showCalendar = button("Se de næste 14 dage", async () => {
    const result = await send("calendar_preview");
    const calendar = result?.calendar_preview;
    if (!calendar) return;
    if (!calendar.items.length) output.textContent = "Ingen aftaler i din primære Google Kalender de næste 14 dage.";
    for (const item of calendar.items) {
      let when = item.when;
      if (when.length !== 10) {
        const date = new Date(when);
        if (!Number.isNaN(date.getTime())) when = date.toLocaleString("da-DK", {dateStyle:"medium", timeStyle:"short"});
      }
      preview.append(element("li", when + ": " + item.title));
    }
    if (calendar.more) output.textContent = "Viser de første 20 aftaler.";
  });
  const confirm = button("Bekræft denne Google-konto", () => send("confirm"));
  const cancel = button("Annullér tilknytning", async () => {
    const result = await send("cancel");
    if (result?.revoked === false) output.textContent = "Annulleret i Studio. Kontrollér eventuel tildelt adgang hos Google.";
  });
  const disconnect = button("Frakobl Google-konto", async () => {
    if (!window.confirm("Vil du fjerne tilknytningen til Google i Tiny LiveBoard?")) return;
    const result = await send("disconnect");
    if (result?.revoked === false) output.textContent = "Frakoblet her. Tilbagekaldelse hos Google kunne ikke bekræftes.";
  });
  const extensions = element("details"), extensionHeader = element("summary", "Andre private Google-tjenester");
  const source = element("select");
  source.setAttribute("aria-label", "Gemte LiveBoards til backup");
  const driveHelp = element("p", "Drive-backup gemmer kun placeringer og korttyper. Ingen navne, kameraadresser, aftaler, brugere eller adgangsnøgler.");
  const profileLabel = element("label", "Gemt LiveBoard "), saveBackup = button("Gem visningsbackup i Drive", async () => {
    if (!source.value || !window.confirm("Gem kun LiveBoardets placeringer og korttyper i Tiny LiveBoards private Drive-mappe?")) return;
    const result = await send("drive_backup", {backup_profile: source.value});
    if (result?.service_result?.title && active()) output.textContent = "Visningsbackup gemt i appens private Drive-mappe.";
  });
  const driveControls = element("section");
  profileLabel.append(source);
  driveControls.append(driveHelp, profileLabel, button("Hent gemte LiveBoards", () => {
    if (!active()) return;
    source.replaceChildren();
    for (const [name, title] of profiles()) {
      if (typeof name !== "string" || !name || typeof title !== "string") continue;
      const option = element("option", title); option.value = name; source.append(option);
    }
    source.value = "";
  }), saveBackup);
  const videoId = element("input"); videoId.maxLength = 11;
  videoId.setAttribute("aria-label", "YouTube-video-id");
  const youtubeControls = element("section");
  youtubeControls.append(element("p", "Indtast ét YouTube-video-id. Der afspilles eller downloades ikke video."),
    videoId, button("Slå video op", async () => {
      if (!/^[A-Za-z0-9_-]{11}$/.test(videoId.value.trim())) {
        output.textContent = "Indtast det 11 tegn lange video-id."; return;
      }
      const result = (await send("youtube_lookup", {video_id: videoId.value.trim()}))?.service_result;
      if (!active() || !Array.isArray(result?.items)) return;
      for (const item of result.items) preview.append(element("li", [item.title,item.channel,item.duration].filter(Boolean).join(" · ")));
      output.textContent = result.items.length ? "Videoinformation hentet." : "Videoen er ikke tilgængelig.";
    }));
  const photoLink = element("a", "Åbn Google Fotos og vælg op til tre billeder");
  photoLink.target = "_blank"; photoLink.rel = "noopener noreferrer"; photoLink.hidden = true;
  const photosControls = element("section");
  photosControls.append(button("Start fotovalg", async () => {
    const value = (await send("photos_start"))?.service_result?.picker_url;
    if (!active() || typeof value !== "string") return;
    try {
      const url = new URL(value);
      if (url.origin !== "https://photos.google.com" || !/^\/picker(?:\/[A-Za-z0-9_-]+){0,4}\/?$/.test(url.pathname)) throw Error();
      photoLink.href = url.href; photoLink.hidden = false;
    } catch { output.textContent = "Google Fotos-adressen kunne ikke verificeres."; }
  }), photoLink, button("Vis valgte billeder", async () => {
    const result = (await send("photos_finish"))?.service_result;
    if (!active() || !result) return;
    if (!result.ready) {output.textContent = "Afslut først valget i Google Fotos, og tjek igen om lidt.";return;}
    photoLink.hidden = true; photoLink.removeAttribute("href");
    for (const row of result.items || []) {
      if (!["image/jpeg","image/png","image/webp"].includes(row.mime) ||
          typeof row.image !== "string" || row.image.length > 220000 || !/^[A-Za-z0-9+/=]+$/.test(row.image)) continue;
      const item = element("li");
      const image = element("img"); image.alt = row.title || "Valgt billede"; image.loading = "lazy";
      image.style.cssText = "max-width:100%;height:auto";
      image.src = "data:" + row.mime + ";base64," + row.image;
      item.append(image);preview.append(item);
    }
    output.textContent = result.cleanup_unconfirmed ? "Valget er afsluttet her. Google bekræftede ikke, at valgvinduet blev lukket." :
      result.items?.length ? "Billederne vises kun her og gemmes ikke." : "Ingen valgte billeder i understøttet format.";
  }), button("Luk fotovalget", async () => {
    const result = (await send("photos_cancel"))?.service_result;
    if (result?.closed && active()) {
      photoLink.hidden = true;photoLink.removeAttribute("href");output.textContent = "Fotovalget er lukket.";
    }
  }));
  const added = [];
  extensions.append(extensionHeader, element("p", "Hver tjeneste kræver eget samtykke. Ingen af disse vises på vægpanelet."));
  for (const [service, label, what] of [
    ["tasks", "Google Tasks", "Se åbne opgaver"],
    ["contacts", "Google Kontakter", "Se kontaktnavne"],
    ["gmail", "Gmail", "Se antal ulæste i indbakken"],
    ["drive", "Google Drive", "Se private visningsbackups"],
    ["photos", "Google Fotos", ""],
    ["youtube", "YouTube", ""],
  ]) {
    const section = element("section");
    const startService = button("Godkend " + label, () => prepare("begin_service", {service}));
    const removeService = button("Slå " + label + " fra her", async () => {
      if (!window.confirm("Vil du fjerne denne tjenestes adgang i Tiny LiveBoard?")) return;
      const r = await send("disable_service", {service});
      if (r && active()) output.textContent = "Fjernet i Tiny LiveBoard. Du kan også tilbagekalde appens tilladelser hos Google.";
    });
    const read = button(what, async () => {
      const r = (await send("service_preview", {service}))?.service_result;
      if (!active() || !Array.isArray(r?.items)) return;
      if (service === "gmail" && Number.isSafeInteger(r.inbox?.unread) && Number.isSafeInteger(r.inbox?.total)) {
        output.textContent = r.inbox.unread + " ulæste ud af " + r.inbox.total + " i indbakken.";
        return;
      }
      for (const item of r.items) {
        const li = element("li", item.title + (item.due ? " · " + item.due : ""));
        if (service === "drive") li.append(button("Hent JSON", async () => {
          const saved = (await send("drive_read", {backup_id: item.id}))?.service_result;
          if (!active() || !saved?.snapshot || !/^TinyLiveBoard-visual-[0-9TZ-]+[0-9a-f]{12}\.json$/.test(saved.title)) return;
          const url = URL.createObjectURL(new Blob([JSON.stringify(saved.snapshot)], {type:"application/json"}));
          const link = element("a");
          link.href = url; link.download = saved.title; link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }));
        preview.append(li);
      }
      if (!r.items.length || r.more) output.textContent = r.more ? "Listen er afkortet til de første 20 resultater." : "Ingen resultater.";
    });
    section.append(element("h3", label), startService, removeService);
    if (what) section.append(read);
    if (service === "drive") section.append(driveControls);
    if (service === "gmail") section.append(element("p", "Henter kun antal i indbakken. Ingen mails læses eller ændres."));

    if (service === "photos") section.append(photosControls);
    if (service === "youtube") section.append(youtubeControls);
    extensions.append(section);
    added.push([service, startService, read, removeService]);
  }

  function refreshView() {
    extensions.hidden = !state?.linked || !!state?.pending;
    for (const [service, activate, read, remove] of added) {
      activate.textContent = state?.services?.[service] ? activate.textContent.replace(/^Godkend /, "Godkend igen: ") : activate.textContent.replace(/^Godkend igen: /, "Godkend ");
      read.hidden = remove.hidden = state?.services?.[service] !== true;
    }
    driveControls.hidden = state?.services?.drive !== true;
    photosControls.hidden = state?.services?.photos !== true;
    youtubeControls.hidden = state?.services?.youtube !== true;
    if (photosControls.hidden) {photoLink.hidden = true;photoLink.removeAttribute("href");}
    start.hidden = !state?.configured || !!state?.linked || !!state?.pending;
    enableCalendar.textContent = calendarReconnect ? "Godkend Google Kalender igen" : "Godkend læseadgang til Google Kalender";
    enableCalendar.hidden = !state?.configured || !!state?.pending || (!!state?.calendar_linked && !calendarReconnect);
    showCalendar.hidden = !state?.calendar_linked || !!state?.pending || calendarReconnect;
    cancel.hidden = !state?.pending;
    confirm.hidden = !state?.confirm_email;
    disconnect.hidden = !state?.linked;
    config.hidden = !!state?.linked;
    if (!state?.pending || state?.confirm_email) {
      link.hidden = true;
      link.removeAttribute("href");
    }
    if (state?.redirect && !redirect.input.value) redirect.input.value = state.redirect;
    output.textContent = state?.confirm_email ? "Kontrollér og bekræft: " + state.confirm_email :
      state?.pending ? "Afventer Google. Åbn godkendelsen, og vælg derefter Tjek kontostatus." :
      state?.linked ? "Tilknyttet: " + state.email + (calendarReconnect ? " · Kalender: godkend igen" :
        state.calendar_linked ? " · Kalender: læseadgang" : "") :
      state?.configured ? "OAuth-klienten er klar. Ingen Google-konto er tilknyttet." :
      "Ingen Google-konto tilknyttet.";
  }
  config.append(summary, id.wrapper, secret.wrapper, redirect.wrapper, save);
  panel.append(info, check, config, start, enableCalendar, link, confirm, cancel, disconnect, showCalendar, extensions, output, preview,
    element("p", "Aftaletitler vises kun i denne private forhåndsvisning. Skærmvisning af optaget-tider slås til særskilt nedenfor."));
  panel.clearPrivatePreview = () => {
    accessGeneration++;
    preview.replaceChildren();
    photoLink.hidden = true; photoLink.removeAttribute("href");
    link.hidden = true; link.removeAttribute("href");
    output.textContent = "";
  };
  refreshView();
  return panel;
}
