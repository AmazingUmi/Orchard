// 把 tray/mac/icons 的 SVG 转成 Windows 托盘用的 ICO（黑、白各一份），改了 SVG 后运行一次：
//   npm run icons
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../tray/mac/icons/', import.meta.url));
const OUT = fileURLToPath(new URL('../tray/win/icons/', import.meta.url));
const SIZES = [16, 20, 24, 32]; // 100%、125%、150%、200% 缩放

// 32 位 BMP 格式的一帧。不用 PNG 帧，.NET Framework 的 System.Drawing 对它支持不全。
function frame(rgba, size) {
  const maskRow = Math.ceil(size / 32) * 4;
  const b = Buffer.alloc(40 + size * size * 4 + maskRow * size);
  b.writeUInt32LE(40, 0); b.writeInt32LE(size, 4); b.writeInt32LE(size * 2, 8); // 高度含透明掩码，所以是两倍
  b.writeUInt16LE(1, 12); b.writeUInt16LE(32, 14); b.writeUInt32LE(size * size * 4 + maskRow * size, 20);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const from = (y * size + x) * 4, row = size - 1 - y; // 自下而上存
    const [r, g, bl, a] = rgba.slice(from, from + 4);
    b.set([bl, g, r, a], 40 + (row * size + x) * 4);
    if (!a) b[40 + size * size * 4 + row * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return b;
}

function ico(frames) {
  const head = Buffer.alloc(6 + 16 * frames.length);
  head.writeUInt16LE(1, 2); head.writeUInt16LE(frames.length, 4);
  let offset = head.length;
  frames.forEach((f, i) => {
    const at = 6 + 16 * i;
    head[at] = head[at + 1] = SIZES[i];
    head.writeUInt16LE(1, at + 4); head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(f.length, at + 8); head.writeUInt32LE(offset, at + 12);
    offset += f.length;
  });
  return Buffer.concat([head, ...frames]);
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true
});
try {
  const page = await browser.newPage();
  fs.mkdirSync(OUT, { recursive: true });
  for (const name of fs.readdirSync(SRC).filter(f => f.endsWith('.svg'))) {
    const svg = fs.readFileSync(SRC + name, 'utf8');
    for (const [suffix, color] of [['', '#000'], ['-white', '#fff']]) {
      const frames = [];
      for (const size of SIZES) {
        const rgba = await page.evaluate(async ({ svg, size }) => {
          const img = new Image();
          img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
          await img.decode();
          const ctx = Object.assign(document.createElement('canvas'), { width: size, height: size }).getContext('2d');
          ctx.drawImage(img, 0, 0, size, size);
          return [...ctx.getImageData(0, 0, size, size).data];
        }, { svg: svg.replace('width="18" height="18"', `width="${size}" height="${size}"`).replaceAll('#000', color), size });
        frames.push(frame(rgba, size));
      }
      fs.writeFileSync(OUT + name.replace('.svg', suffix + '.ico'), ico(frames));
    }
  }
} finally { await browser.close(); }
