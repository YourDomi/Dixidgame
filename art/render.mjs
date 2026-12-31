// Turns the drawings into images: node art/render.mjs [first] [last]
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";
import { scenes } from "./scenes.mjs";
import { W, H } from "./kit.mjs";

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { throw new Error("Playwright is needed to redraw the cards: npm i -D playwright"); }

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/cards");

const svg = (art) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<filter id="paper" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="7" stdDeviation="6" flood-color="#0d0a24" flood-opacity=".42"/></filter>
<filter id="blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="cut" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0.9 0.9 0 0 -.55"/></filter>
<filter id="fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .3" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.2 0 0 -.52"/></filter>
<radialGradient id="vig" cx=".5" cy=".45" r=".8"><stop offset=".6" stop-color="#160f2e" stop-opacity="0"/><stop offset="1" stop-color="#160f2e" stop-opacity=".42"/></radialGradient>
</defs>
<g filter="url(#cut)">${art}</g>
<rect width="100%" height="100%" filter="url(#fibre)" opacity=".35" style="mix-blend-mode:soft-light"/>
<rect width="100%" height="100%" filter="url(#grain)" opacity=".55" style="mix-blend-mode:overlay"/>
<rect width="100%" height="100%" fill="url(#vig)"/></svg>`;

const [a, b] = process.argv.slice(2);
const first = a ? Number(a) : 1, last = b ? Number(b) : a ? first : scenes.length;
await mkdir(out, { recursive: true });
await writeFile(path.join(root, "src/game/cards.json"), JSON.stringify(scenes.map((s) => s[0]), null, 1) + "\n");
const browser = await chromium.launch();
const jobs = Array.from({ length: last - first + 1 }, (_, i) => first + i);
await Promise.all(Array.from({ length: 3 }, async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (let i = jobs.shift(); i; i = jobs.shift()) {
    await page.setContent(`<style>*{margin:0}</style>${svg(scenes[i - 1][1]())}`);
    const shot = await page.screenshot();
    await sharp(shot).webp({ quality: 80 }).toFile(path.join(out, `${i}.webp`));
    await sharp(shot).resize(360).webp({ quality: 76 }).toFile(path.join(out, `${i}-s.webp`));
  }
}));
await browser.close();
