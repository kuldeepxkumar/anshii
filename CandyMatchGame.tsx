import { useCallback, useEffect, useRef, useState } from 'react';
import { CANDY, LEVELS, MOMENTS_IMAGES } from '../../data/moments';
import type { MomentsProgress } from '../../types/universe';
import {
  allMomentsComplete,
  computeScoreGain,
  computeStars,
  findHintOnGrid,
  findMatchesOnGrid,
} from '../../utils/matchThree';

interface TileNode {
  id: number;
  type: number;
  r: number;
  c: number;
  popping?: boolean;
  shuffling?: boolean;
  delayMs?: number;
  enterFromRow?: number;
}

interface FloatingScore {
  id: number;
  leftPct: number;
  topPct: number;
  text: string;
}

interface SparkParticle {
  id: number;
  x: number;
  y: number;
  bx: string;
  by: string;
  color: string;
  symbol: string;
}

interface CandyMatchGameProps {
  levelIndex: number;
  progress: MomentsProgress;
  onSaveProgress: (next: MomentsProgress) => void;
  onClose: () => void;
  onSelectLevel: (nextIndex: number) => void;
}

function buildInitialGrid(n: number, types: number): number[][] {
  const grid: number[][] = Array.from({ length: n }, () => Array(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let t = 0;
      let k = 0;
      do {
        t = Math.floor(Math.random() * types);
        k++;
      } while (
        k < 30 &&
        ((c >= 2 && grid[r][c - 1] === t && grid[r][c - 2] === t) ||
          (r >= 2 && grid[r - 1][c] === t && grid[r - 2][c] === t))
      );
      grid[r][c] = t;
    }
  }
  if (!findHintOnGrid(grid)) {
    // Ensure a valid starting move exists
    for (let attempt = 0; attempt < 100 && !findHintOnGrid(grid); attempt++) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          let t = 0;
          let k = 0;
          do {
            t = Math.floor(Math.random() * types);
            k++;
          } while (
            k < 30 &&
            ((c >= 2 && grid[r][c - 1] === t && grid[r][c - 2] === t) ||
              (r >= 2 && grid[r - 1][c] === t && grid[r - 2][c] === t))
          );
          grid[r][c] = t;
        }
      }
    }
  }
  return grid;
}

