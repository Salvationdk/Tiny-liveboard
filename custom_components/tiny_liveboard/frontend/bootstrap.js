// This small entry can report an unavailable editor even if its imports fail.
try {
  await import("./display.js?v=0.1.34");
} catch (error) {
  if (!customElements.get("tiny-liveboard-panel-034")) {
    customElements.define("tiny-liveboard-panel-034", class extends HTMLElement {
      connectedCallback() {
        this.textContent = "Tiny LiveBoard 0.1.34 kunne ikke indlæse frontend (" +
          (error.name || "Error") + "). Genindlæs Home Assistant.";
      }
    });
  }
}
