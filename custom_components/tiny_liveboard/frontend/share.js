const contactCommand = {type: "tiny_liveboard/share_contacts"};
const maxAttachmentBytes = 25 * 1024 * 1024;

function button(label, action) {
  const node = document.createElement("button");
  node.type = "button";
  node.textContent = label;
  node.onclick = action;
  return node;
}

export function shareDialog(root, hass, {title, url, resolve, name, size}) {
  const dialog = document.createElement("dialog");
  dialog.className = "news-reader";
  const heading = document.createElement("h2");
  heading.textContent = "Del " + (resolve ? "fil" : "nyhed");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const close = button("Luk", () => dialog.close());
  const choices = document.createElement("div");
  const recipient = document.createElement("select");
  recipient.setAttribute("aria-label", "Modtager");
  recipient.append(new Option("Vælg modtager eller skriv den i mailappen", ""));
  const mail = document.createElement("a");
  mail.textContent = "Åbn mailkladde";
  const safeUrl = /^https?:\/\//i.test(url || "") ? url : "";
  const mailBody = safeUrl || "Vedhæft billedet eller videoen fra galleriet.";
  const setMail = () => {
    mail.href = "mailto:" + encodeURIComponent(recipient.value) +
      "?subject=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(mailBody);
  };
  setMail();
  recipient.onchange = setMail;
  choices.append(recipient, mail);
  void hass.callWS(contactCommand).then(contacts => {
    if (Array.isArray(contacts)) for (const contact of contacts) recipient.add(new Option(contact.name, contact.email));
  }).catch(() => {});
  let file;
  const share = button("Del med en app", async () => {
    const data = file ? {files: [file], title} : {url: safeUrl, title};
    try { await navigator.share(data); }
    catch (error) {
      if (error.name !== "AbortError") status.textContent = "Deling kunne ikke åbnes på denne enhed.";
    }
  });
  share.hidden = typeof navigator.share !== "function" || !safeUrl;
  if (resolve) {
    const download = button("Hent fil", async () => {
      try {
        const link = document.createElement("a");
        link.href = await resolve();
        link.download = name;
        link.click();
      } catch { status.textContent = "Kunne ikke hente filen."; }
    });
    const prepare = button("Klargør fil til deling", async () => {
      prepare.disabled = true;
      try {
        const response = await fetch(await resolve());
        if (!response.ok) throw Error();
        const blob = await response.blob();
        if (blob.size > maxAttachmentBytes) throw Error();
        file = new File([blob], name, {type: blob.type});
        if (!navigator.canShare({files:[file]})) {
          status.textContent = "Denne browser kan ikke dele filen direkte. Hent den og vedhæft den i mailappen.";
        } else {
          share.hidden = false;
          status.textContent = "Filen er klar. Tryk Del med en app.";
        }
      } catch { status.textContent = "Filen kunne ikke klargøres. Prøv Hent fil."; }
      finally { prepare.disabled = false; }
    });
    prepare.hidden = !(typeof navigator.share === "function" && typeof navigator.canShare === "function" && size <= maxAttachmentBytes);
    dialog.append(heading, prepare, share, download, choices, status, close);
  } else {
    dialog.append(heading, share, choices, status, close);
  }
  dialog.addEventListener("close", () => dialog.remove(), {once: true});
  root.append(dialog);
  dialog.showModal();
}
