// The table behind the cards, one for every step, wide and tall. And the back of a card: node art/backdrops.mjs
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";
import * as k from "./kit.mjs";
import { browser as open, sheet } from "./sheet.mjs";

const { K, p, l, c, e, r, g, at, glow, turn, fade, smooth, rng, star, blob } = k;
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const sky = (w, h, ...stops) => `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops.map((s, i) => `<stop offset="${i / (stops.length - 1)}" stop-color="${s}"/>`).join("")}</linearGradient><rect x="-20" y="-20" width="${w + 40}" height="${h + 40}" fill="url(#sky)"/>`;
const ridge = (w, h, y, amp, col, seed, bumps = 6) => {
  const R = rng(seed), pts = many2(bumps + 3, (i) => [((i - 1) / bumps) * w, y + (R() - 0.5) * 2 * amp]);
  return g(p(`${smooth(pts, false)}L${w * 1.3} ${h + 90}L${-w * 0.3} ${h + 90}Z`, col));
};
const many2 = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const waves = (w, h, y, col, off = 0, amp = 17, len = 130) => {
  let d = `M${-len * 2 + off} ${y}`;
  for (let x = -len * 2; x < w + len * 2; x += len) d += `q${len / 4} ${-amp * 2} ${len / 2} 0t${len / 2} 0`;
  return g(p(`${d}V${h + 90}H${-len * 2}Z`, col));
};
const rings = (x, y, cols, from, step, seed = 1) => cols.map((col, i) => { const q = from + (cols.length - 1 - i) * step; return g(p(blob(x, y, q, q, 0.06, seed + i, 18), col)); }).join("");
const stars = (w, h, n, seed, col) => { const R = rng(seed); return many(n, () => { const x = R() * w, y = R() * h, s = 2 + R() * 5; return R() > 0.7 ? star(x, y, s * 2.4, col) : c(x, y, s * 0.6, col); }); };

