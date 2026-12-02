import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SIZE = 512;
const SCALE = 4;
const W = SIZE * SCALE;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'build', 'icon.png');

function insideRoundedRect(x, y, left, top, right, bottom, radius) {
  if (x < left || x > right || y < top || y > bottom) {
    return false;
  }
  const cx = Math.min(Math.max(x, left + radius), right - radius);
  const cy = Math.min(Math.max(y, top + radius), bottom - radius);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= radius * radius;
}

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

const high = new Uint8Array(W * W * 4);

const margin = 0.015 * W;
const left = margin;
const top = margin;
const right = W - margin;
const bottom = W - margin;
const outerRadius = 0.225 * W;

const glyphOuter = {
  left: 0.235 * W,
  top: 0.235 * W,
  right: 0.765 * W,
  bottom: 0.765 * W,
  radius: 0.075 * W,
};
const glyphInner = {
  left: 0.288 * W,
  top: 0.288 * W,
  right: 0.712 * W,
  bottom: 0.712 * W,
  radius: 0.045 * W,
};
const strokeY = 0.5 * W;
const strokeHalf = 0.028 * W;

for (let y = 0; y < W; y += 1) {
  for (let x = 0; x < W; x += 1) {
    const index = (y * W + x) * 4;

    const inIcon = insideRoundedRect(x, y, left, top, right, bottom, outerRadius);
    if (inIcon) {
      const t = y / W;
      high[index] = mix(22, 7, t);
      high[index + 1] = mix(166, 103, t);
      high[index + 2] = mix(143, 90, t);
      high[index + 3] = 255;
    }

    const inOuter = insideRoundedRect(
      x,
      y,
      glyphOuter.left,
      glyphOuter.top,
      glyphOuter.right,
      glyphOuter.bottom,
      glyphOuter.radius,
    );
    const inInner = insideRoundedRect(
      x,
      y,
      glyphInner.left,
      glyphInner.top,
      glyphInner.right,
      glyphInner.bottom,
      glyphInner.radius,
    );

    const inHorizontalBar =
      x >= glyphOuter.left &&
      x <= glyphOuter.right &&
      y >= strokeY - strokeHalf &&
      y <= strokeY + strokeHalf;
    const inVerticalBar =
      y >= glyphOuter.top &&
      y <= glyphOuter.bottom &&
      x >= strokeY - strokeHalf &&
      x <= strokeY + strokeHalf;

    if (inOuter && !inInner) {
      high[index] = 255;
      high[index + 1] = 255;
      high[index + 2] = 255;
      high[index + 3] = 255;
    } else if (inIcon && (inHorizontalBar || inVerticalBar)) {
      // As barras cruzam o miolo, mas são recortadas pelo retângulo interno.
      high[index] = 255;
      high[index + 1] = 255;
      high[index + 2] = 255;
      high[index + 3] = 255;
    }
  }
}

const pixels = Buffer.alloc(SIZE * SIZE * 4);

for (let y = 0; y < SIZE; y += 1) {
  for (let x = 0; x < SIZE; x += 1) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;

    for (let sy = 0; sy < SCALE; sy += 1) {
      for (let sx = 0; sx < SCALE; sx += 1) {
        const index = ((y * SCALE + sy) * W + (x * SCALE + sx)) * 4;
        r += high[index];
        g += high[index + 1];
        b += high[index + 2];
        a += high[index + 3];
      }
    }

    const count = SCALE * SCALE;
    const out = (y * SIZE + x) * 4;
    pixels[out] = Math.round(r / count);
    pixels[out + 1] = Math.round(g / count);
    pixels[out + 2] = Math.round(b / count);
    pixels[out + 3] = Math.round(a / count);
  }
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(SIZE, 0);
header.writeUInt32BE(SIZE, 4);
header[8] = 8;
header[9] = 6;
header[10] = 0;
header[11] = 0;
header[12] = 0;

const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
for (let y = 0; y < SIZE; y += 1) {
  raw[y * (SIZE * 4 + 1)] = 0;
  pixels.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
}

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', header),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, png);
console.log(`Ícone gerado em ${OUT} (${SIZE}x${SIZE}, ${(png.length / 1024).toFixed(1)} KB)`);
