// This small entry can report an unavailable editor even if its imports fail.
try {
  await import("./display.js?v=0.1.32");
} catch (error) {
  if (!customElements.get("tiny-liveboard-panel-032")) {
    customElements.define("tiny-liveboard-panel-032", class extends HTMLElement {
      connectedCallback() {
        this.textContent = "Tiny LiveBoard 0.1.32 kunne ikke indlæse frontend (" +
          (error.name || "Error") + "). Genindlæs Home Assistant.";
      }
    });
  }
}
