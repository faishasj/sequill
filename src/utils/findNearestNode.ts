export type Direction = "up" | "down" | "left" | "right";

export interface NodePoint {
  id: string;
  x: number;
  y: number;
}

const UNIT: Record<Direction, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** Sideways drift costs this much more than distance along the direction. */
const DRIFT_PENALTY = 2;

/** Nearest node within a ~63° cone, favouring alignment with the direction. */
export const findNearestNode = (
  from: NodePoint,
  candidates: NodePoint[],
  direction: Direction,
): string | null => {
  const unit = UNIT[direction];
  let best: { id: string; score: number } | null = null;

  for (const candidate of candidates) {
    if (candidate.id === from.id) continue;
    const dx = candidate.x - from.x;
    const dy = candidate.y - from.y;
    const along = dx * unit.x + dy * unit.y;
    const drift = Math.abs(dx * unit.y - dy * unit.x);
    if (along <= 0 || drift > along * 2) continue;

    const score = along + drift * DRIFT_PENALTY;
    if (!best || score < best.score) best = { id: candidate.id, score };
  }

  return best?.id ?? null;
};
