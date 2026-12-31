// Turns the drawings into images: node art/render.mjs [first] [last]
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";
import { scenes } from "./scenes.mjs";
import { W, H } from "./kit.mjs";
import { browser as open, sheet } from "./sheet.mjs";


const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/cards");

const [a, b] = process.argv.slice(2);
const first = a ? Number(a) : 1, last = b ? Number(b) : a ? first : scenes.length;
await mkdir(out, { recursive: true });
await writeFile(path.join(root, "src/game/cards.json"), JSON.stringify(scenes.map((s) => s[0]), null, 1) + "\n");
const browser = await open();
const jobs = Array.from({ length: last - first + 1 }, (_, i) => first + i);
await Promise.all(Array.from({ length: 3 }, async () => {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  for (let i = jobs.shift(); i; i = jobs.shift()) {
    await page.setContent(`<style>*{margin:0}</style>${sheet(scenes[i - 1][1](), W, H)}`);
    const shot = await page.screenshot();
    await sharp(shot).webp({ quality: 80 }).toFile(path.join(out, `${i}.webp`));
    await sharp(shot).resize(360).webp({ quality: 76 }).toFile(path.join(out, `${i}-s.webp`));
  }
}));
await browser.close();