const scenes = {
  // Quiet water, where every game begins.
  harbour: (w, h) => sky(w, h, "#124c50", "#1b6467", "#2c807c") +
    rings(w * 0.84, h * 0.17, ["#1a6063", "#237072", "#2f827f"], 90, 55, 2) + at(w * 0.84, h * 0.17, 1, k.moon(66, "#d9e6cf", "#bdd3bd")) +
    k.cloud(w * 0.1, h * 0.16, 0.9, "#23706f") + k.cloud(w * 0.93, h * 0.4, 1, "#2a7a77") + k.cloud(w * 0.02, h * 0.47, 0.8, "#2a7a77") +
    ridge(w, h, h * 0.71, 30, "#1f6a69", 4, 5) + at(w * 0.08, h * 0.72, 0.95, k.lighthouse("#cfe0cc", "#c1564b")) + glow(w * 0.08, h * 0.72 - 243, 60) +
    waves(w, h, h * 0.74, "#185b5e", 20) + at(w * 0.9, h * 0.775, 0.62, k.boat("#0d3a3d", "#d9e6cf", "#e08a5a")) + waves(w, h, h * 0.8, "#134e52", 70) + waves(w, h, h * 0.87, "#0f4246", 10) + waves(w, h, h * 0.94, "#0b3539", 55),
  // Night over a village: somebody is thinking of a story.
  night: (w, h) => sky(w, h, "#1d2055", "#2c2f6e", "#454a93") + stars(w, h * 0.75, Math.round(w / 16), 7, "#c9c6ea") +
    rings(w * 0.13, h * 0.2, ["#2f3377", "#3b4088", "#4a509b"], 105, 55, 5) + at(w * 0.13, h * 0.2, 1, k.moon(80)) +
    k.cloud(w * 0.95, h * 0.24, 1.1, "#3b3f86") + k.cloud(w * 0.9, h * 0.5, 0.8, "#41468f") +
    ridge(w, h, h * 0.78, 40, "#35387e", 3, 5) + ridge(w, h, h * 0.85, 34, "#2a2c6a", 9, 6) +
    [[0.05, 0.86, 1], [0.13, 0.88, 0.8], [0.88, 0.87, 0.9], [0.96, 0.88, 1.1]].map(([x, y, s], i) => at(w * x, h * y, s, k.house(["#4b4f9b", "#5a4a8c", "#3f5b94", "#4b4f9b"][i], "#191a47"))).join("") +
    ridge(w, h, h * 0.91, 24, "#1f2054", 12, 6) + at(w * 0.23, h * 0.93, 0.7, k.pine("#171843", "#20225a")) + at(w * 0.77, h * 0.93, 0.8, k.pine("#171843", "#20225a")) + ridge(w, h, h * 0.955, 14, "#151640", 15, 7),
  // A clearing in the woods: everybody bluffs.
  woods: (w, h) => sky(w, h, "#4a2856", "#653a70", "#7b4a80") + rings(w * 0.5, h * 0.42, ["#5c3467", "#68406f", "#734a79"], Math.min(w, h) * 0.32, 90, 3) +
    many(9, (i) => (Math.abs(i - 4) < 2 ? "" : at((w * (i + 0.5)) / 9, h * 0.86, 2.3 + (i % 3) * 0.4, k.bare("#4d2a5a")))) + ridge(w, h, h * 0.84, 26, "#4b2956", 6, 6) +
    [[-0.01, 3.7], [1.01, 3.9]].map(([x, s]) => at(w * x, h * 0.95, s, k.bare("#361c42"), 0, x > 0.5)).join("") + ridge(w, h, h * 0.92, 20, "#3a1f47", 11, 6) +
    glow(w * 0.12, h * 0.9, 90, "#f0a94f", 0.35) + at(w * 0.12, h * 0.96, 1.05, k.mushroom("#b9485a", "#f3d9c4")) + at(w * 0.05, h * 0.97, 0.7, k.mushroom("#c77a3e", "#f3d9c4")) + at(w * 0.9, h * 0.965, 1.1, k.mushroom("#a43f63", "#f3d9c4")) + at(w * 0.79, h * 0.92, 0.42, k.owl("#5b3568")) + ridge(w, h, h * 0.97, 10, "#291433", 14, 7),
  // Under water: things are not what they seem.
  deep: (w, h) => sky(w, h, "#11656d", "#0d4f5b", "#0a3a49") + fade(0.14, many(4, (i) => p(`M${w * (0.1 + i * 0.25)} -20h${w * 0.09}l${w * 0.1} ${h}h${-w * 0.24}Z`, "#9fe0d2"))) +
    k.cloud(-900, 0, 1) + fade(0.75, at(w * 0.08, h * 0.26, 0.9, k.fish("#2b8a8a", "#50aaa1")) + at(w * 0.94, h * 0.2, 0.6, k.fish("#2b8a8a", "#50aaa1"), 0, true) + at(w * 0.9, h * 0.52, 1, k.fish("#c9704e", "#e9c79a"), 0, true) + at(w * 0.05, h * 0.55, 0.55, k.fish("#d29a45", "#ecd6a6"))) +
    at(w * 0.95, h * 0.36, 0.8, k.jelly("#8a5f97", "#a987ae")) + many(18, (i) => c(((i * 0.377) % 1) * w, ((i * 0.613) % 1) * h * 0.8, 5 + (i % 4) * 4, "none", 'stroke="#6cc0b8" stroke-width="3" opacity=".4"')) +
    ridge(w, h, h * 0.87, 34, "#0b4553", 5, 5) + many(14, (i) => { const x = ((i < 7 ? i * 0.032 : 0.79 + (i - 7) * 0.033)) * w, t = h * (0.62 + ((i * 7) % 5) * 0.05); return l(`M${x} ${h}Q${x - 46} ${(h * 2 + t) / 3} ${x} ${(h + t) / 2}T${x + 8} ${t}`, ["#1a6d62", "#125a57", "#23806b"][i % 3], 20); }) +
    ridge(w, h, h * 0.95, 14, "#083340", 9, 6) + at(w * 0.84, h * 0.965, 0.6, k.anchor("#062834"), 24),
  // Curtains open.
  stage: (w, h) => sky(w, h, "#7b2a45", "#8d3450", "#a2435a") + g(many(16, (i) => at(w * 0.5, h * 0.4, 1, turn(i * 22.5, p(`M-${h * 0.07} -${h * 1.3}L0 0L${h * 0.07} -${h * 1.3}Z`, "#97405a"))))) + rings(w * 0.5, h * 0.4, ["#96394f", "#a4485b"], Math.min(w, h) * 0.34, 80, 4) +
    g(p(`M-20 ${h * 0.9}H${w + 20}V${h + 40}H-20Z`, "#4c1a30")) + g(r(-20, h * 0.9, w + 40, 14, "#c98b3c")) +
    [false, true].map((right) => { const x = (v) => (right ? w - v : v), q = Math.max(w * 0.11, 90);
      return g(p(`M${x(-30)} -30H${x(q * 1.9)}Q${x(q * 1.7)} ${h * 0.4} ${x(q * 0.55)} ${h * 0.55}Q${x(q * 1.1)} ${h * 0.75} ${x(q)} ${h * 0.93}H${x(-30)}Z`, "#b03a45"), l([0.25, 0.7, 1.2].map((f) => `M${x(q * f)} -30Q${x(q * f * 0.95)} ${h * 0.38} ${x(q * (0.12 + f * 0.27))} ${h * 0.54}Q${x(q * f * 0.72)} ${h * 0.75} ${x(q * f * 0.7)} ${h * 0.92}`).join(""), "#8b2839", 8)) + g(p(`M${x(-30)} ${h * 0.53}Q${x(q * 0.4)} ${h * 0.575} ${x(q * 0.68)} ${h * 0.54}V${h * 0.565}Q${x(q * 0.4)} ${h * 0.6} ${x(-30)} ${h * 0.56}Z`, "#e0a245")); }).join("") +
    g(p(`M-30 -30H${w + 30}V${h * 0.035}${many(8, (i) => `q${-(w + 60) / 16} ${h * 0.06} ${-(w + 60) / 8} 0`)}Z`, "#9c3040")),
  // Morning: the boats come in.
  dawn: (w, h) => sky(w, h, "#262a66", "#553f7f", "#b45d72", "#ee9560") + stars(w, h * 0.35, Math.round(w / 22), 21, "#ddd3ee") +
    g(many(18, (i) => at(w * 0.5, h * 0.8, 1, turn(-90 + i * 10.6, p(`M-${h * 0.035} -${h * 1.3}L0 0L${h * 0.035} -${h * 1.3}Z`, "#f7c04a", 'opacity=".16"'))))) +
    rings(w * 0.5, h * 0.8, ["#d8715f", "#e88b5b", "#f4ab56"], Math.min(w, h) * 0.22, 60, 6) + at(w * 0.5, h * 0.8, 1, g(c(0, 0, Math.min(w, h) * 0.17, "#fbdc92"))) +
    k.cloud(w * 0.09, h * 0.42, 1.1, "#8c5480") + k.cloud(w * 0.92, h * 0.36, 1.2, "#8c5480") + k.cloud(w * 0.97, h * 0.56, 0.8, "#d0787a") +
    waves(w, h, h * 0.82, "#7a4278", 20) + waves(w, h, h * 0.875, "#573468", 70) + waves(w, h, h * 0.93, "#3c2857", 30) + waves(w, h, h * 0.975, "#2a2049", 0) +
    g(l(`M-20 20Q${w * 0.25} ${h * 0.13} ${w * 0.5} 34T${w + 20} 20`, "#fbeed3", 4), many(Math.round(w / 90), (i) => { const t = (i + 0.5) / Math.round(w / 90), y = t < 0.5 ? 26 + Math.sin(t * 2 * Math.PI) * h * 0.052 : 26 - Math.sin((t - 0.5) * 2 * Math.PI) * h * 0.0; return p(`M${t * w - 20} ${y}h40l-20 44Z`, [K.red, K.gold, K.aqua, K.coral, K.lilac][i % 5]); })),
};

