// Puts a drawing on paper: soft shadows, cut edges, grain. Shared by the cards and the backdrops.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export async function browser() {
  let pw;
  try { pw = require("playwright"); } catch { throw new Error("Playwright is needed to redraw the art: npm i -D playwright"); }
  return pw.chromium.launch();
}

export const sheet = (art, w, h, { grain = 0.55, vignette = 0.42 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
<defs>
<filter id="paper" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="3" dy="7" stdDeviation="6" flood-color="#0d0a24" flood-opacity=".42"/></filter>
<filter id="blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="28"/></filter>
<filter id="cut" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="8"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0.9 0.9 0 0 -.55"/></filter>
<filter id="fibre" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .3" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.2 0 0 -.52"/></filter>
<radialGradient id="vig" cx=".5" cy=".45" r=".8"><stop offset=".6" stop-color="#160f2e" stop-opacity="0"/><stop offset="1" stop-color="#160f2e" stop-opacity="${vignette}"/></radialGradient>
</defs>
<g filter="url(#cut)">${art}</g>
<rect width="100%" height="100%" filter="url(#fibre)" opacity=".35" style="mix-blend-mode:soft-light"/>
<rect width="100%" height="100%" filter="url(#grain)" opacity="${grain}" style="mix-blend-mode:overlay"/>
<rect width="100%" height="100%" fill="url(#vig)"/></svg>`;
