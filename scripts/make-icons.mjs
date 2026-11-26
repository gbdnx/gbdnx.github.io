// Writes the app icons (PNG and SVG) into public/. No dependencies: PNGs are encoded with zlib.
// Design: a square in G-BDNX's fin blue with a white balance beam on a triangular fulcrum (weight and
// balance), like the white registration on the aircraft's blue band.
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const FIN = [0x4a, 0x84, 0xa8];
const INK = [0xff, 0xff, 0xff];

// Shapes in a 0..1 unit square.
function inside(x, y) {
  // beam
  if (y >= 0.36 && y <= 0.42 && x >= 0.18 && x <= 0.82) return true;
  // pans: small blocks hanging at each end
  if (y >= 0.27 && y <= 0.36 && ((x >= 0.2 && x <= 0.3) || (x >= 0.7 && x <= 0.8))) return true;
  // fulcrum triangle, apex under the beam centre
  if (y >= 0.42 && y <= 0.76) {
    const half = ((y - 0.42) / 0.34) * 0.16;
    if (Math.abs(x - 0.5) <= half) return true;
  }
  // base
  if (y >= 0.76 && y <= 0.81 && x >= 0.28 && x <= 0.72) return true;
  return false;
}

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size) {
  const ss = 4; // supersampling for smooth edges
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let hits = 0;
      for (let sy = 0; sy < ss; sy++)
        for (let sx = 0; sx < ss; sx++) if (inside((x + (sx + 0.5) / ss) / size, (y + (sy + 0.5) / ss) / size)) hits++;
      const a = hits / (ss * ss);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      for (let c = 0; c < 3; c++) raw[o + c] = Math.round(FIN[c] * (1 - a) + INK[c] * a);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolour
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="3" fill="#4A84A8"/>
<g fill="#FFFFFF">
<rect x="18" y="36" width="64" height="6"/>
<rect x="20" y="27" width="10" height="9"/><rect x="70" y="27" width="10" height="9"/>
<polygon points="50,42 66,76 34,76"/>
<rect x="28" y="76" width="44" height="5"/>
</g></svg>
`;

mkdirSync('public', { recursive: true });
writeFileSync('public/icon-192.png', png(192));
writeFileSync('public/icon-512.png', png(512));
writeFileSync('public/apple-touch-icon.png', png(180));
writeFileSync('public/favicon.svg', svg);
console.log('icons written');
