// The picture that chat apps show with a shared link: node art/og.mjs
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const cards = await Promise.all([40, 5, 1, 38, 24].map(async (c) => (await readFile(path.join(root, `public/cards/${c}.webp`))).toString("base64")));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.goto(process.argv[2] ?? "http://localhost:3000"); // for the fonts
await page.evaluate((cards) => {
  document.body.innerHTML = `<div style="height:630px;background:#0d2c2f url(/table/harbour.webp) center/cover;position:relative;overflow:hidden;text-align:center">
    ${cards.map((b, i) => `<img src="data:image/webp;base64,${b}" style="position:absolute;width:232px;border-radius:10px;padding:8px;background:#f8f2e5;box-shadow:0 0 0 1px #8f6726,0 18px 40px #000a;left:${100 + i * 192}px;top:${40 + Math.abs(i - 2) ** 1.6 * 17}px;rotate:${(i - 2) * 8}deg;z-index:${5 - Math.abs(i - 2)}">`).join("")}
    <div style="position:absolute;inset:auto 0 0;height:330px;background:linear-gradient(transparent,#07181af2 45%);z-index:8"></div>
    <h1 style="position:absolute;z-index:9;inset:auto 0 72px;font-size:124px;line-height:1.1;background:var(--foil);background-clip:text;color:transparent">Halftale</h1>
    <p style="position:absolute;z-index:9;inset:auto 0 28px;font-size:30px">Tell half the story. Let your friends guess the picture.</p></div>`;
}, cards);
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(root, "src/app/opengraph-image.jpg"), type: "jpeg", quality: 84 });
await browser.close();
