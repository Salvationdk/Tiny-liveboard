// Device-local opt-in; never infer device identity from the HA user.
(() => {
  if (window.__tinyLiveboardRouteGuard) return;
  window.__tinyLiveboardRouteGuard = true;
  const key = "tiny-liveboard.appc-route-lock";
  const target = "/tiny-liveboard";
  try {
    const url = new URL(window.location.href);
    const mode = url.searchParams.get("tlb_appc");
    if (mode === "1" || mode === "0") {
      if (mode === "1") localStorage.setItem(key, "1");
      else localStorage.removeItem(key);
      url.searchParams.delete("tlb_appc");
      history.replaceState(history.state, "", url);
    }
  } catch { return; }
  function check() {
    try {
      if (localStorage.getItem(key) !== "1" || document.visibilityState === "hidden") return;
      if (!document.querySelector("home-assistant")) return;
      const path = location.pathname.replace(/\/+$/, "");
      if (path === target || path.startsWith(target + "/")) return;
      if (/^\/(auth|onboarding)(\/|$)/.test(path)) return;
      location.replace(target);
    } catch { /* Storage or navigation unavailable; retry on next check. */ }
  }
  for (const event of ["pageshow", "focus", "popstate", "location-changed", "storage"])
    window.addEventListener(event, check);
  document.addEventListener("visibilitychange", check);
  setInterval(check, 5000);
  check();
})();
