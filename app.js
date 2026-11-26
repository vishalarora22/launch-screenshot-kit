"use strict";

const formats = {
  x: { label: "X post", width: 1600, height: 900 },
  "product-hunt": { label: "Product Hunt", width: 1270, height: 760 },
  "link-preview": { label: "Link preview", width: 1200, height: 630 },
};
const backdrops = {
  lavender: ["#eee4ff", "#ad92de", "#5b3d91"],
  tangerine: ["#ffe8d7", "#ef9a73", "#9a3f23"],
  midnight: ["#292443", "#393465", "#a99be4"],
};

const preview = document.querySelector("#preview");
const picker = document.querySelector("#file");
const chooseButton = document.querySelector("#choose");
const dropZone = document.querySelector("#drop-zone");
const downloadPack = document.querySelector("#download-pack");
const downloadCurrent = document.querySelector("#download-current");
const status = document.querySelector("#status");

let source = makeSample();
let filename = "sample";
let busy = false;

function makeSample() {
  const canvas = document.createElement("canvas");
  canvas.width = 1040;
  canvas.height = 580;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f5f9f5";
  ctx.fillRect(0, 0, 1040, 580);
  ctx.fillStyle = "#18372b";
  ctx.fillRect(0, 0, 232, 580);

  ctx.fillStyle = "#d5f1b2";
  ctx.font = "700 31px system-ui";
  ctx.fillText("Sprout", 31, 61);
  ctx.font = "500 20px system-ui";
  for (const [index, name] of ["Overview", "Signups", "Sources"].entries()) {
    ctx.fillStyle = index === 0 ? "#edffda" : "#b2cdbb";
    ctx.fillText(name, 32, 125 + index * 46);
  }

  ctx.fillStyle = "#18372b";
  ctx.font = "700 38px system-ui";
  ctx.fillText("Weekly signups", 283, 89);
  ctx.font = "600 65px system-ui";
  ctx.fillText("1,248", 280, 180);
  ctx.fillStyle = "#36694e";
  ctx.font = "500 23px system-ui";
  ctx.fillText("Up 18% from last week", 286, 224);
  ctx.fillStyle = "#dce4db";
  for (const y of [275, 345, 415, 485]) ctx.fillRect(284, y, 703, 2);
  for (const [index, height] of [63, 112, 97, 169, 139, 191, 219].entries()) {
    ctx.fillStyle = index === 6 ? "#32664d" : "#a3c99a";
    ctx.beginPath();
    ctx.roundRect(299 + index * 98, 485 - height, 57, height, [9, 9, 0, 0]);
    ctx.fill();
  }
  ctx.fillStyle = "#36694e";
  ctx.font = "500 17px system-ui";
  for (const [index, day] of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].entries()) {
    ctx.fillText(day, 311 + index * 98, 530);
  }
  return canvas;
}

function renderFrame(canvas, format, colors) {
  const { width, height } = format;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  const light = ctx.createLinearGradient(0, 0, width, height);
  light.addColorStop(0, colors[0]);
  light.addColorStop(1, colors[1]);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  const grid = Math.round(height / 18);
  ctx.strokeStyle = colors[2];
  ctx.globalAlpha = 0.20;
  ctx.beginPath();
  for (let x = grid; x < width; x += grid) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
  }
  for (let y = grid; y < height; y += grid) {
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;

  const margin = height * 0.105;
  const bar = height * 0.052;
  const scale = Math.min((width - 2 * margin) / source.width, (height - 2 * margin - bar) / source.height);
  const imageWidth = source.width * scale;
  const imageHeight = source.height * scale;
  const x = (width - imageWidth) / 2;
  const y = (height - imageHeight - bar) / 2;
  const radius = Math.min(height * 0.019, imageWidth * 0.15);
  ctx.beginPath();
  ctx.roundRect(x, y, imageWidth, imageHeight + bar, radius);
  ctx.fillStyle = "#ffffff";
  ctx.shadowColor = "#18102c55";
  ctx.shadowBlur = height * 0.055;
  ctx.shadowOffsetY = height * 0.026;
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.clip();
  ctx.fillStyle = "#faf8fc";
  ctx.fillRect(x, y, imageWidth, bar);
  const dot = Math.min(bar * 0.10, imageWidth * 0.036);
  for (const [index, color] of ["#e7828b", "#e3b371", "#8ab6a0"].entries()) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + dot * (3.2 + 2.7 * index), y + bar / 2, dot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#ebe6ef";
  ctx.fillRect(x, y + bar - 1, imageWidth, 1);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, x, y + bar, imageWidth, imageHeight);
}