export function CandyMatchGame({
  levelIndex,
  progress,
  onSaveProgress,
  onClose,
  onSelectLevel,
}: CandyMatchGameProps) {
  const level = LEVELS[levelIndex];
  const N = level.n;
  const T = level.types;
  const goal = level.goal;

  const tileIdRef = useRef(1);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const busyRef = useRef(true);
  const overRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ tile: TileNode; x: number; y: number } | null>(null);

  const [tiles, setTiles] = useState<TileNode[]>(() => {
    const init = buildInitialGrid(N, T);
    const list: TileNode[] = [];
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        list.push({
          id: tileIdRef.current++,
          type: init[r][c],
          r,
          c,
          enterFromRow: -N - 2,
          delayMs: c * 55 + (N - r) * 25,
        });
      }
    }
    return list;
  });

  const tilesRef = useRef<TileNode[]>(tiles);
  tilesRef.current = tiles;

  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(level.moves);
  const [collected, setCollected] = useState<number[]>(() => Array(6).fill(0));
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [hintIds, setHintIds] = useState<number[]>([]);
  const [floats, setFloats] = useState<FloatingScore[]>([]);
  const [sparks, setSparks] = useState<SparkParticle[]>([]);
  const [endState, setEndState] = useState<{ win: boolean; stars: number } | null>(null);

  const scoreRef = useRef(0);
  const movesRef = useRef(level.moves);
  const collectedRef = useRef<number[]>(Array(6).fill(0));

  const spawnSparks = useCallback((x: number, y: number, cols: string[], n = 8, dist = 70) => {
    const batch: SparkParticle[] = Array.from({ length: n }, (_, k) => {
      const a = (k / n) * 6.283 + Math.random();
      return {
        id: tileIdRef.current++,
        x,
        y,
        bx: `${Math.cos(a) * dist}px`,
        by: `${Math.sin(a) * dist}px`,
        color: cols[k % cols.length],
        symbol: ['✦', '♥', '★'][k % 3],
      };
    });
    setSparks((prev) => [...prev, ...batch]);
    window.setTimeout(() => {
      if (!mountedRef.current) return;
      const ids = new Set(batch.map((b) => b.id));
      setSparks((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 1300);
  }, []);

  const toTypeGrid = useCallback(
    (list: TileNode[]): Array<Array<number | null>> => {
      const g: Array<Array<number | null>> = Array.from({ length: N }, () => Array(N).fill(null));
      for (const t of list) {
        if (t.r >= 0 && t.r < N && t.c >= 0 && t.c < N) {
          g[t.r][t.c] = t.type;
        }
      }
      return g;
    },
    [N]
  );

  const clearHint = useCallback(() => {
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintIds([]);
  }, []);

  const armHint = useCallback(() => {
    clearHint();
    hintTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current || overRef.current || busyRef.current) return;
      const g = toTypeGrid(tilesRef.current);
      const hint = findHintOnGrid(g);
      if (hint) {
        const ids = hint
          .map((coord) => tilesRef.current.find((t) => t.r === coord.r && t.c === coord.c)?.id)
          .filter((id): id is number => id !== undefined);
        setHintIds(ids);
      }
    }, 5000);
  }, [clearHint, toTypeGrid]);

  // Initial entrance drop
  useEffect(() => {
    mountedRef.current = true;
    const raf = requestAnimationFrame(() => {
      setTiles((prev) => prev.map((t) => ({ ...t, enterFromRow: undefined })));
    });
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setTiles((prev) => prev.map((t) => ({ ...t, delayMs: undefined })));
      busyRef.current = false;
      armHint();
    }, 1200);

    return () => {
      mountedRef.current = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      clearHint();
    };
  }, [armHint, clearHint]);

  const wait = (ms: number) =>
    new Promise<void>((resolve, reject) => {
      window.setTimeout(() => {
        if (!mountedRef.current) reject(new Error('closed'));
        else resolve();
      }, ms);
    });

  const progressNow = () =>
    goal.kind === 'score' ? scoreRef.current : collectedRef.current[goal.t ?? 0] || 0;

  function finish(win: boolean) {
    overRef.current = true;
    clearHint();
    const stars = computeStars(win, movesRef.current, level.moves);
    if (win) {
      const nextStars = progress.stars.slice();
      nextStars[levelIndex] = Math.max(nextStars[levelIndex] || 0, stars);
      const nextProgress: MomentsProgress = {
        stars: nextStars,
        unlocked: Math.max(progress.unlocked, Math.min(LEVELS.length, levelIndex + 2)),
      };
      onSaveProgress(nextProgress);
      for (let k = 0; k < 5; k++) {
        window.setTimeout(() => {
          if (!mountedRef.current) return;
          spawnSparks(
            (0.2 + Math.random() * 0.6) * window.innerWidth,
            (0.2 + Math.random() * 0.4) * window.innerHeight,
            ['#ff7fc4', '#ffd34d', '#9be7ff'],
            10,
            120
          );
        }, k * 220);
      }
    }
    setEndState({ win, stars });
  }

  async function resolveMatches(workingTiles: TileNode[]): Promise<TileNode[]> {
    let list = workingTiles;
    let combo = 0;

    for (;;) {
      const g = toTypeGrid(list);
      const matchedCoords = findMatchesOnGrid(g);
      if (!matchedCoords.length) break;

      combo++;
      const gain = computeScoreGain(matchedCoords.length, combo);
      scoreRef.current += gain;
      setScore(scoreRef.current);

      const matchedSet = new Set(matchedCoords.map((m) => `${m.r}:${m.c}`));
      const matchedTiles = list.filter((t) => matchedSet.has(`${t.r}:${t.c}`));

      const nextCollected = collectedRef.current.slice();
      matchedTiles.forEach((t) => {
        nextCollected[t.type] = (nextCollected[t.type] || 0) + 1;
      });
      collectedRef.current = nextCollected;
      setCollected(nextCollected);

      // Sparks & floating score
      let sr = 0;
      let sc = 0;
      const boardRect = boardRef.current?.getBoundingClientRect();
      matchedTiles.forEach((t) => {
        sr += t.r;
        sc += t.c;
        if (boardRect) {
          const cx = boardRect.left + ((t.c + 0.5) / N) * boardRect.width;
          const cy = boardRect.top + ((t.r + 0.5) / N) * boardRect.height;
          spawnSparks(cx, cy, [CANDY[t.type].c, '#fff'], 3, 38);
        }
      });

      const floatId = tileIdRef.current++;
      setFloats((prev) => [
        ...prev,
        {
          id: floatId,
          leftPct: ((sc / matchedTiles.length + 0.5) / N) * 100,
          topPct: ((sr / matchedTiles.length + 0.5) / N) * 100,
          text: `${combo > 1 ? 'Sweet! ' : ''}+${gain}`,
        },
      ]);
      window.setTimeout(() => {
        if (!mountedRef.current) return;
        setFloats((prev) => prev.filter((f) => f.id !== floatId));
      }, 1000);

      // Animate pop
      list = list.map((t) => (matchedSet.has(`${t.r}:${t.c}`) ? { ...t, popping: true } : t));
      setTiles(list);
      await wait(300);

      // Collapse columns & spawn new tiles above
      const remaining = list.filter((t) => !t.popping);
      const nextList: TileNode[] = [];
      const newTiles: TileNode[] = [];

      for (let c = 0; c < N; c++) {
        const colTiles = remaining.filter((t) => t.c === c).sort((a, b) => b.r - a.r);
        let writeRow = N - 1;
        for (const t of colTiles) {
          nextList.push({ ...t, r: writeRow });
          writeRow--;
        }
        const missing = writeRow + 1;
        for (let r = writeRow; r >= 0; r--) {
          newTiles.push({
            id: tileIdRef.current++,
            type: Math.floor(Math.random() * T),
            r,
            c,
            enterFromRow: r - missing - 1,
          });
        }
      }

      list = [...nextList, ...newTiles];
      setTiles(list);

      await wait(30);
      list = list.map((t) => (t.enterFromRow !== undefined ? { ...t, enterFromRow: undefined } : t));
      setTiles(list);
      await wait(380);
    }

    return list;
  }

  async function tryMove(r1: number, c1: number, r2: number, c2: number) {
    if (busyRef.current || overRef.current || !mountedRef.current) return;
    busyRef.current = true;
    clearHint();
    setSelectedId(null);

    try {
      let currentList = tilesRef.current.map((t) => {
        if (t.r === r1 && t.c === c1) return { ...t, r: r2, c: c2 };
        if (t.r === r2 && t.c === c2) return { ...t, r: r1, c: c1 };
        return t;
      });
      setTiles(currentList);
      await wait(260);

      if (findMatchesOnGrid(toTypeGrid(currentList)).length === 0) {
        currentList = currentList.map((t) => {
          if (t.r === r2 && t.c === c2) return { ...t, r: r1, c: c1 };
          if (t.r === r1 && t.c === c1) return { ...t, r: r2, c: c2 };
          return t;
        });
        setTiles(currentList);
        await wait(260);
        busyRef.current = false;
        armHint();
        return;
      }

      movesRef.current -= 1;
      setMoves(movesRef.current);

      currentList = await resolveMatches(currentList);

      if (progressNow() >= goal.v) {
        finish(true);
        return;
      }
      if (movesRef.current <= 0) {
        finish(false);
        return;
      }

      if (!findHintOnGrid(toTypeGrid(currentList))) {
        const freshGrid = buildInitialGrid(N, T);
        currentList = currentList.map((t) => ({
          ...t,
          type: freshGrid[t.r][t.c],
          shuffling: true,
        }));
        setTiles(currentList);
        await wait(700);
        currentList = currentList.map((t) => ({ ...t, shuffling: false }));
        setTiles(currentList);
      }

      busyRef.current = false;
      armHint();
    } catch (e) {
      if ((e as Error).message !== 'closed') throw e;
    }
  }

  const adj = (a: TileNode, b: TileNode) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  const currentVal = progressNow();
  const hasNext = levelIndex + 1 < LEVELS.length;
  const completedCount = LEVELS.filter((_, i) => Number(progress.stars[i]) > 0).length;
  const isAllComplete = allMomentsComplete(progress, LEVELS);

  return (
    <div className="gm" role="dialog" aria-modal="true" aria-label={`Level ${levelIndex + 1}`}>
      <div className="gm-box">
        <div className="gm-top">
          <button type="button" className="gm-x" aria-label="Back to map" onClick={onClose}>
            ✕
          </button>
          <div className="gm-title">Level {levelIndex + 1}</div>
          <div className="gm-moves">
            <b>{moves}</b>
            <i>moves</i>
          </div>
        </div>

        <div className="gm-goal glass">
          <div>
            {goal.kind === 'score' ? (
              <>
                Reach <b>{goal.v}</b> points
              </>
            ) : (
              <>
                Collect <b>{goal.v}</b>{' '}
                <span
                  className="mini"
                  style={
                    {
                      '--c': CANDY[goal.t ?? 0].c,
                      '--d': CANDY[goal.t ?? 0].d,
                    } as React.CSSProperties
                  }
                >
                  {CANDY[goal.t ?? 0].s}
                </span>
              </>
            )}
          </div>
          <div className="gm-count">
            {Math.min(currentVal, goal.v)} / {goal.v}
          </div>
          <div className="bar">
            <i style={{ width: `${Math.min(100, (currentVal / goal.v) * 100)}%` }} />
          </div>
        </div>

        <div
          ref={boardRef}
          className="board"
          style={{ '--n': N } as React.CSSProperties}
          onPointerMove={(e) => {
            const st = dragStartRef.current;
            if (!st || busyRef.current || overRef.current) return;
            const dx = e.clientX - st.x;
            const dy = e.clientY - st.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
            dragStartRef.current = null;
            const dr = Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) : 0;
            const dc = dr ? 0 : Math.sign(dx);
            const r2 = st.tile.r + dr;
            const c2 = st.tile.c + dc;
            if (r2 < 0 || c2 < 0 || r2 >= N || c2 >= N) {
              setSelectedId(null);
              armHint();
              return;
            }
            void tryMove(st.tile.r, st.tile.c, r2, c2);
          }}
          onPointerUp={() => {
            dragStartRef.current = null;
          }}
          onPointerCancel={() => {
            dragStartRef.current = null;
          }}
        >
          <div className="cells">
            {tiles.map((t) => {
              const candy = CANDY[t.type];
              const row = t.enterFromRow !== undefined ? t.enterFromRow : t.r;
              const isSelected = selectedId === t.id;
              const isHint = hintIds.includes(t.id);
              return (
                <div
                  key={t.id}
                  className="tile"
                  style={{
                    transform: `translate(${t.c * 100}%, ${row * 100}%)`,
                    transitionDuration: t.enterFromRow !== undefined ? '0s' : undefined,
                    transitionDelay: t.delayMs ? `${t.delayMs}ms` : undefined,
                  }}
                  onPointerDown={(e) => {
                    if (busyRef.current || overRef.current) return;
                    clearHint();
                    const prevSelected = tiles.find((item) => item.id === selectedId);
                    if (prevSelected && prevSelected.id !== t.id && adj(prevSelected, t)) {
                      dragStartRef.current = null;
                      void tryMove(prevSelected.r, prevSelected.c, t.r, t.c);
                      return;
                    }
                    if (selectedId === t.id) {
                      setSelectedId(null);
                      dragStartRef.current = null;
                      return;
                    }
                    setSelectedId(t.id);
                    dragStartRef.current = { tile: t, x: e.clientX, y: e.clientY };
                  }}
                >
                  <span
                    className={`gem ${t.popping ? 'pop' : ''} ${isSelected ? 'sel' : ''} ${
                      isHint ? 'hint' : ''
                    } ${t.shuffling ? 'shuf' : ''}`}
                    style={{ '--c': candy.c, '--d': candy.d } as React.CSSProperties}
                  >
                    {candy.s}
                  </span>
                </div>
              );
            })}

            {floats.map((fl) => (
              <div
                key={fl.id}
                className="fl"
                style={{ left: `${fl.leftPct}%`, top: `${fl.topPct}%` }}
              >
                {fl.text}
              </div>
            ))}
          </div>
        </div>

        <p className="gm-tip">Swap two neighbouring sweets to line up 3 or more ♡</p>

        {endState && (
          <div className={`gm-end ${endState.win ? 'has-photo' : ''}`}>
            <div>
              {endState.win ? (
                <>
                  <h3>Level Complete!</h3>
                  <div className="big-stars">
                    {[0, 1, 2].map((k) => (
                      <i
                        key={k}
                        className={k < endState.stars ? 'on' : ''}
                        style={{ animationDelay: `${0.15 + k * 0.18}s` }}
                      >
                        ★
                      </i>
                    ))}
                  </div>
                  <p>
                    {isAllComplete
                      ? 'Every moment is unlocked — our gallery is complete ♡'
                      : `${completedCount} of ${LEVELS.length} moments unlocked ♡`}
                  </p>
                  <div className="win-photo">
                    <img
                      src={MOMENTS_IMAGES[levelIndex]}
                      alt={`Our moment ${levelIndex + 1}`}
                    />
                  </div>
                  <div className="row">
                    {hasNext && (
                      <button
                        type="button"
                        className="pill next"
                        onClick={() => onSelectLevel(levelIndex + 1)}
                      >
                        Next level
                      </button>
                    )}
                    <button
                      type="button"
                      className="pill plain level-map"
                      onClick={onClose}
                    >
                      {isAllComplete ? 'See our moments ♡' : 'Level map'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3>So close ♡</h3>
                  <p>No moves left — try once more, my love.</p>
                  <div className="row">
                    <button
                      type="button"
                      className="pill again"
                      onClick={() => onSelectLevel(levelIndex)}
                    >
                      Try again
                    </button>
                    <button type="button" className="pill plain level-map" onClick={onClose}>
                      Level map
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {sparks.map((sp) => (
        <span
          key={sp.id}
          className="fxp"
          style={
            {
              left: `${sp.x}px`,
              top: `${sp.y}px`,
              color: sp.color,
              '--bx': sp.bx,
              '--by': sp.by,
            } as React.CSSProperties
          }
        >
          {sp.symbol}
        </span>
      ))}
    </div>
  );
}
