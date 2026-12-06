'use strict';

/*
  مولّد أيقونة التطبيق (محفظة بيضاء على مربع فيروزي ممتلئ).
  رسم متجهي كامل بدون أي مكتبات خارجية، بدقة 1024x1024
  مع تنعيم حواف (supersampling 4x → حساب داخلي 4096x4096).
  ثم يحوّلها electron-builder إلى .ico بكل المقاسات عند البناء.
*/

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 1024;
const SS = 4; // supersampling
const W = SIZE * SS;

const buf = new Uint8ClampedArray(W * W * 4);

function blend(idx, r, g, b, a) {
  if (a <= 0) return;
  const da = buf[idx + 3] / 255;
  const outA = a + da * (1 - a);
  if (outA <= 0) return;
  buf[idx] = (r * a + buf[idx] * da * (1 - a)) / outA;
  buf[idx + 1] = (g * a + buf[idx + 1] * da * (1 - a)) / outA;
  buf[idx + 2] = (b * a + buf[idx + 2] * da * (1 - a)) / outA;
  buf[idx + 3] = outA * 255;
}

function fill(x0, y0, x1, y1, test, colorFn) {
  const xi0 = Math.max(0, Math.floor(x0 * SS));
  const yi0 = Math.max(0, Math.floor(y0 * SS));
  const xi1 = Math.min(W, Math.ceil(x1 * SS));
  const yi1 = Math.min(W, Math.ceil(y1 * SS));
  for (let y = yi0; y < yi1; y++) {
    for (let x = xi0; x < xi1; x++) {
      const px = (x + 0.5) / SS;
      const py = (y + 0.5) / SS;
      if (!test(px, py)) continue;
      const c = colorFn(px, py);
      blend((y * W + x) * 4, c[0], c[1], c[2], c[3] == null ? 1 : c[3]);
    }
  }
}

function colorOf(color) {
  return typeof color === 'function' ? color : function () { return color; };
}

function roundedRect(x, y, w, h, r, color) {
  const cx1 = x + r, cy1 = y + r, cx2 = x + w - r, cy2 = y + h - r;
  fill(x, y, x + w, y + h, function (px, py) {
    if (px < x || px > x + w || py < y || py > y + h) return false;
    const qx = px < cx1 ? cx1 : px > cx2 ? cx2 : px;
    const qy = py < cy1 ? cy1 : py > cy2 ? cy2 : py;
    const dx = px - qx, dy = py - qy;
    return dx * dx + dy * dy <= r * r;
  }, colorOf(color));
}

function capsule(x1, y1, x2, y2, r, color) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  fill(Math.min(x1, x2) - r, Math.min(y1, y2) - r, Math.max(x1, x2) + r, Math.max(y1, y2) + r,
    function (px, py) {
      let t = ((px - x1) * dx + (py - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const qx = x1 + t * dx, qy = y1 + t * dy;
      const ddx = px - qx, ddy = py - qy;
      return ddx * ddx + ddy * ddy <= r * r;
    }, colorOf(color));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* ================= الألوان ================= */
const TEAL_TOP = [24, 177, 164];    // #18B1A4
const TEAL_BOTTOM = [10, 125, 114]; // #0A7D72
const WHITE = [255, 255, 255];

/* ================= المربع الفيروزي الممتلئ (squircle) ================= */
roundedRect(0, 0, SIZE, SIZE, 230, function (px, py) {
  const t = Math.max(0, Math.min(1, py / SIZE));
  return [
    lerp(TEAL_TOP[0], TEAL_BOTTOM[0], t),
    lerp(TEAL_TOP[1], TEAL_BOTTOM[1], t),
    lerp(TEAL_TOP[2], TEAL_BOTTOM[2], t),
    1
  ];
});

/* ================= المحفظة البيضاء ================= */
const STROKE = 38;

// جسم المحفظة
const BODY = { x1: 302, y1: 352, x2: 722, y2: 672, r: 68 };
roundedRect(BODY.x1, BODY.y1, BODY.x2 - BODY.x1, BODY.y2 - BODY.y1, BODY.r, WHITE);
// تفريغ الداخل → إطار فقط
roundedRect(
  BODY.x1 + STROKE, BODY.y1 + STROKE,
  (BODY.x2 - BODY.x1) - STROKE * 2, (BODY.y2 - BODY.y1) - STROKE * 2,
  BODY.r - STROKE, function (px, py) {
    const t = Math.max(0, Math.min(1, py / SIZE));
    return [
      lerp(TEAL_TOP[0], TEAL_BOTTOM[0], t),
      lerp(TEAL_TOP[1], TEAL_BOTTOM[1], t),
      lerp(TEAL_TOP[2], TEAL_BOTTOM[2], t),
      1
    ];
  }
);

// خط الجيب العلوي
capsule(352, 462, BODY.x2, 462, STROKE / 2, WHITE);

// مشبك المحفظة على الحافة اليمنى
const CLASP = { x1: 656, y1: 468, x2: 764, y2: 576, r: 54 };
const CLASP_T = 33;
roundedRect(CLASP.x1, CLASP.y1, CLASP.x2 - CLASP.x1, CLASP.y2 - CLASP.y1, CLASP.r, WHITE);
roundedRect(
  CLASP.x1 + CLASP_T, CLASP.y1 + CLASP_T,
  (CLASP.x2 - CLASP.x1) - CLASP_T * 2, (CLASP.y2 - CLASP.y1) - CLASP_T * 2,
  CLASP.r - CLASP_T, function (px, py) {
    const t = Math.max(0, Math.min(1, py / SIZE));
    return [
      lerp(TEAL_TOP[0], TEAL_BOTTOM[0], t),
      lerp(TEAL_TOP[1], TEAL_BOTTOM[1], t),
      lerp(TEAL_TOP[2], TEAL_BOTTOM[2], t),
      1
    ];
  }
);

/* ================= تصغير (box downsample) ================= */
const out = new Uint8ClampedArray(SIZE * SIZE * 4);
const n = SS * SS;
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const i = (((y * SS + sy) * W) + (x * SS + sx)) * 4;
        const sa = buf[i + 3] / 255;
        r += buf[i] * sa;
        g += buf[i + 1] * sa;
        b += buf[i + 2] * sa;
        a += sa;
      }
    }
    const o = (y * SIZE + x) * 4;
    if (a > 0) {
      out[o] = r / a;
      out[o + 1] = g / a;
      out[o + 2] = b / a;
    }
    out[o + 3] = (a / n) * 255;
  }
}

/* ================= ترميز PNG ================= */
let crcTable = null;
function crc32(data) {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let n2 = 0; n2 < 256; n2++) {
      let c = n2;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n2] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < data.length; i++) crc = (crc >>> 8) ^ crcTable[(crc ^ data[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const body = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0;
  Buffer.from(out.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * (SIZE * 4 + 1) + 1);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(SIZE, 0);
ihdr.writeUInt32BE(SIZE, 4);
ihdr[8] = 8;  // bit depth
ihdr[9] = 6;  // RGBA

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
]);

const outDir = path.join(__dirname, '..', 'build');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'icon.png');
fs.writeFileSync(outPath, png);
console.log('icon written: ' + outPath + ' (' + png.length + ' bytes, ' + SIZE + 'x' + SIZE + ')');
