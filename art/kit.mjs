// Drawing tools for the cards: everything is cut paper on an 800 x 1200 sheet.
export const W = 800, H = 1200;
export const K = {
  ink: "#1d1b3a", night: "#272a5e", dusk: "#4a4a8f", plum: "#4b2a5e", wine: "#8c2f4b", red: "#d3423f", coral: "#ef6a4e",
  orange: "#f59a3c", gold: "#f7c04a", cream: "#fbeed3", blush: "#f6b8a8", rose: "#dd5f7c", moss: "#55703a",
  leaf: "#7fa650", lime: "#c3cf6a", pine: "#1f4a44", teal: "#1f7a7a", aqua: "#7cc7bd", sky: "#8fc4e0",
  blue: "#3a6fb0", lilac: "#b8a2d8", sand: "#e3c08f", brown: "#6e4630", bark: "#4a2f2a", grey: "#8b8fa3",
  stone: "#c4c2c9", white: "#fffaf0",
};

export function rng(seed) {
  let a = seed * 7919 + 13;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (x) => Math.round(x * 10) / 10;

export const p = (d, f, x = "") => `<path d="${d}" fill="${f}" ${x}/>`;
export const l = (d, s, w = 6, x = "") => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
export const c = (x, y, r, f, o = "") => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f}" ${o}/>`;
export const e = (x, y, rx, ry, f, o = "") => `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
export const r = (x, y, w, h, f, rx = 0, o = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill="${f}" ${o}/>`;
/** A separate piece of paper: casts a shadow on what lies under it. */
export const g = (...a) => `<g filter="url(#paper)">${a.flat().join("")}</g>`;
export const at = (x, y, s, art, rot = 0, flip = false) =>
  `<g transform="translate(${n(x)} ${n(y)}) rotate(${rot}) scale(${flip ? -s : s} ${s})">${art}</g>`;
export const fade = (o, ...a) => `<g opacity="${o}">${a.join("")}</g>`;
export const glow = (x, y, rad, color = K.gold, o = 0.75) =>
  `<circle cx="${x}" cy="${y}" r="${rad}" fill="${color}" opacity="${o}" filter="url(#blur)"/>`;
export const turn = (deg, art) => `<g transform="rotate(${deg})">${art}</g>`;

/** Closed smooth line through points. */
export function smooth(pts, closed = true) {
  const m = pts.length, q = (i) => pts[closed ? (i + m) % m : Math.max(0, Math.min(m - 1, i))];
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  for (let i = 0; i < (closed ? m : m - 1); i++) {
    const [a, b, z, y] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    d += `C${n(b[0] + (z[0] - a[0]) / 6)} ${n(b[1] + (z[1] - a[1]) / 6)} ${n(z[0] - (y[0] - b[0]) / 6)} ${n(z[1] - (y[1] - b[1]) / 6)} ${n(z[0])} ${n(z[1])}`;
  }
  return closed ? d + "Z" : d;
}
export function blob(cx, cy, rx, ry, rough, seed, count = 12) {
  const R = rng(seed);
  return smooth(Array.from({ length: count }, (_, i) => {
    const t = (i / count) * Math.PI * 2, k = 1 + (R() - 0.5) * rough;
    return [cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k];
  }));
}

// ---- Backgrounds ---------------------------------------------------------

export const bg = (a, b) => {
  const id = `b${a.slice(1)}${b.slice(1)}`;
  return `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><rect x="-20" y="-20" width="840" height="1240" fill="url(#${id})"/>`;
};
/** Sheets with a hole, one behind the other: you look into the card. */
export function tunnel(cx, cy, colors, from, step, seed = 1, ratio = 1.15) {
  return colors.map((col, i) => {
    const rad = from + (colors.length - 1 - i) * step;
    return { rad, art: g(p(`M-60-60H860V1260H-60Z${blob(cx, cy, rad, rad * ratio, 0.16, seed + i, 14)}`, col, 'fill-rule="evenodd"')) };
  }).sort((a, b) => a.rad - b.rad).map((x) => x.art).join("");
}
/** Discs that get smaller and lighter around a light. */
export const rings = (cx, cy, colors, from, step, seed = 1) =>
  colors.map((col, i) => g(p(blob(cx, cy, from + (colors.length - 1 - i) * step, from + (colors.length - 1 - i) * step, 0.07, seed + i, 16), col))).join("");
export function hill(y, amp, col, seed, bumps = 4) {
  const R = rng(seed), pts = [];
  for (let i = -1; i <= bumps + 1; i++) pts.push([(i / bumps) * 800, y + (R() - 0.5) * 2 * amp]);
  return g(p(`${smooth(pts, false)}L1000 1300L-260 1300Z`, col));
}
export function peaks(y, amp, col, seed, count = 5, snow) {
  const R = rng(seed);
  let d = `M-60 1300L-60 ${y}`, caps = "";
  for (let i = 0; i < count; i++) {
    const x0 = -60 + (i * 920) / count, w = 920 / count, top = y - amp * (0.55 + R() * 0.6), mx = x0 + w * (0.35 + R() * 0.3);
    d += `L${n(mx)} ${n(top)}L${n(x0 + w)} ${n(y + R() * amp * 0.2)}`;
    if (snow) caps += p(`M${n(mx)} ${n(top)}l${n(-w * 0.13)} ${n(amp * 0.3)}l${n(w * 0.07)} ${n(-amp * 0.07)}l${n(w * 0.06)} ${n(amp * 0.1)}l${n(w * 0.06)} ${n(-amp * 0.09)}l${n(w * 0.07)} ${n(amp * 0.05)}Z`, snow);
  }
  return g(p(`${d}L860 1300Z`, col), caps);
}
export function sea(y, colors, seed = 1, gap = 70, amp = 16) {
  return colors.map((col, i) => {
    const R = rng(seed + i * 3), off = R() * 90, yy = y + i * gap;
    let d = `M${-120 + off} ${yy}`;
    for (let x = -120; x < 900; x += 110) d += `q27 ${-amp * 2} 55 0t55 0`;
    return g(p(`${d}V1300H-120Z`, col));
  }).join("");
}
export const stars = (count, seed, col = K.cream, maxY = 800) => {
  const R = rng(seed);
  return Array.from({ length: count }, () => {
    const x = R() * 800, y = R() * maxY, s = 2 + R() * 5;
    return R() > 0.72 ? star(x, y, s * 2.6, col) : c(x, y, s * 0.7, col);
  }).join("");
};
export const star = (x, y, s, col = K.gold) =>
  p(`M${n(x)} ${n(y - s)}Q${n(x + s * 0.14)} ${n(y - s * 0.14)} ${n(x + s)} ${n(y)}Q${n(x + s * 0.14)} ${n(y + s * 0.14)} ${n(x)} ${n(y + s)}Q${n(x - s * 0.14)} ${n(y + s * 0.14)} ${n(x - s)} ${n(y)}Q${n(x - s * 0.14)} ${n(y - s * 0.14)} ${n(x)} ${n(y - s)}Z`, col);
