export const SITE = "Halftale";

/** Eight boats, one for each player. The name is read aloud by screen readers. */
export const PLAYER_COLORS = [
  { name: "red", hex: "#e2554c" },
  { name: "yellow", hex: "#f7c04a" },
  { name: "aqua", hex: "#6fcabd" },
  { name: "orange", hex: "#f08a35" },
  { name: "lilac", hex: "#c0a7e6" },
  { name: "green", hex: "#97bd55" },
  { name: "pink", hex: "#f5a3b4" },
  { name: "blue", hex: "#6b9ff0" },
] as const;

export const colorOf = (i: number) => (PLAYER_COLORS[i] ?? PLAYER_COLORS[0]).hex;
