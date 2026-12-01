// This small entry can report an unavailable editor even if its imports fail.
try {
  await import("./display.js?v=0.1.39");
} catch (error) {
  let diagnostics;
  try {
    diagnostics = await import("./diagnostics.js?v=0.1.39");
    diagnostics.debugEvent("client", "frontend_import", diagnostics.errorKind(error));
  } catch {}
  if (!customElements.get("tiny-liveboard-panel-039")) {
    customElements.define("tiny-liveboard-panel-039", class extends HTMLElement {
      connectedCallback() {
        this.style.position = "relative";
        this.textContent = "Tiny LiveBoard 0.1.39 kunne ikke indlæse frontend (" +
          (error.name || "Error") + "). Genindlæs Home Assistant.";
        diagnostics?.installDebugPanel(this, "0.1.39");
      }
    });
  }
}
