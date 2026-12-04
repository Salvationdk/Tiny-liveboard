import qrcode from "./vendor/qrcode-generator-2.0.4.mjs";

export function renderQR(text, label) {
  const encoder = new TextEncoder();
  if (encoder.encode(text).length > 700) {
    throw new RangeError("Teksten er for lang til en læsbar QR-kode.");
  }
  qrcode.stringToBytes = value => encoder.encode(value);
  const code = qrcode(0, "M");
  code.addData(text, "Byte");
  code.make();
  const width = code.getModuleCount();
  const quiet = 4;
  const scale = 5;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = (width + 2 * quiet) * scale;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "black";
  for (let row = 0; row < width; row++) {
    for (let col = 0; col < width; col++) {
      if (code.isDark(row, col)) {
        context.fillRect((col + quiet) * scale, (row + quiet) * scale, scale, scale);
      }
    }
  }
  return canvas;
}
