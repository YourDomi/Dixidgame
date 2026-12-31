"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CardImage, Modal } from "./bits";

/** One card, as large as the screen allows, with what you can do with it below. */
export function Viewer({ cards, card, onCard, children }: {
  cards: number[]; card: number | null; onCard: (card: number | null) => void; children?: ReactNode;
}) {
  const at = card === null ? -1 : cards.indexOf(card);
  const start = useRef<number | null>(null);
  const step = (by: number) => {
    if (at >= 0 && cards.length > 1) onCard(cards[(at + by + cards.length) % cards.length]!);
  };

  useEffect(() => {
    // Have the neighbours ready, so leafing through your hand never shows a blank card.
    for (const by of [1, -1]) {
      const next = at >= 0 ? cards[(at + by + cards.length) % cards.length] : undefined;
      if (next) new Image().src = `/cards/${next}.webp`;
    }
  }, [at, cards]);

  return (
    <Modal open={at >= 0} onClose={() => onCard(null)} label="Card" className="viewer">
      <div
        className="close-up"
        onKeyDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.key === "ArrowRight") step(1);
          if (e.key === "ArrowLeft") step(-1);
        }}
      >
        <button type="button" className="round close" aria-label="Close" onClick={() => onCard(null)}>×</button>
        <div
          className="big"
          onPointerDown={(e) => (start.current = e.clientX)}
          onPointerUp={(e) => {
            const moved = start.current === null ? 0 : e.clientX - start.current;
            start.current = null;
            if (Math.abs(moved) > 45) step(moved < 0 ? 1 : -1);
          }}
        >
          {cards.length > 1 && <button type="button" className="round prev" aria-label="Previous card" onClick={() => step(-1)}>‹</button>}
          {card !== null && <CardImage key={card} card={card} large />}
          {cards.length > 1 && <button type="button" className="round next" aria-label="Next card" onClick={() => step(1)}>›</button>}
        </div>
        <div className="actions">{children}</div>
      </div>
    </Modal>
  );
}