export const star5 = (s, col = K.gold) =>
  p(Array.from({ length: 10 }, (_, i) => { const t = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? s * 0.45 : s; return `${i ? "L" : "M"}${n(Math.cos(t) * k)} ${n(Math.sin(t) * k)}`; }).join("") + "Z", col, `stroke="${col}" stroke-width="${s * 0.14}" stroke-linejoin="round"`);
export const cloud = (x, y, s, col = K.white) =>
  at(x, y, s, g(p("M-120 40Q-165 38-160 0T-105-32Q-98-82-45-78T20-52Q55-86 92-56T112-12Q160-14 158 18T118 40Z", col)));
export function rain(count, seed, col = K.sky, y0 = 0, y1 = 1200, x0 = 0, x1 = 800) {
  const R = rng(seed);
  return Array.from({ length: count }, () => { const x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0), k = 16 + R() * 26; return l(`M${n(x)} ${n(y)}l${n(-k * 0.25)} ${n(k)}`, col, 4); }).join("");
}
export function flakes(count, seed, col = K.white, y1 = 1200) {
  const R = rng(seed);
  return Array.from({ length: count }, () => c(R() * 800, R() * y1, 3 + R() * 7, col)).join("");
}

// ---- Things. Standing things have their feet at 0,0; loose things are centred on it.

export const moon = (s, col = K.cream, crater = "#ecd9b0") => g(c(0, 0, s, col), c(-s * 0.35, -s * 0.2, s * 0.17, crater), c(s * 0.3, s * 0.3, s * 0.24, crater), c(s * 0.32, -s * 0.42, s * 0.1, crater), c(-s * 0.22, s * 0.48, s * 0.1, crater));
export const crescent = (s, col = K.gold) => g(p(`M${s * 0.35} ${-s * 0.94}A${s} ${s} 0 1 0 ${s * 0.94} ${s * 0.45}A${s * 0.82} ${s * 0.82} 0 1 1 ${s * 0.35} ${-s * 0.94}Z`, col));
export const sun = (s, col = K.gold, ray = K.orange) => g(Array.from({ length: 14 }, (_, i) => turn((i * 360) / 14, p(`M${-s * 0.15} ${-s * 1.08}L0 ${-s * (i % 2 ? 1.42 : 1.6)}L${s * 0.15} ${-s * 1.08}Z`, ray)))) + g(c(0, 0, s, col));

export const house = (wall = K.coral, roof = K.wine, lit = K.gold, h = 110) => g(
  r(28, -h - 70, 20, 50, roof), r(-55, -h, 110, h, wall), p(`M-72 ${-h + 4}L0 ${-h - 78}L72 ${-h + 4}Z`, roof),
  r(-12, -48, 28, 48, roof, 12), r(-40, -h + 22, 24, 28, lit, 3), r(18, -h + 22, 24, 28, lit, 3), c(0, -h - 24, 10, lit));
export const tower = (wall = K.stone, roof = K.wine, lit = K.gold, h = 200) => g(
  r(-38, -h, 76, h, wall), p(`M-52 ${-h + 4}L0 ${-h - 100}L52 ${-h + 4}Z`, roof), r(-10, -h + 34, 20, 36, lit, 10), r(-10, -h + 100, 20, 36, lit, 10));
export const castle = (wall = K.stone, roof = K.wine, lit = K.gold) => at(-78, 0, 0.8, tower(wall, roof, lit, 190)) + at(80, 0, 0.8, tower(wall, roof, lit, 150)) + at(0, 0, 1, tower(wall, roof, lit, 250)) + g(p("M-100 0V-95h22v18h22v-18h22v18h22v-18h24v18h22v-18h22v18h22v-18h22V0Z", wall), p("M-24 0V-40a24 24 0 0 1 48 0V0Z", K.ink));
export const lighthouse = (a = K.cream, b = K.red, lit = K.gold) => g(
  p("M-46 0L-30-220H30L46 0Z", a), p("M-42.5-50L-38.5-100H38.5L42.5-50Z", b), p("M-34.5-155L-31-205H31L34.5-155Z", b),
  r(-42, -232, 84, 14, K.ink, 4), r(-24, -280, 48, 50, lit), r(-3, -280, 6, 50, K.ink), p("M-36-278L0-318L36-278Z", b), r(-12, -36, 24, 36, K.ink, 10));
