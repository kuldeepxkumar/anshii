import type { LevelConfig, MomentsProgress } from '../types/universe';

export interface CellCoord {
  r: number;
  c: number;
}

export function findMatchesOnGrid(grid: Array<Array<number | null>>): CellCoord[] {
  const n = grid.length;
  const matched = new Set<string>();

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; ) {
      let k = c;
      const a = grid[r][c];
      while (a !== null && k + 1 < n && grid[r][k + 1] === a) {
        k++;
      }
      if (a !== null && k - c >= 2) {
        for (let x = c; x <= k; x++) matched.add(`${r}:${x}`);
      }
      c = k + 1;
    }
  }

  for (let c = 0; c < n; c++) {
    for (let r = 0; r < n; ) {
      let k = r;
      const a = grid[r][c];
      while (a !== null && k + 1 < n && grid[k + 1][c] === a) {
        k++;
      }
      if (a !== null && k - r >= 2) {
        for (let x = r; x <= k; x++) matched.add(`${x}:${c}`);
      }
      r = k + 1;
    }
  }

  return Array.from(matched).map((key) => {
    const [r, c] = key.split(':').map(Number);
    return { r, c };
  });
}

export function findHintOnGrid(grid: Array<Array<number | null>>): [CellCoord, CellCoord] | null {
  const n = grid.length;
  const copy = grid.map((row) => row.slice());

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
      ]) {
        const r2 = r + dr;
        const c2 = c + dc;
        if (r2 >= n || c2 >= n) continue;
        const tmp = copy[r][c];
        copy[r][c] = copy[r2][c2];
        copy[r2][c2] = tmp;
        const hasMatch = findMatchesOnGrid(copy).length > 0;
        copy[r2][c2] = copy[r][c];
        copy[r][c] = tmp;
        if (hasMatch) {
          return [
            { r, c },
            { r: r2, c: c2 },
          ];
        }
      }
    }
  }

  return null;
}

export function computeScoreGain(matchCount: number, combo: number): number {
  return (
    matchCount * 10 +
    (matchCount > 3 ? (matchCount - 3) * 10 : 0) +
    (combo > 1 ? (combo - 1) * 20 : 0)
  );
}

export function computeStars(win: boolean, movesRemaining: number, totalMoves: number): number {
  if (!win) return 0;
  const ratio = movesRemaining / totalMoves;
  return ratio >= 0.4 ? 3 : ratio >= 0.2 ? 2 : 1;
}

export function allMomentsComplete(progress: MomentsProgress, levels: LevelConfig[]): boolean {
  return levels.every((_, i) => Number(progress.stars[i]) > 0);
}

export function buildMapSegmentPath(pts: Array<[number, number]>, index: number): string {
  const p0 = pts[Math.max(0, index - 1)];
  const p1 = pts[index];
  const p2 = pts[index + 1];
  const p3 = pts[Math.min(pts.length - 1, index + 2)];
  const c1: [number, number] = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
  const c2: [number, number] = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
  return `M${p1[0]} ${p1[1]} C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
}