function selected(name) {
  return document.querySelector(`input[name="${name}"]:checked`).value;
}

function updatePreview() {
  const format = formats[selected("format")];
  renderFrame(preview, format, backdrops[selected("backdrop")]);
  document.querySelector("#dimensions").textContent = `${format.width} × ${format.height} px`;
  preview.setAttribute("aria-label", `${format.label} preview of the framed screenshot`);
}

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function setBusy(next) {
  busy = next;
  chooseButton.disabled = next;
  downloadPack.disabled = next;
  downloadCurrent.disabled = next;
}

async function loadImage(file) {
  if (!file || busy) return;
  if (file.type && !["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    setStatus("Choose a PNG, JPEG or WebP image.", true);
    return;
  }
  setBusy(true);
  try {
    const image = await createImageBitmap(file);
    if (source instanceof ImageBitmap) source.close();
    source = image;
    filename = file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) || "screenshot";
    document.querySelector("#source-name").textContent = file.name || "Pasted image";
    document.querySelector("#preview-title").textContent = "Preview";
    updatePreview();
    setStatus("Screenshot loaded.");
  } catch {
    setStatus("This image could not be opened. Try another PNG, JPEG or WebP.", true);
  } finally {
    setBusy(false);
  }
}

function pngFor(format, colors) {
  const canvas = document.createElement("canvas");
  renderFrame(canvas, format, colors);
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      canvas.width = 0;
      canvas.height = 0;
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed"));
    }, "image/png");
  });
}

function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// PNGs are already compressed, so ZIP entries use the stored method.
function makeZip(files) {
  const encoder = new TextEncoder();
  const contents = [];
  const directory = [];
  let offset = 0;
  let directorySize = 0;
  const header = length => new DataView(new ArrayBuffer(length));

  for (const { name, data } of files) {
    const filename = encoder.encode(name);
    const checksum = crc32(data);
    const local = header(30);
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 0x21, true);
    local.setUint32(14, checksum, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, filename.length, true);
    contents.push(local.buffer, filename, data);

    const entry = header(46);
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    entry.setUint16(6, 20, true);
    entry.setUint16(14, 0x21, true);
    entry.setUint32(16, checksum, true);
    entry.setUint32(20, data.length, true);
    entry.setUint32(24, data.length, true);
    entry.setUint16(28, filename.length, true);
    entry.setUint32(42, offset, true);
    directory.push(entry.buffer, filename);
    offset += local.byteLength + filename.length + data.length;
    directorySize += entry.byteLength + filename.length;
  }

  const end = header(22);
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return new Blob([...contents, ...directory, end.buffer], { type: "application/zip" });
}

async function download(allFormats) {
  if (busy) return;
  setBusy(true);
  const colors = backdrops[selected("backdrop")];
  const single = selected("format");
  setStatus(allFormats ? "Preparing your ZIP…" : "Preparing your PNG…");
  try {
    if (allFormats) {
      const files = [];
      for (const [key, format] of Object.entries(formats)) {
        const blob = await pngFor(format, colors);
        files.push({ name: `${filename}-${key}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
      }
      saveFile(makeZip(files), `${filename}-launch-kit.zip`);
      setStatus("Downloaded three PNGs in a ZIP.");
    } else {
      saveFile(await pngFor(formats[single], colors), `${filename}-${single}.png`);
      setStatus("Downloaded the selected PNG.");
    }
  } catch {
    setStatus("Export failed. Try again or choose a smaller screenshot.", true);
  } finally {
    setBusy(false);
  }
}

chooseButton.addEventListener("click", () => picker.click());
picker.addEventListener("change", () => {
  loadImage(picker.files[0]);
  picker.value = "";
});
dropZone.addEventListener("dragover", event => {
  event.preventDefault();
  dropZone.classList.add("is-dragging");
});
dropZone.addEventListener("dragleave", event => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragging");
});
dropZone.addEventListener("drop", event => {
  event.preventDefault();
  dropZone.classList.remove("is-dragging");
  loadImage(event.dataTransfer.files[0]);
});
document.addEventListener("paste", event => {
  const image = [...(event.clipboardData?.files ?? [])].find(file => file.type.startsWith("image/"));
  if (image) {
    event.preventDefault();
    loadImage(image);
  }
});
for (const radio of document.querySelectorAll('input[type="radio"]')) {
  radio.addEventListener("change", updatePreview);
}
downloadPack.addEventListener("click", () => download(true));
downloadCurrent.addEventListener("click", () => download(false));
updatePreview();
