// Genera los íconos de la app (PNG + SVG) a partir de un QR real. Uso: node tools/make-icons.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const qrcode = require('../vendor/qrcode.js');
const q = qrcode(1, 'L'); q.addData('ASISTENCIA'); q.make();
const n = q.getModuleCount();
const GREEN = [22, 101, 52], WHITE = [255, 255, 255], DARK = [20, 60, 35];

function crc32(buf) { let c, crc = 0xffffffff; for (let i = 0; i < buf.length; i++) { c = (crc ^ buf[i]) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crc = (crc >>> 8) ^ c; } return (crc ^ 0xffffffff) >>> 0; }
function chunk(type, data) { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); }

function icon(size, file) {
  const px = Buffer.alloc(size * size * 3);
  const set = (x, y, c) => { const i = (y * size + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2]; };
  const box = size * 0.56, x0 = (size - box) / 2, y0 = (size - box) / 2, r = size * 0.06;
  const quiet = 1.6, mod = box / (n + quiet * 2);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let c = GREEN;
    const lx = x - x0, ly = y - y0;
    if (lx >= 0 && ly >= 0 && lx < box && ly < box) {
      const cx = Math.max(r - lx, 0, lx - (box - r)), cy = Math.max(r - ly, 0, ly - (box - r));
      if (cx * cx + cy * cy <= r * r) {
        c = WHITE;
        const mc = Math.floor(lx / mod - quiet), mr = Math.floor(ly / mod - quiet);
        if (mc >= 0 && mr >= 0 && mc < n && mr < n && q.isDark(mr, mc)) c = DARK;
      }
    }
    set(x, y, c);
  }
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) { raw[y * (size * 3 + 1)] = 0; px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3); }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  fs.writeFileSync(path.join(__dirname, '..', 'icons', file), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
icon(192, 'icon-192.png'); icon(512, 'icon-512.png'); icon(180, 'apple-touch-icon.png');

let d = '';
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + 2} ${r + 2}h1v1h-1z`;
const V = n + 4;
fs.writeFileSync(path.join(__dirname, '..', 'icons', 'icon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-V * 0.4} ${-V * 0.4} ${V * 1.8} ${V * 1.8}"><rect x="${-V * 0.4}" y="${-V * 0.4}" width="${V * 1.8}" height="${V * 1.8}" rx="${V * 0.4}" fill="#166534"/><rect width="${V}" height="${V}" rx="${V * 0.12}" fill="#fff"/><path d="${d}" fill="#143c23"/></svg>`);
console.log('ok', n);