export const tree = (a = K.leaf, b = K.moss, trunk = K.bark) => g(p("M-14 0Q-6-70-10-130H10Q6-70 16 0Z", trunk)) + g(p(blob(0, -190, 92, 84, 0.2, 5), b)) + g(p(blob(-16, -206, 62, 54, 0.2, 9), a)) + c(-34, -220, 6, K.cream, 'opacity=".5"') + c(4, -196, 5, K.cream, 'opacity=".5"');
export const pine = (a = K.pine, b = K.teal) => g(r(-9, -40, 18, 40, K.bark)) + g(p("M-78-30L0-150L78-30Q0-10-78-30Z", a)) + g(p("M-62-100L0-210L62-100Q0-82-62-100Z", b)) + g(p("M-44-165L0-268L44-165Q0-150-44-165Z", a));
export const bare = (col = K.bark) => g(p("M-22 0Q-8-60-14-140Q-40-190-96-214Q-50-206-24-182Q-40-240-74-284Q-24-250-8-196Q-4-270 10-326Q16-260 10-196Q40-250 92-270Q46-236 28-176Q60-196 104-190Q50-176 18-130Q10-60 26 0Z", col));
export const cactus = (col = K.teal, bloom = K.rose) => g(p("M-30 0V-210a30 30 0 0 1 60 0V0Z", col), p("M-30-84H-62a26 26 0 0 1-26-26V-160a18 18 0 0 1 36 0V-122H-30Z", col), p("M30-110H60a26 26 0 0 0 26-26V-180a18 18 0 0 0-36 0v32H30Z", col), l("M-12-20V-206M12-20V-206", K.aqua, 3, 'stroke-dasharray="8 16"')) + g(c(-10, -240, 14, bloom), c(12, -242, 14, bloom), c(0, -254, 14, bloom), c(0, -243, 8, K.gold));
export const mushroom = (cap = K.red, dot = K.cream) => g(p("M-30 0Q-18-60-24-110H24Q18-60 30 0Z", K.cream)) + g(p("M-105-92Q-96-196 0-200Q96-196 105-92Q0-70-105-92Z", cap), e(-46, -130, 18, 14, dot), e(14, -166, 20, 14, dot), e(58, -118, 14, 12, dot), c(-10, -108, 9, dot));
export const flower = (petal = K.rose, core = K.gold, h = 150, count = 8) => g(l(`M0 0Q-12 ${-h / 2} 0 ${-h}`, K.moss, 9), p(`M-4 ${-h * 0.35}Q-54 ${-h * 0.42}-60 ${-h * 0.72}Q-14 ${-h * 0.66}-4 ${-h * 0.35}Z`, K.leaf)) + at(0, -h, 1, bloom(petal, core, count));
export const bloom = (petal = K.rose, core = K.gold, count = 8) => g(Array.from({ length: count }, (_, i) => turn((i * 360) / count, e(0, -40, 18, 30, petal)))) + g(c(0, 0, 22, core));
export const rose = (col = K.red) => g(c(0, 0, 44, col), p("M-44 0Q-30 44 0 44T44 0Q20 26 0 20T-44 0Z", K.wine, 'opacity=".55"'), l("M-24-8Q-18-34 6-28T22 0T-4 12T-10-10T8-12", K.wine, 6));

