// Device-local route lock, shared by global frontend and panel bootstrap.
(() => {
  if (window.__tinyLiveboardRouteGuard) {
    window.__tinyLiveboardRouteGuard();
    return;
  }
  const key = "tiny-liveboard.appc-route-lock";
  const target = "/tiny-liveboard";
  let notice;
  function show(message) {
    if (!document.body) return;
    notice?.remove();
    notice = document.createElement("div");
    notice.textContent = message;
    notice.style.cssText = "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#173b35;color:white;padding:12px 20px;border-radius:8px;font:16px sans-serif;pointer-events:none";
    document.body.append(notice);
    const current = notice;
    setTimeout(() => current.remove(), 6000);
  }
  function check() {
    try {
      const url = new URL(location.href);
      const mode = url.searchParams.get("tlb_appc");
      if (mode === "1" || mode === "0") {
        if (mode === "1") localStorage.setItem(key, "1");
        else localStorage.removeItem(key);
        url.searchParams.delete("tlb_appc");
        history.replaceState(history.state, "", url);
        show(mode === "1" ? "Tiny LiveBoard: adresselås aktiveret" : "Tiny LiveBoard: adresselås deaktiveret");
      }
      if (localStorage.getItem(key) !== "1" || document.visibilityState === "hidden") return;
      const path = location.pathname.replace(/\/+$/, "");
      if (path === target || path.startsWith(target + "/")) return;
      // Studio uses a separate HA-admin-only panel. Let HA enforce access.
      if (path === "/tiny-liveboard-studio" || path.startsWith("/tiny-liveboard-studio/")) return;
      if (/^\/(auth|onboarding)(\/|$)/.test(path)) return;
      if (!document.querySelector("home-assistant")) return;
      location.replace(target);
    } catch (error) {
      console.warn("Tiny LiveBoard route guard:", error.name);
    }
  }
  window.__tinyLiveboardRouteGuard = check;
  for (const event of ["pageshow", "focus", "popstate", "location-changed", "storage"])
    window.addEventListener(event, check);
  document.addEventListener("visibilitychange", check);
  setInterval(check, 2000);
  check();
})();
