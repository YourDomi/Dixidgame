"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Phase } from "@/game/types";

const SCENES: Record<Phase, string> = {
  lobby: "harbour", clue: "night", play: "woods", vote: "deep", reveal: "stage", over: "dawn",
};

const FADE = 1300;
const fileOf = (scene: string) => `/table/${scene}${matchMedia("(orientation: portrait)").matches ? "-tall" : ""}.webp`;
const ready = async (scene: string) => {
  const img = new Image();
  img.src = fileOf(scene);
  await img.decode().catch(() => {});
};

/**
 * The paper landscape behind the table. Every step has its own, and they fade into each other.
 * It stands still and has no filters: anything that moves here has the whole screen drawn again.
 */
export function Backdrop({ phase }: { phase: Phase }) {
  const scene = SCENES[phase];
  // The last one is on top. The one below it goes when the fade is over.
  const [shown, setShown] = useState([scene]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void ready(scene).then(() => {
      if (stopped) return;
      setShown((s) => (s.at(-1) === scene ? s : [...s.filter((x) => x !== scene).slice(-1), scene]));
      timer = setTimeout(() => setShown([scene]), FADE + 100);
    });
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [scene]);
  return (
    <div className="backdrop" aria-hidden="true">
      {shown.map((s, i) => <div key={s} className={`scene ${s} ${i ? "in" : ""}`} />)}
    </div>
  );
}

/** Fetches the other landscapes while nobody is waiting for them. */
export function usePreloadedScenes() {
  useEffect(() => {
    const t = setTimeout(async () => {
      for (const s of Object.values(SCENES)) await ready(s);
    }, 1500);
    return () => clearTimeout(t);
  }, []);
}

/** Drawn once and then only slid along, which costs the browser next to nothing. */
export function Wave({ kind, length }: { kind: "far" | "mid" | "near"; length: number }) {
  return (
    <svg className={`wave ${kind}`} style={{ "--len": `${length}px` } as CSSProperties} aria-hidden="true">
      <pattern id={`wave-${kind}`} width={length} height="90" patternUnits="userSpaceOnUse">
        <path transform={`scale(${length / 120} 1)`} d="M0 14Q15 -4 30 10Q34 14 44 12Q60 2 74 11Q80 15 90 12Q106 4 120 14V90H0Z" fill="currentColor" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#wave-${kind})`} />
    </svg>
  );
}

/** Same bits on every screen and in every render: a fixed scatter, no randomness. */
const scatter = (i: number, salt: number) => ((i * 7919 + salt * 104729) % 997) / 997;

export function Confetti() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setGone(true), 14_000);
    return () => clearTimeout(t);
  }, []);
  if (gone) return null;
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 70 }, (_, i) => (
        <i
          key={i}
          style={{
            left: `${scatter(i, 1) * 100}%`,
            width: 5 + scatter(i, 2) * 6,
            height: 9 + scatter(i, 3) * 11,
            background: ["#f4e0b0", "#dcb878", "#b98842", "#f8f2e5"][i % 4],
            animationDelay: `${scatter(i, 4) * 5}s`,
            animationDuration: `${4 + scatter(i, 5) * 4}s`,
            "--drift": `${(scatter(i, 6) - .5) * 180}px`,
            "--turn": `${360 + scatter(i, 7) * 900}deg`,
          } as CSSProperties}
        />
      ))}
    </div>
  );
}

export function Glass({ size = 22 }: { size?: number }) {
  return (
    <svg className="glass" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.3 7.5H17.7Q17.6 13.2 12 13.2T6.3 7.5Z" fill="#862a3c" />
      <path d="M6.7 2.5H17.3Q19 13.8 12 13.8T6.7 2.5ZM12 14V21M8 21.5H16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Crown() {
  return (
    <svg className="crown" width="54" height="38" viewBox="0 0 54 38" aria-hidden="true">
      <path d="M4 10 15 20 27 3 39 20 50 10 46 35H8Z" fill="#ecd092" />
      <path d="M8 35 9.2 28H44.8L46 35Z" fill="#b98842" />
      <circle cx="27" cy="24" r="3" fill="#862a3c" />
    </svg>
  );
}

export function Island({ target }: { target: number }) {
  return (
    <svg className="island" width="84" height="66" viewBox="0 0 84 66" aria-hidden="true">
      <path d="M2 66Q10 44 34 42T82 66Z" fill="#c9a05c" />
      <path d="M16 66Q26 53 46 51T82 66Z" fill="#9c7438" />
      <path d="M44 48V6" stroke="#f3ead7" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M45.5 6H80L73 16 80 26H45.5Z" fill="#dcb878" />
      <text x="59" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1d1b3a">{target}</text>
    </svg>
  );
}
