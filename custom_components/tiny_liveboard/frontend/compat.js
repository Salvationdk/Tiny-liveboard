// Home Assistant configurations are JSON data. Keep a fallback for WebView 96.
export function cloneConfig(value) {
  if (typeof globalThis.structuredClone === "function") return globalThis.structuredClone(value);
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function timeoutSignal(ms) {
  if (typeof AbortSignal.timeout === "function") return AbortSignal.timeout(ms);
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
