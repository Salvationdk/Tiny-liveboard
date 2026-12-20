import "./appc-route.js?v=3";
// This small entry can report an unavailable editor even if its imports fail.
try {
  await import("./display.js?v=0.1.78&ui=20261220-01");
} catch (error) {
  let diagnostics;
  try {
    diagnostics = await import("./diagnostics.js?v=0.1.78");
    diagnostics.debugEvent("client", "frontend_import", diagnostics.errorKind(error));
  } catch {}
  if (!customElements.get("tiny-liveboard-panel-078")) {
    customElements.define("tiny-liveboard-panel-078", class extends HTMLElement {
      connectedCallback() {
        this.style.position = "relative";
        this.textContent = "Tiny LiveBoard 0.1.78 kunne ikke indlæse frontend (" +
          (error.name || "Error") + "). Genindlæs Home Assistant.";
        diagnostics?.installDebugPanel(this, "0.1.78");
      }
    });
  }
}