export const boat = (hull = K.wine, sail = K.cream, sail2 = K.coral) => g(r(-4, -190, 8, 160, K.bark), p("M10-184Q96-120 92-44H10Z", sail), p("M-10-160Q-72-106-74-44H-10Z", sail2)) + g(p("M-110-34H110Q92 22 56 24H-60Q-96 22-110-34Z", hull), l("M-96-14H96", K.cream, 4));
export const paperboat = (col = K.cream, dark = K.stone) => g(p("M-46-30L0-92L46-30Z", dark), p("M-100-44L-46-30H46L100-44L62 14H-62Z", col), p("M0-92L46-30H0Z", col));
export const balloon = (a = K.red, b = K.cream) => g(l("M-34-34L-18 20M34-34L18 20", K.bark, 4), p("M0-250C-120-250-130-120-34-30H34C130-120 120-250 0-250Z", a), p("M0-250C-52-240-56-110-14-30H14C56-110 52-240 0-250Z", b), p("M0-250C-18-230-18-110-5-30H5C18-110 18-230 0-250Z", a)) + g(p("M-24 14H24L18 54H-18Z", K.brown), l("M-22 26H22", K.sand, 4));
export const toyballoon = (col = K.red) => g(e(0, 0, 40, 50, col), p("M-8 58L0 46L8 58Z", col), e(-14, -18, 8, 14, "#fff", 'opacity=".45"'));
export const umbrella = (a = K.red, b = K.wine, handle = K.bark) => g(l("M0-110V56q0 22 20 22t20-20", handle, 8)) + g(p("M-130-20Q-120-140 0-144Q120-140 130-20Q108-42 86-20Q64-42 43-20Q22-42 0-20Q-22-42-43-20Q-64-42-86-20Q-108-42-130-20Z", a), p("M0-144Q-46-100-43-20Q-64-42-86-20Q-80-110 0-144Z", b), p("M0-144Q46-100 43-20Q64-42 86-20Q80-110 0-144Z", b), r(-3, -160, 6, 20, handle));
export const key = (col = K.gold) => g(p("M0-150a52 52 0 1 0 .1 0ZM0-124a26 26 0 1 1-.1 0Z", col, 'fill-rule="evenodd"'), r(-9, -52, 18, 190, col, 6), r(4, 84, 42, 16, col, 3), r(4, 112, 32, 16, col, 3), r(-18, -46, 36, 12, col, 4));
export const lock = (col = K.gold, body = K.wine) => g(l("M-44-10V-50a44 44 0 0 1 88 0V-10", col, 18)) + g(p("M0 110C-130 30-90-60-30-46Q-8-40 0-20Q8-40 30-46C90-60 130 30 0 110Z", body), p("M0-4a17 17 0 0 1 9 31l8 32h-34l8-32a17 17 0 0 1 9-31Z", K.ink));
export const clock = (s = 100, rim = K.gold, face = K.cream, h = 10, m = 2) => g(c(0, 0, s, rim)) + g(c(0, 0, s * 0.84, face), Array.from({ length: 12 }, (_, i) => turn(i * 30, r(-s * 0.025, -s * 0.76, s * 0.05, s * (i % 3 ? 0.08 : 0.16), K.ink))), turn(h * 30, r(-s * 0.04, -s * 0.44, s * 0.08, s * 0.48, K.ink, 4)), turn(m * 30, r(-s * 0.028, -s * 0.66, s * 0.056, s * 0.7, K.ink, 4)), c(0, 0, s * 0.08, K.red));
export const door = (col = K.teal, frame = K.cream, open = K.gold) => g(p("M-70 0V-170a70 70 0 0 1 140 0V0Z", frame), p("M-54 0V-168a54 54 0 0 1 108 0V0Z", open)) + g(p("M-54 0V-168Q-50-214-10-221L-6 22Z", col), c(-18, -92, 6, K.gold), r(-44, -160, 24, 50, "#000", 4, 'opacity=".14"'), r(-44, -86, 24, 58, "#000", 4, 'opacity=".14"'));
export const closeddoor = (col = K.red, frame = K.cream) => g(p("M-70 0V-170a70 70 0 0 1 140 0V0Z", frame), p("M-54 0V-168a54 54 0 0 1 108 0V0Z", col), r(-36, -90, 30, 66, "#000", 4, 'opacity=".15"'), r(6, -90, 30, 66, "#000", 4, 'opacity=".15"'), p("M-36-112V-166a36 36 0 0 1 72 0V-112Z", "#000", 'opacity=".15"'), c(38, -98, 7, K.gold));
export const stairs = (count, w, h, wide, col = K.cream, shade = K.stone) => Array.from({ length: count }, (_, i) => g(r(i * w, -i * h - h, wide, h + 2, i % 2 ? col : shade))).join("");
export const ladder = (h, col = K.brown) => g(l(`M-24 0L-18 ${-h}M24 0L18 ${-h}`, col, 9), Array.from({ length: Math.floor(h / 34) }, (_, i) => l(`M-22 ${-20 - i * 34}H22`, col, 7)));
export const lamp = (lit = K.gold, post = K.ink) => glow(0, -262, 80, lit) + g(r(-6, -230, 12, 230, post), p("M-26 0Q-20-26 0-26T26 0Z", post), p("M-26-292H26L18-230H-18Z", lit), p("M-34-290L0-322L34-290Z", post), r(-22, -232, 44, 8, post));
export const candle = (h = 110, wax = K.cream) => glow(0, -h - 34, 60) + g(r(-20, -h, 40, h, wax, 4), p(`M-20 ${-h}q4 40 10 40t8-26t10 4t12-18Z`, "#fff", 'opacity=".6"'), l(`M0 ${-h}v-14`, K.ink, 4)) + g(p(`M0 ${-h - 66}Q24 ${-h - 30} 0 ${-h - 10}Q-24 ${-h - 30} 0 ${-h - 66}Z`, K.orange), p(`M0 ${-h - 44}Q11 ${-h - 24} 0 ${-h - 12}Q-11 ${-h - 24} 0 ${-h - 44}Z`, K.cream));
export const bulb = (fill = K.gold, inner = "") => g(p("M0-120C-86-120-96-20-46 30Q-32 46-30 64H30Q32 46 46 30C96-20 86-120 0-120Z", fill, 'fill-opacity=".9"')) + inner + g(r(-30, 64, 60, 12, K.grey, 4), r(-28, 80, 56, 12, K.grey, 4), r(-24, 96, 48, 12, K.grey, 4), r(-10, 108, 20, 10, K.ink, 4)) + l("M-54-50Q-50-88-20-98", "#fff", 8, 'opacity=".7"');
export const bottle = (glass = K.aqua, inner = "") => g(p("M-120-60H60Q84-60 100-28H168V28H100Q84 60 60 60H-120Q-146 60-146 30V-30Q-146-60-120-60Z", glass, 'fill-opacity=".62"')) + inner + g(r(164, -24, 34, 48, K.brown, 5)) + l("M-118-40H40", "#fff", 7, 'opacity=".7"');
export const glass = (rx, ry, col = K.sky) => e(0, 0, rx, ry, col, 'opacity=".32"') + l(`M${-rx * 0.72} ${-ry * 0.3}Q${-rx * 0.62} ${-ry * 0.68} ${-rx * 0.2} ${-ry * 0.82}`, "#fff", 10, 'opacity=".75"');
export const hourglass = (sand = K.gold, top = "", bottom = "") => g(p("M-86-160H86Q88-60 14 0Q88 60 86 160H-86Q-88 60-14 0Q-88-60-86-160Z", K.sky, 'fill-opacity=".55"')) + top + bottom + g(l("M0-10V120", sand, 5)) + g(r(-108, -186, 216, 28, K.brown, 8), r(-108, 158, 216, 28, K.brown, 8), r(-104, -160, 12, 320, K.bark), r(92, -160, 12, 320, K.bark));
export const cup = (col = K.cream, band = K.blue) => g(l("M96-96q60-6 54 36t-74 34", col, 16)) + g(p("M-116-124H116Q112-6 46 0H-46Q-112-6-116-124Z", col), p("M-112-92H112L108-72H-108Z", band)) + g(e(0, 6, 130, 16, band));
export const cage = (inner = "", col = K.gold) => g(e(0, 0, 100, 16, K.brown)) + inner + g(l("M-90 0V-120Q-86-224 0-228Q86-224 90-120V0M-45 0V-130Q-40-216 0-228M45 0V-130Q40-216 0-228M0 0V-228M-90-90H90", col, 6), l("M0-228v-14a13 13 0 1 1 .1 0", col, 6));
export const book = (cover = K.wine) => g(p("M-190 0L-180-44Q-90-76 0-34Q90-76 180-44L190 0Q90-28 0 10Q-90-28-190 0Z", cover)) + g(p("M-172-14L-166-58Q-86-88 0-46V-2Q-86-42-172-14Z", K.cream), p("M172-14L166-58Q86-88 0-46V-2Q86-42 172-14Z", K.white), l("M-140-54Q-80-68-30-42M-140-38Q-80-54-30-28M140-54Q80-68 30-42M140-38Q80-54 30-28", K.stone, 4));
export const chair = (col = K.red) => g(r(-44, -190, 12, 190, col), r(30, -96, 12, 96, col), r(-48, -104, 96, 16, col, 4), r(-40, -96, 9, 90, col), p("M-44-190h12v90h-12Z", col), r(-46, -186, 16, 64, col, 4));
export const bed = (cover = K.blue, wood = K.brown) => g(r(-160, -150, 18, 150, wood, 6), r(146, -96, 18, 96, wood, 6), r(-150, -52, 300, 26, wood)) + g(r(-140, -86, 286, 42, K.cream, 14)) + g(r(-136, -106, 74, 38, K.white, 16)) + g(p("M-60-98Q50-116 150-88V-34H-60Z", cover), p("M-60-98h26V-34h-26Z", K.cream));
export const suitcase = (col = K.brown) => g(p("M-150-10L-130-150H130L150-10Z", K.wine), p("M-128-22L-112-138H112L128-22Z", K.ink)) + "" ;
export const piano = (keys = 10, w = 560) => g(r(-w / 2 - 16, -20, w + 32, 128, K.ink, 8)) + Array.from({ length: keys }, (_, i) => g(r(-w / 2 + (i * w) / keys, 0, w / keys - 4, 96, K.white, 4))).join("") + Array.from({ length: keys - 1 }, (_, i) => ([2, 6, 9].includes(i) ? "" : g(r(-w / 2 + ((i + 1) * w) / keys - 14, 0, 26, 56, K.ink, 3)))).join("");
export const violin = (col = K.orange) => g(r(-9, -260, 18, 170, K.bark), p("M-16-260q0-34 16-34t16 34Z", K.bark), p("M0-120C-72-122-74-50-40-30Q-30-10-44 6C-96 36-80 130 0 130S96 36 44 6Q30-10 40-30C74-50 72-122 0-120Z", col), r(-10, -110, 20, 120, K.bark), l("M-28 4q-10 18 0 36M28 4q10 18 0 36", K.bark, 5), r(-26, 60, 52, 8, K.bark), l("M-5-250V64M5-250V64", K.cream, 2));
export const mask = (col = K.cream, mood = 1, mark = K.red) => g(p("M-60-70Q0-92 60-70Q68 40 0 84Q-68 40-60-70Z", col), p("M-42-26q18-22 34 0q-18 14-34 0ZM42-26q-18-22-34 0q18 14 34 0Z", K.ink), l(mood > 0 ? "M-26 26Q0 56 26 26" : "M-26 44Q0 16 26 44", K.ink, 7), c(-38, 10, 9, mark, 'opacity=".7"'), c(38, 10, 9, mark, 'opacity=".7"'));
export const heart = (s, col = K.red) => g(p(`M0 ${s * 0.9}C${-s * 1.5} ${-s * 0.1} ${-s * 0.8} ${-s * 1.1} 0 ${-s * 0.35}C${s * 0.8} ${-s * 1.1} ${s * 1.5} ${-s * 0.1} 0 ${s * 0.9}Z`, col), p(`M${-s * 0.62} ${-s * 0.3}q${s * 0.06}-${s * 0.24} ${s * 0.28}-${s * 0.26}`, "none", `stroke="#fff" stroke-opacity=".5" stroke-width="${s * 0.1}" stroke-linecap="round"`));
export const eye = (s, iris = K.teal, lid = K.cream) => g(p(`M${-s * 1.7} 0Q0 ${-s * 1.7} ${s * 1.7} 0Q0 ${s * 1.7} ${-s * 1.7} 0Z`, lid)) + g(c(0, 0, s * 0.72, iris), c(0, 0, s * 0.36, K.ink), c(s * 0.22, -s * 0.24, s * 0.13, "#fff"));
export const crown = (col = K.gold) => g(p("M-50 0L-58-56L-26-30L0-72L26-30L58-56L50 0Z", col), c(-58, -60, 7, K.red), c(0, -77, 8, K.red), c(58, -60, 7, K.red), r(-50, -10, 100, 10, K.orange));
export const anchor = (col = K.ink) => g(c(0, -110, 20, "none", `stroke="${col}" stroke-width="12"`), r(-8, -92, 16, 180, col), r(-44, -66, 88, 14, col, 6), l("M-78 28Q-66 92 0 92T78 28", col, 16), p("M-100 40L-76 0L-52 44Z", col), p("M100 40L76 0L52 44Z", col));
export const feather = (col = K.cream, v = K.grey) => g(p("M0 120Q-60 40-40-50Q-24-120 26-140Q58-60 30 10Q18 50 0 120Z", col), l("M-6 150Q-4 20 22-120", v, 5), l("M-4 60L-38 24M0 20L-40-24M6-30L-26-74M4 50L30 4M10-6L42-50", v, 3));
export const planet = (s, a = K.coral, b = K.gold) => g(c(0, 0, s, a), p(`M${-s * 0.95} ${-s * 0.3}Q0 ${s * 0.05} ${s * 0.95} ${-s * 0.3}L${s} 0Q0 ${s * 0.35} ${-s} 0Z`, b, 'opacity=".6"')) + g(l(`M${-s * 0.96} ${s * 0.2}C${-s * 2.2} ${s * 0.9} ${s * 0.6} ${s * 0.5} ${s * 1.7} ${-s * 0.62}Q${s * 1.7} ${-s * 0.9} ${s * 0.92} ${-s * 0.42}`, b, s * 0.13));
export const plane = (col = K.white) => g(p("M-90 10L100-50L10 60L-10 24Z", col), p("M-10 24L100-50L-22 66Z", K.stone));
export const train = (col = K.red) => g(r(-150, -96, 86, 84, K.ink, 6), r(-140, -84, 28, 30, K.gold, 3), r(-104, -84, 28, 30, K.gold, 3), r(-52, -110, 60, 98, col, 6), r(-40, -98, 36, 34, K.gold, 3), r(6, -72, 96, 60, col, 10), p("M66-72L60-120H92L86-72Z", K.ink), p("M100-12h34l-34-34Z", K.ink), r(20, -84, 24, 14, K.gold, 5)) + g([-128, -84, -30, 16, 52, 86].map((x) => c(x, -4, 17, K.brown) + c(x, -4, 7, K.gold)));
export const tent = (a = K.orange, b = K.red) => g(p("M-160 0L0-190L160 0Z", a), p("M0-190L-52 0H52Z", b), p("M0-150L-26 0H26Z", K.gold), l("M0-190v-22", K.bark, 6));
export const tv = (screen = K.sky, inner = "") => g(l("M-20-150L-60-210M20-150L64-204", K.ink, 6), r(-110, -156, 220, 156, K.brown, 18), r(-90, -138, 144, 120, screen, 16)) + inner + g(c(80, -112, 11, K.gold), c(80, -78, 11, K.cream), l("M70-46h20M70-34h20", K.cream, 4), l("M-80 0l-12 26M80 0l12 26", K.ink, 9));
export const booth = (col = K.red) => g(r(-66, -260, 132, 260, col, 6), r(-74, -276, 148, 26, col, 8), r(-54, -268, 108, 12, K.cream, 3), [0, 1, 2, 3].map((i) => r(-50, -240 + i * 54, 46, 46, K.gold, 2) + r(4, -240 + i * 54, 46, 46, K.gold, 2)), r(-74, -10, 148, 12, col));
export const scissors = (col = K.stone, grip = K.red) => g(p("M-10 0Q-26-120-6-240Q16-120 12 0Z", col)) + g(turn(26, p("M10 0Q26-120 6-240Q-16-120-12 0Z", col))) + g(c(-34, 60, 34, "none", `stroke="${grip}" stroke-width="16"`), l("M-6 4L-20 30", grip, 16)) + g(c(36, 60, 34, "none", `stroke="${grip}" stroke-width="16"`), l("M4 4L20 30", grip, 16), c(0, 0, 8, K.ink));
export const pencil = (col = K.gold) => g(r(-20, -230, 40, 190, col), r(-6, -230, 14, 190, K.orange), r(-20, -246, 40, 18, K.stone), r(-20, -274, 40, 30, K.rose, 8), p("M-20-40H20L0 0Z", K.sand), p("M-7-14H7L0 0Z", K.ink));
export const gramophone = () => g(r(-80, -44, 160, 44, K.brown, 6), r(-92, -8, 184, 12, K.bark, 4), e(0, -48, 74, 10, K.ink)) + g(l("M50-48Q96-90 40-126", K.gold, 14), p("M52-118Q-20-130-118-236Q-60-300 40-280Q30-190 60-130Z", K.gold), p("M-118-236Q-60-300 40-280Q-10-226-118-236Z", K.orange));
export const pin = (x, y, col = K.red) => c(x, y, 5, col);