const back = () => k.bg("#1d2055", "#33387f") + stars(800, 1200, 34, 3, "#8f90c9") +
  g(p("M-20-20H820V1220H-20ZM70 60Q54 60 54 90V1110Q54 1144 90 1144H710Q746 1144 746 1110V90Q746 56 710 56H90Z", K.cream, 'fill-rule="evenodd"')) + g(p("M54 54H746V1146H54ZM92 80Q80 80 80 100V1100Q80 1120 100 1120H700Q720 1120 720 1100V100Q720 80 700 80Z", K.gold, 'fill-rule="evenodd"')) +
  rings(400, 560, ["#3b4088", "#4a509b", "#5e64ad"], 215, 45, 5) + at(400, 560, 1, g(c(0, 0, 205, K.cream))) +
  `<clipPath id="half"><rect x="400" y="300" width="300" height="600"/></clipPath><g clip-path="url(#half)">${at(400, 560, 1, g(c(0, 0, 205, K.ink)))}</g>` +
  at(400, 640, 1.25, k.boat(K.wine, K.gold, K.coral)) + g(p("M80 700q32-34 64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0V1120H80Z", K.teal)) + g(p("M80 790q32-34 64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0V1120H80Z", "#175f63")) + g(p("M80 890q32-34 64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0t64 0V1120H80Z", K.pine)) + star(200, 230, 30, K.gold) + star(610, 260, 22, K.cream) + star(400, 180, 16, K.gold);

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
await mkdir(path.join(root, "public/table"), { recursive: true });
const b = await open();
const only = process.argv[2];
// Dimmed here and not in the browser: a filter over the whole screen makes everything on top of it slow.
const dim = async (s, name, w, h) => {
  const tone = name === "dawn" ? 0.95 : 0.78;
  const shade = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><radialGradient id="v" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${w / 2} ${h * 0.3}) scale(${w * 1.2} ${h * 0.9})"><stop offset="0" stop-color="#080714" stop-opacity=".22"/><stop offset="1" stop-color="#080714" stop-opacity=".78"/></radialGradient><rect width="100%" height="100%" fill="url(#v)"/></svg>`;
  const toned = await s.modulate({ saturation: tone, brightness: tone }).png().toBuffer();
  return sharp(toned).composite([{ input: Buffer.from(shade) }]);
};
const draw = async (art, w, h, save, look) => {
  const page = await b.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<style>*{margin:0}</style>${sheet(art, w, h, look)}`);
  await save(sharp(await page.screenshot()));
  await page.close();
};
await Promise.all([
  ...Object.entries(scenes).filter(([name]) => !only || name === only).flatMap(([name, scene]) => [
    draw(scene(1800, 1125), 1800, 1125, async (s) => (await dim(s, name, 1800, 1125)).webp({ quality: 74 }).toFile(path.join(root, `public/table/${name}.webp`)), { grain: 0.4, vignette: 0.3 }),
    draw(scene(800, 1500), 800, 1500, async (s) => (await dim(s, name, 800, 1500)).webp({ quality: 72 }).toFile(path.join(root, `public/table/${name}-tall.webp`)), { grain: 0.4, vignette: 0.3 }),
  ]),
  draw(back(), 800, 1200, (s) => s.resize(480).webp({ quality: 80 }).toFile(path.join(root, "public/cards/back.webp"))),
]);
await b.close();
