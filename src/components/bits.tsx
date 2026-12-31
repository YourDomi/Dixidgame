"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import titles from "@/game/cards.json";
import { MAX_GIVE, MAX_NAME, WATER_EVERY } from "@/game/types";
import { PLAYER_COLORS, colorOf } from "@/lib/site";

export function Boat({ color, size = 28, label }: { color: number; size?: number; label?: string }) {
  return (
    <svg className="boat" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <path d="M25 3Q43 14 42 31H25Z" fill={colorOf(color)} />
      <path d="M21 9Q8 19 7 31H21Z" fill={colorOf(color)} opacity=".72" />
      <path d="M3 34H45Q42 45 33 45H15Q6 45 3 34Z" fill="#6e4630" />
      {label && <text x="31" y="27" textAnchor="middle" fontSize="14" fontWeight="800" fill="#1d1b3a">{label}</text>}
    </svg>
  );
}

export function CardImage({ card, large = false }: { card: number; large?: boolean }) {
  return (
    // The images are drawn in two sizes when the cards are made, so nothing is resized on the server.
    <img
      className="art"
      src={large ? `/cards/${card}.webp` : `/cards/${card}-s.webp`}
      srcSet={large ? undefined : `/cards/${card}-s.webp 360w, /cards/${card}.webp 800w`}
      sizes={large ? undefined : "(max-width: 700px) 31vw, 220px"}
      width={800}
      height={1200}
      alt={titles[card - 1] ?? "Card"}
      draggable={false}
    />
  );
}

/** A name and a colour: all you need to sit down. */
export function WhoFields({ name, color, taken = [], onName, onColor }: {
  name: string; color: number; taken?: number[]; onName: (v: string) => void; onColor: (v: number) => void;
}) {
  const id = useId();
  return (
    <>
      <div className="field">
        <label htmlFor={id}>Your name</label>
        <input id={id} value={name} maxLength={MAX_NAME} autoComplete="nickname" required onChange={(e) => onName(e.target.value)} />
      </div>
      <fieldset className="colors">
        <legend>Your boat</legend>
        {PLAYER_COLORS.map((c, i) => (
          <label key={c.name} title={taken.includes(i) ? `${c.name}, taken` : c.name}>
            <input type="radio" name={`${id}-c`} checked={color === i} disabled={taken.includes(i)} onChange={() => onColor(i)} />
            <Boat color={i} size={34} />
            <span className="sr">{c.name}</span>
          </label>
        ))}
      </fieldset>
    </>
  );
}

export function Modal({ open, onClose, label, className = "", children }: {
  open: boolean; onClose: () => void; label: string; className?: string; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      className={className}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && children}
    </dialog>
  );
}

/** Asks once more before it does something you cannot take back. */
export function SureButton({ children, sure, onSure, disabled, className = "button quiet" }: {
  children: ReactNode; sure: string; onSure: () => void; disabled?: boolean; className?: string;
}) {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (!asked) return;
    const t = setTimeout(() => setAsked(false), 4000);
    return () => clearTimeout(t);
  }, [asked]);
  return (
    <button
      type="button"
      className={`${className}${asked ? " asked" : ""}`}
      disabled={disabled}
      onClick={() => {
        setAsked(!asked);
        if (asked) onSure();
      }}
    >
      {asked ? sure : children}
    </button>
  );
}

export function Rules({ drinks = false }: { drinks?: boolean }) {
  return (
    <ol className="rules">
      <li><b>One player tells.</b> They pick a card from their hand and give it a clue: a word, a line from a song, a memory.</li>
      <li><b>The others bluff.</b> Everybody else plays the card from their own hand that fits the clue best. With three players, two cards each.</li>
      <li><b>Everybody votes.</b> The cards are shuffled and shown. Which one belongs to the storyteller? You cannot vote for your own.</li>
      <li>
        <b>Points.</b> If some find it but not all, the storyteller and the finders get 3. If everybody or nobody finds it,
        the storyteller gets nothing and the others get 2. Each vote on your own card gives you 1 more.
      </li>
      <li><b>So tell half.</b> Too clear and everybody knows. Too vague and nobody does.</li>
      {drinks && (
        <li>
          <b>And the sips.</b> Voted for the wrong card: 1 sip. Everybody or nobody found it: 2 for the storyteller.
          For each vote on your own card you hand out a sip, {MAX_GIVE} at most. Every {WATER_EVERY} rounds everybody has a glass of water.
          Alcohol-free counts just as much, and nobody has to.
        </li>
      )}
    </ol>
  );
}

export const names = (list: string[]) =>
  list.length < 2 ? (list[0] ?? "") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