// ---- Animals and people

export const whale = (col = K.blue, belly = K.sky) => g(p("M-210-10C-200-110-60-130 60-96C140-74 176-60 214-96Q206-140 172-166Q220-160 240-122Q270-156 312-146Q292-86 246-74C214 20 130 74 10 74C-130 74-212 50-210-10Z", col), p("M-208 4C-190 60-120 76 10 74C90 74 150 46 190 6C100 50-90 50-208 4Z", belly), l("M-150 34Q-90 56-20 56M-120 50Q-80 64-30 66", col, 4), c(-146, -18, 9, K.ink), c(-143, -21, 3, "#fff"), p("M-40 34Q-50 96 0 122Q22 80 6 34Z", col));
export const fish = (a = K.orange, b = K.cream) => g(p("M-80 0Q-20-70 60-16L104-52Q92 0 104 52L60 16Q-20 70-80 0Z", a), p("M-26-38Q-8 0-26 38Q-6 44 10 40Q26 0 10-40Q-8-44-26-38Z", b), c(-50, -8, 7, K.ink), p("M0-44Q20-76 44-62L34-32Z", a));
export const cat = (col = K.ink, eyes = K.gold) => g(l("M52-14Q112-10 100-66T122-112", col, 15), p("M-50 0Q-66-90-22-124L-32-176L-4-158H22L50-176L42-122Q70-90 62 0Z", col), e(-6, -132, 7, 9, eyes), e(28, -132, 7, 9, eyes), e(-6, -132, 2.5, 8, K.ink), e(28, -132, 2.5, 8, K.ink), p("M7-118h9l-4.500 6Z", K.rose));
export const fox = (col = K.coral, w = K.cream) => g(p("M50-10Q150-10 140-96Q120-130 96-120Q110-60 44-46Z", col), p("M140-96Q120-130 96-120Q104-104 100-88Q122-80 140-96Z", w), p("M-50 0Q-54-96-10-110Q60-104 62 0Z", col), p("M-26 0Q-30-60 4-70Q28-60 24 0Z", w)) + g(p("M-62-196L-42-150Q-60-120-2-88Q56-120 38-150L58-196L18-172H-22Z", col), p("M-50-134Q-24-134-2-88Q20-134 46-134Q50-116-2-88Q-54-116-50-134Z", w), c(-22, -140, 6, K.ink), c(18, -140, 6, K.ink), c(-2, -94, 8, K.ink));
export const bear = (col = K.brown, muzzle = K.sand) => g(p("M-90 0Q-104-150-40-170H40Q104-150 90 0Z", col), e(0, -60, 50, 60, muzzle, 'opacity=".5"')) + g(c(-50, -246, 24, col), c(50, -246, 24, col), c(-50, -246, 12, muzzle), c(50, -246, 12, muzzle), e(0, -200, 72, 64, col), e(0, -180, 32, 25, muzzle), c(-28, -212, 6, K.ink), c(28, -212, 6, K.ink), e(0, -192, 11, 8, K.ink));
export const owl = (col = K.brown, eyes) => g(p("M-86 0Q-120-150-70-232L-40-210H40L70-232Q120-150 86 0Z", col), p("M-50 0Q-60-110 0-116Q60-110 50 0Z", K.sand), l("M-26-80q8 12 16 0t16 0t16 0M-30-52q10 12 20 0t20 0t20 0M-26-24q8 12 16 0t16 0t16 0", col, 5)) + (eyes ?? g(c(-36, -164, 34, K.cream), c(36, -164, 34, K.cream), c(-36, -164, 16, K.ink), c(36, -164, 16, K.ink))) + g(p("M-13-142H13L0-112Z", K.orange));
export const bird = (col = K.blue, wing = K.sky) => g(p("M-70 6Q-60-40-20-40Q20-46 40-10L92 18L30 22Q-30 40-56 14L-84 14Z", col)) + g(p("M-20-14Q20-70 74-62Q50-6 4 8Z", wing), c(-46, -12, 5, K.ink));
export const flyer = (col = K.ink) => p("M0 0Q-26-34-64-22Q-34-14-10 12Q0 18 10 12Q34-14 64-22Q26-34 0 0Z", col);
export const snail = (body = K.sand, shell = "") => g(p("M-150 0Q-140-40-130-86Q-140-110-150-124M-130-86", "none", `stroke="${body}" stroke-width="7" stroke-linecap="round"`), l("M-118-90L-104-128", body, 7), c(-151, -126, 8, K.ink), c(-103, -131, 8, K.ink), p("M-160 0Q-160-96-120-96Q-88-94-92-46Q0-30 140 0Z", body)) + shell;
export const spiral = (s, a = K.coral, b = K.wine) => g(c(0, 0, s, a), l(`M${s * 0.05} ${s * 0.05}q${s * 0.2}-${s * 0.2} ${s * 0.32} ${s * 0.05}t-${s * 0.36} ${s * 0.36}t-${s * 0.52}-${s * 0.46}t${s * 0.6}-${s * 0.56}t${s * 0.66} ${s * 0.62}`, b, s * 0.12));
export const elephant = (col = K.grey, ear = K.lilac) => g(p("M-120 0V-80Q-140-190-20-190Q60-190 80-160Q170-190 176-100Q178-40 158 6Q146 14 138 4Q150-40 132-74Q120-70 104-74L106 0H56V-54H-60V0Z", col), l("M-122-120Q-150-90-142-56", col, 8), p("M124-74Q160-54 172-66", "none", `stroke="${K.cream}" stroke-width="11" stroke-linecap="round"`), c(122, -126, 6, K.ink)) + g(p(blob(62, -124, 44, 54, 0.14, 4), ear));
export const octopus = (col = K.rose, s = K.blush) => g([[-150, 90], [-90, 150], [-30, 170], [30, 170], [90, 150], [150, 90]].map(([x, y], i) => l(`M${x * 0.4} 10Q${x * 0.9} ${y * 0.4} ${x} ${y}q${i < 3 ? -34 : 34} 14 ${i < 3 ? -30 : 30}-26`, col, 30))) + g(p("M-80 30Q-116-150 0-156Q116-150 80 30Q0 60-80 30Z", col), c(-32, -40, 20, K.cream), c(32, -40, 20, K.cream), c(-28, -38, 9, K.ink), c(28, -38, 9, K.ink), l("M-16 0Q0 12 16 0", K.wine, 6), c(-46, -96, 9, s), c(-24, -118, 7, s), c(40, -104, 8, s));
export const jelly = (col = K.rose, t = K.blush) => g([-46, -23, 0, 23, 46].map((x, i) => l(`M${x} 0q${i % 2 ? 16 : -16} 34 0 66t0 ${50 + (i % 2) * 30}`, t, 6))) + g(p("M-78 6Q-80-96 0-98Q80-96 78 6Q58-12 39 6Q20-12 0 6Q-20-12-39 6Q-58-12-78 6Z", col), e(-28, -56, 12, 18, "#fff", 'opacity=".35"'));
export const moth = (a = K.gold, b = K.coral) => g(p("M0 0C-30-90-120-90-118-36C-116 6-50 20 0 6C50 20 116 6 118-36C120-90 30-90 0 0Z", a), p("M0 4C-40 20-84 40-66 78C-40 104-8 60 0 20C8 60 40 104 66 78C84 40 40 20 0 4Z", b), c(-74, -40, 15, b), c(74, -40, 15, b), c(-74, -40, 6, K.ink), c(74, -40, 6, K.ink), e(0, 10, 9, 40, K.ink), l("M-3-28Q-10-60-30-70M3-28Q10-60 30-70", K.ink, 4));
export const deer = (col = K.brown, antlers = "") => antlers + g(p("M-90 0V-110Q-110-170-30-172H40Q60-190 66-240Q50-262 40-274Q66-270 80-262L112-270Q108-254 104-246L150-214Q150-196 126-196L108-198Q110-140 84-104V0H66V-86H-60L-72 0Z", col), l("M-92-140q-14-10-12-26", K.cream, 12), c(100, -234, 5, K.ink), c(-40, -140, 7, K.cream), c(-10, -150, 6, K.cream), c(16, -134, 7, K.cream), c(-20, -122, 5, K.cream));
export const horse = (col = K.cream, mane = K.red) => g(p("M-120-90Q-170-80-180-20Q-140-60-112-60Z", mane), p("M-116-60Q-130-130-50-130H30Q60-180 84-226L80-250L104-234Q160-190 164-166Q150-146 130-156L112-168Q104-110 76-72L130-40L118-28L52-50L-50-52L-120 10L-134 0L-84-60L-150-20L-158-32Z", col), p("M100-238Q64-240 44-190Q30-150 16-130Q50-136 66-170T100-238Z", mane), c(116, -198, 5, K.ink));
export const turtle = (skin = K.leaf, shell = K.pine) => g(p("M-150-50Q-206-90-224-44Q-216-14-150-16Z", skin), p("M-100 0Q-130 60-90 70Q-50 50-50 0ZM60 0Q60 60 110 64Q130 30 110-4Z", skin), p("M140-26L186-10L140 0Z", skin), c(-196, -52, 6, K.ink)) + g(p("M-160-20Q-130-130 0-134Q130-130 160-20Q0 26-160-20Z", shell), l("M-70-114L-50-8M0-134V2M70-114L50-8M-140-62Q0-34 140-62", K.leaf, 5));
export const wolf = (col = K.grey, w = K.stone) => g(p("M-60 0Q-80-100-30-150Q-10-200 30-240L24-276L50-262Q86-300 116-330L112-300Q92-250 78-214Q84-120 66 0Z", col), p("M50-262L20-290L30-240Z", col), p("M60 0Q76-100 74-190Q44-150 30-90Q20-40 26 0Z", w), p("M-56-10Q-130-10-140-80Q-100-60-54-50Z", col), l("M66-262q8-8 14-10", K.ink, 5));
export const sheep = (wool = K.white, skin = K.ink) => g(r(-34, -36, 10, 36, skin), r(22, -36, 10, 36, skin), p(blob(0, -66, 62, 42, 0.18, 3, 14), wool), e(-60, -78, 20, 26, skin), c(-66, -82, 4, "#fff"));
export const frog = (col = K.leaf) => g(p("M-80 0Q-130-6-104-50Q-80-70-60-40ZM80 0Q130-6 104-50Q80-70 60-40Z", K.moss), p("M-70 0Q-84-100 0-104Q84-100 70 0Z", col), e(0, -26, 44, 28, K.lime), c(-36, -108, 22, col), c(36, -108, 22, col), c(-36, -110, 12, K.cream), c(36, -110, 12, K.cream), c(-36, -110, 6, K.ink), c(36, -110, 6, K.ink), l("M-34-68Q0-46 34-68", K.moss, 6));
export const mouse = (col = K.grey) => g(l("M40-8Q90-6 96-44", col, 6), p("M-34 0Q-40-60 8-62Q48-56 46 0Z", col), c(-34, -84, 18, col), c(8, -88, 18, col), c(-34, -84, 9, K.blush), c(8, -88, 9, K.blush), p("M-54-46Q-50-84-10-84Q24-80 18-50Q-10-28-54-46Z", col), c(-28, -60, 4, K.ink), c(-55, -46, 5, K.rose));
/** A person: coat, head and a hat. Seen from behind or in front, never a face. */
export const person = (coat = K.red, hat = K.ink, o = {}) => g(l("M-14-20V0M14-20V0", K.ink, 11), o.arm === "up" ? l("M24-104L56-168", coat, 15) : o.arm === "out" ? l("M20-100L72-96", coat, 15) : "", p("M0-128Q-30-124-46-14H46Q30-124 0-128Z", coat), o.scarf ? l("M-16-122H16M12-120Q38-112 44-80", o.scarf, 11) : "", c(0, -146, 23, o.skin ?? K.sand), o.hair ? p("M-26-140Q-32-178 0-176Q32-178 26-140Q28-118 20-116Q22-146 0-154Q-22-146-20-116Q-28-118-26-140Z", o.hair) : p("M-38-152H38L36-160H22L18-192H-18L-22-160H-36Z", hat));
export const hand = (skin = K.sand, sleeve = K.wine) => g(p("M-62 220V80Q-104 40-128-20Q-126-44-102-34L-66 14L-74-110Q-66-134-46-112L-34-20L-26-140Q-10-162 8-140L10-20L28-126Q46-146 60-122L50-8L74-78Q92-94 102-70Q100 40 66 90V220Z", skin)) + g(r(-78, 170, 160, 110, sleeve, 8), r(-78, 170, 160, 20, K.cream, 6));
export const robot = (col = K.aqua) => g(l("M-20-40V0M20-40V0", K.grey, 14), l("M52-116L98-100", K.grey, 13), l("M-52-116L-78-66", K.grey, 13), r(-52, -140, 104, 104, col, 14), r(-30, -118, 60, 40, K.cream, 6), c(-14, -98, 6, K.red), c(8, -98, 6, K.gold), l("M0-208v-26", K.grey, 6), c(0, -238, 9, K.red), r(-42, -210, 84, 62, col, 16), c(-17, -180, 11, K.cream), c(17, -180, 11, K.cream), c(-17, -180, 5, K.ink), c(17, -180, 5, K.ink));
