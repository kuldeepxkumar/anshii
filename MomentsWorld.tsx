import { useEffect, useRef, useState } from 'react';
import {
  LEVELS,
  LV_COL,
  MAP_DECORATIONS,
  MOMENTS_IMAGES,
  PTS,
  UNLOCK_ALL_MOMENTS,
} from '../../data/moments';
import { SCENE_IMAGES } from '../../data/universeConfig';
import type { MomentsProgress } from '../../types/universe';
import { buildMapSegmentPath } from '../../utils/matchThree';
import { loadMomentsProgress, saveMomentsProgress } from '../../utils/mediaStorage';
import { CandyMatchGame } from './CandyMatchGame';

interface MomentsWorldProps {
  onClose: () => void;
}

const FLOATING_SWEETS = ['🍬', '🍭', '🍓', '🍒', '💗', '⭐', '🍩', '🧁'];

export function MomentsWorld({ onClose }: MomentsWorldProps) {
  const [progress, setProgress] = useState<MomentsProgress>(() => loadMomentsProgress());
  const [activeLevel, setActiveLevel] = useState<number | null>(null);
  const [gameInstanceKey, setGameInstanceKey] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [shakingIdx, setShakingIdx] = useState<number | null>(null);
  const [firstRender, setFirstRender] = useState(true);
  const [fadingOut, setFadingOut] = useState(false);

  const mapRef = useRef<HTMLDivElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const unlockedCount = UNLOCK_ALL_MOMENTS
    ? LEVELS.length
    : Math.min(LEVELS.length, progress.unlocked);

  let currentLevelIdx = -1;
  for (let i = 0; i < unlockedCount; i++) {
    if (!(progress.stars[i] > 0)) {
      currentLevelIdx = i;
      break;
    }
  }

  useEffect(() => {
    const t1 = window.setTimeout(() => setFirstRender(false), 1800);
    let t2: number | undefined;
    if (currentLevelIdx > 0) {
      t2 = window.setTimeout(() => {
        const nodes = mapRef.current?.querySelectorAll('.node');
        const target = nodes?.[currentLevelIdx] as HTMLElement | undefined;
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 1400);
    }
    return () => {
      window.clearTimeout(t1);
      if (t2) window.clearTimeout(t2);
    };
    // Run only once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) setLightboxIdx(null);
        else if (activeLevel === null) handleLeave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightboxIdx, activeLevel]);

  function showToast(msg: string) {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 1900);
  }

  function handleLeave() {
    setFadingOut(true);
    window.setTimeout(onClose, 600);
  }

  function handleSaveProgress(next: MomentsProgress) {
    setProgress(next);
    saveMomentsProgress(next);
  }

  const totalStars = progress.stars.reduce((a, b) => a + (b || 0), 0);
  const completedCount = LEVELS.filter((_, i) => Number(progress.stars[i]) > 0).length;

  return (
    <div
      className="lv"
      style={{
        transition: fadingOut ? 'opacity .6s' : undefined,
        opacity: fadingOut ? 0 : 1,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Our Moments"
    >
      <img className="lv-bg" src={SCENE_IMAGES.doorsBg} alt="" />
      <div className="lv-veil" />

      {Array.from({ length: 12 }, (_, i) => (
        <span
          key={i}
          className="candy"
          aria-hidden="true"
          style={{
            left: `${2 + ((i * 19) % 90)}%`,
            top: `${4 + ((i * 23) % 88)}%`,
            animationDelay: `${-(i * 0.7)}s`,
            animationDuration: `${5 + (i % 4)}s`,
            fontSize: `${1.15 + (i % 3) * 0.35}rem`,
          }}
        >
          {FLOATING_SWEETS[i % FLOATING_SWEETS.length]}
        </span>
      ))}

      <h2>☾ Our Moments</h2>
      <p className="sub">
        {completedCount} / {LEVELS.length} photos unlocked · ★ {totalStars} / {LEVELS.length * 3}
      </p>

      <div className="moments-gallery">
        {LEVELS.map((_, i) => {
          const unlocked = Number(progress.stars[i]) > 0;
          if (!unlocked) return null;
          return (
            <button
              key={i}
              type="button"
              className="moment-thumb"
              aria-label={`Open moment ${i + 1}`}
              onClick={() => setLightboxIdx(i)}
            >
              <img src={MOMENTS_IMAGES[i]} alt={`Our moment ${i + 1}`} loading="lazy" />
              <span>Moment {i + 1} ♡</span>
            </button>
          );
        })}
      </div>

      <div ref={mapRef} className={`map ${firstRender ? '' : 'still'}`}>
        <svg viewBox="0 0 100 165" aria-hidden="true">
          {PTS.slice(0, -1).map((_, i) => {
            const d = buildMapSegmentPath(PTS, i);
            return (
              <g key={i}>
                <path className="rope-base" d={d} />
                <path className="rope" d={d} />
                {i + 1 < unlockedCount && (
                  <path
                    className="rope-lit"
                    pathLength={1}
                    d={d}
                    style={{ animationDelay: `${(0.9 + i * 0.3).toFixed(2)}s` }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {MAP_DECORATIONS.map(([emoji, x, y], k) => (
          <span
            key={k}
            className="deco"
            aria-hidden="true"
            style={{
              left: `${x}%`,
              top: `${y / 1.65}%`,
              animationDelay: `${-k * 1.3}s`,
            }}
          >
            {emoji}
          </span>
        ))}

        <div className="ribbon" style={{ top: '94%' }}>
          ✦ Moments Lane ✦
        </div>

        {PTS.map(([x, y], i) => {
          const locked = i >= unlockedCount;
          const isCur = i === currentLevelIdx;
          const stars = progress.stars[i] || 0;
          return (
            <button
              key={i}
              type="button"
              className={`node ${isCur ? 'cur' : ''} ${locked ? 'lock' : ''} ${
                shakingIdx === i ? 'shake' : ''
              }`}
              style={
                {
                  left: `${x}%`,
                  top: `${y / 1.65}%`,
                  '--n': LV_COL[i],
                  animationDelay: `${0.3 + i * 0.2}s`,
                } as React.CSSProperties
              }
              aria-label={`Level ${i + 1}`}
              onClick={() => {
                if (locked) {
                  setShakingIdx(null);
                  requestAnimationFrame(() => setShakingIdx(i));
                  showToast('Finish the level before ♡');
                  return;
                }
                window.setTimeout(() => {
                  setGameInstanceKey((k) => k + 1);
                  setActiveLevel(i);
                }, 180);
              }}
            >
              <span>{i + 1}</span>
              {!locked && (
                <em className="st">
                  {[0, 1, 2].map((k) => (
                    <i key={k} className={k < stars ? 'on' : ''}>
                      ★
                    </i>
                  ))}
                </em>
              )}
              {(i === 4 || i === 9) && !isCur && <span className="crown">👑</span>}
              {isCur && <span className="me">♥</span>}
              {locked && <span className="lockb">🔒</span>}
            </button>
          );
        })}
      </div>

      <button type="button" className="leave" onClick={handleLeave}>
        ← Back to the doors
      </button>

      {toastMsg && <div className="tag glass">{toastMsg}</div>}

      {lightboxIdx !== null && (
        <div
          className="moment-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Our moment ${lightboxIdx + 1}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null);
          }}
        >
          <div>
            <img src={MOMENTS_IMAGES[lightboxIdx]} alt={`Our moment ${lightboxIdx + 1}`} />
            <p>Moment {lightboxIdx + 1} ♡</p>
            <button
              type="button"
              className="pill plain"
              onClick={() => setLightboxIdx(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {activeLevel !== null && (
        <CandyMatchGame
          key={`${activeLevel}-${gameInstanceKey}`}
          levelIndex={activeLevel}
          progress={progress}
          onSaveProgress={handleSaveProgress}
          onClose={() => setActiveLevel(null)}
          onSelectLevel={(nextIdx) => {
            setGameInstanceKey((k) => k + 1);
            setActiveLevel(nextIdx);
          }}
        />
      )}
    </div>
  );
}
