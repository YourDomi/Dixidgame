"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Phase } from "@/game/types";
import { PLAYER_COLORS } from "@/lib/site";

const SCENES: Record<Phase, string> = {
  lobby: "harbour", clue: "night", play: "woods", vote: "deep", reveal: "stage", over: "dawn",
};

/** The paper landscape behind the table. Every step has its own, and they fade into each other. */
export function Backdrop({ phase }: { phase: Phase }) {
  const scene = SCENES[phase];
  const [seen, setSeen] = useState([scene]);
  if (!seen.includes(scene)) setSeen([...seen, scene]);
  return (
    <div className="backdrop" aria-hidden="true">
      {seen.map((s) => <div key={s} className={`scene ${s} ${s === scene ? "on" : ""}`} />)}
    </div>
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
            width: 8 + scatter(i, 2) * 9,
            height: 11 + scatter(i, 3) * 12,
            background: i % 5 === 0 ? "var(--gold)" : PLAYER_COLORS[i % PLAYER_COLORS.length]!.hex,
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
      <path d="M4 3H20L17.6 21.5H6.4Z" fill="#fff" stroke="#1d1b3a" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M5.5 9Q9 7 12 9T18.6 9L17.2 20.3H6.8Z" fill="#ef6a4e" />
    </svg>
  );
}

export function Crown() {
  return (
    <svg className="crown" width="54" height="38" viewBox="0 0 54 38" aria-hidden="true">
      <path d="M4 10 15 20 27 3 39 20 50 10 46 35H8Z" fill="#f7c04a" />
      <path d="M8 35 9.2 28H44.8L46 35Z" fill="#d9952a" />
      <circle cx="27" cy="24" r="3" fill="#ef6a4e" />
    </svg>
  );
}

export function Island({ target }: { target: number }) {
  return (
    <svg className="island" width="84" height="66" viewBox="0 0 84 66" aria-hidden="true">
      <path d="M2 66Q10 44 34 42T82 66Z" fill="#e8b765" />
      <path d="M16 66Q26 53 46 51T82 66Z" fill="#c98f45" />
      <path d="M44 48V6" stroke="#fff8e8" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M45.5 6H80L73 16 80 26H45.5Z" fill="#ef6a4e" />
      <text x="59" y="21" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1d1b3a">{target}</text>
    </svg>
  );
}
