import { useEffect, useRef } from 'react';
import type { ForeverView } from '../../types/forever';

interface GardenInteractiveFxProps {
  view: ForeverView;
  imageSrc: string;
  onTreeClick: () => void;
  onDiaryClick: () => void;
}

const IMAGE_WIDTH = 1792;
const IMAGE_HEIGHT = 1008;

const TREE_ZONE: ReadonlyArray<[number, number]> = [
  [0, 0],
  [1240, 0],
  [1240, 130],
  [1090, 350],
  [900, 440],
  [620, 480],
  [520, 560],
  [575, 790],
  [240, 800],
  [285, 560],
  [200, 430],
  [0, 480],
];

const DIARY_POLYGON: ReadonlyArray<[number, number]> = [
  [1030, 535],
  [1040, 508],
  [1058, 502],
  [1355, 507],
  [1367, 522],
  [1472, 850],
  [1466, 893],
  [1120, 896],
  [1090, 858],
  [1076, 800],
];

const DIARY_ORIGIN: [number, number] = [1285, 894];
const TREE_PIVOT: [number, number] = [400, 800];
const CANOPY = { cx: 470, cy: 150, rx: 900, ry: 440 };

const LANTERNS = [
  { x: 197, y: 290, r: 150, zone: [140, 195, 115, 175] as const },
  { x: 805, y: 290, r: 160, zone: [748, 145, 115, 230] as const },
  { x: 810, y: 785, r: 185, zone: [745, 655, 130, 215] as const },
];

const BLOSSOM_SPAWN_REGIONS: ReadonlyArray<[number, number, number, number, number]> = [
  [0, 0, 1000, 330, 5],
  [600, 150, 480, 290, 2.2],
  [0, 300, 190, 170, 0.6],
  [900, 0, 340, 160, 1],
];

interface PetalParticle {
  x: number;
  y: number;
  z: number;
  size: number;
  vx: number;
  vy: number;
  fall: number;
  rot: number;
  vr: number;
  flip: number;
  vf: number;
  ph: number;
  fq: number;
  amp: number;
  age: number;
  life: number;
  state: 0 | 1;
  rest: number;
  ground: number;
  sp: HTMLCanvasElement;
  a: number;
}

function createPetalSprites(): HTMLCanvasElement[] {
  const tones = [
    ['#ffe4ec', '#ffa3c1', '#f56a9a'],
    ['#ffd3e1', '#ff8db3', '#e8527f'],
    ['#ffeef3', '#ffb8cf', '#fb82aa'],
    ['#ffc6d9', '#fb78a4', '#d94676'],
    ['#ffe6e0', '#ffb0bd', '#f77d94'],
  ];
  return tones.map((t) => {
    const canvas = document.createElement('canvas');
    canvas.width = 72;
    canvas.height = 72;
    const g = canvas.getContext('2d');
    if (!g) return canvas;
    g.translate(36, 36);
    const grd = g.createLinearGradient(0, 26, 0, -28);
    grd.addColorStop(0, t[2]);
    grd.addColorStop(0.45, t[1]);
    grd.addColorStop(1, t[0]);
    g.beginPath();
    g.moveTo(0, 27);
    g.bezierCurveTo(-21, 14, -23, -14, -8, -27);
    g.quadraticCurveTo(-3, -24, 0, -19);
    g.quadraticCurveTo(3, -24, 8, -27);
    g.bezierCurveTo(23, -14, 21, 14, 0, 27);
    g.closePath();
    g.fillStyle = grd;
    g.fill();

    g.globalAlpha = 0.35;
    g.strokeStyle = t[2];
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 24);
    g.quadraticCurveTo(2, 2, 0, -17);
    g.stroke();

    g.globalAlpha = 0.28;
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(-7, -6, 5, 12, 0.35, 0, Math.PI * 2);
    g.fill();
    return canvas;
  });
}

export function GardenInteractiveFx({
  view,
  imageSrc,
  onTreeClick,
  onDiaryClick,
}: GardenInteractiveFxProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canopyRef = useRef<HTMLImageElement>(null);
  const diaryWrapRef = useRef<HTMLDivElement>(null);
  const diaryRef = useRef<HTMLImageElement>(null);
  const glowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const treeZoneRef = useRef<HTMLDivElement>(null);
  const diaryZoneRef = useRef<HTMLDivElement>(null);
  const lanternZoneRefs = useRef<Array<HTMLDivElement | null>>([]);

  const onTreeRef = useRef(onTreeClick);
  const onDiaryRef = useRef(onDiaryClick);
  onTreeRef.current = onTreeClick;
  onDiaryRef.current = onDiaryClick;

  useEffect(() => {
    if (view !== 'garden') return;
    const reduceQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (reduceQuery?.matches) return;

    const root = rootRef.current;
    const scene = root?.parentElement;
    const photo = scene?.querySelector<HTMLImageElement>('img.natural-photo:not(.ofg-clone)');
    const canopy = canopyRef.current;
    const diaryWrap = diaryWrapRef.current;
    const diary = diaryRef.current;
    const canvas = canvasRef.current;
    const zTree = treeZoneRef.current;
    const zDiary = diaryZoneRef.current;
    if (!root || !scene || !photo || !canopy || !diaryWrap || !diary || !canvas || !zTree || !zDiary) {
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sprites = createPetalSprites();
    const petals: PetalParticle[] = [];
    const hov = { tree: 0, diary: 0, lantern: [0, 0, 0] };
    const cur = { tree: 0, diary: 0, lantern: [0, 0, 0] };
    const hold: Record<string, number> = {};
    const mouse = { x: -9999, y: -9999, t: 0 };
    const map = { s: 1, ox: 0, oy: 0, W: 0, H: 0, left: 0, top: 0 };

    let dpr = 1;
    let want = 24;
    let warm = false;
    let diaryVisible = false;
    let last = performance.now();
    let time = 0;
    let gust = 0;
    let lastBurst = 0;
    let raf = 0;

    const px = (p: readonly [number, number]): [number, number] => [
      map.ox + p[0] * map.s,
      map.oy + p[1] * map.s,
    ];
    const poly = (pts: ReadonlyArray<readonly [number, number]>): string =>
      `polygon(${pts
        .map((p) => {
          const q = px(p);
          return `${q[0].toFixed(1)}px ${q[1].toFixed(1)}px`;
        })
        .join(',')})`;

    const layout = () => {
      const rect = scene.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const W = rect.width;
      const H = rect.height;
      const s = Math.max(W / IMAGE_WIDTH, H / IMAGE_HEIGHT);
      const op = (getComputedStyle(photo).objectPosition || '50% 50%').split(' ');
      const fxpRaw = parseFloat(op[0]);
      const fypRaw = parseFloat(op[1]);
      const fxp = Number.isNaN(fxpRaw) ? 0.5 : fxpRaw / 100;
      const fyp = Number.isNaN(fypRaw) ? 0.5 : fypRaw / 100;

      map.s = s;
      map.ox = (W - IMAGE_WIDTH * s) * fxp;
      map.oy = (H - IMAGE_HEIGHT * s) * fyp;
      map.W = W;
      map.H = H;
      map.left = rect.left;
      map.top = rect.top;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.round(W * dpr);
      const ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }

      const canopyCenter = px([CANOPY.cx, CANOPY.cy]);
      const mask = `radial-gradient(ellipse ${(CANOPY.rx * s).toFixed(1)}px ${(CANOPY.ry * s).toFixed(
        1
      )}px at ${canopyCenter[0].toFixed(1)}px ${canopyCenter[1].toFixed(1)}px,#000 60%,transparent 100%)`;
      canopy.style.webkitMaskImage = mask;
      canopy.style.maskImage = mask;

      const pivot = px(TREE_PIVOT);
      canopy.style.transformOrigin = `${pivot[0].toFixed(1)}px ${pivot[1].toFixed(1)}px`;

      const diaryClip = poly(DIARY_POLYGON);
      diary.style.clipPath = diaryClip;
      diary.style.setProperty('-webkit-clip-path', diaryClip);
      const diaryOrigin = px(DIARY_ORIGIN);
      diary.style.transformOrigin = `${diaryOrigin[0].toFixed(1)}px ${diaryOrigin[1].toFixed(1)}px`;

      zDiary.style.clipPath = diaryClip;
      zTree.style.clipPath = poly(TREE_ZONE);

      LANTERNS.forEach((L, i) => {
        const glowEl = glowRefs.current[i];
        const zoneEl = lanternZoneRefs.current[i];
        const center = px([L.x, L.y]);
        const rr = L.r * s;
        if (glowEl) {
          glowEl.style.left = `${(center[0] - rr).toFixed(1)}px`;
          glowEl.style.top = `${(center[1] - rr).toFixed(1)}px`;
          glowEl.style.width = `${(rr * 2).toFixed(1)}px`;
          glowEl.style.height = `${(rr * 2).toFixed(1)}px`;
        }
        if (zoneEl) {
          const corner = px([L.zone[0], L.zone[1]]);
          zoneEl.style.left = `${corner[0].toFixed(1)}px`;
          zoneEl.style.top = `${corner[1].toFixed(1)}px`;
          zoneEl.style.width = `${(L.zone[2] * s).toFixed(1)}px`;
          zoneEl.style.height = `${(L.zone[3] * s).toFixed(1)}px`;
        }
      });

      want = Math.round(Math.max(16, Math.min(52, (W * H) / 24000)));
    };

    const spawn = (sx?: number, sy?: number, fromBurst = false) => {
      let x: number;
      let y: number;
      if (sx == null || sy == null) {
        let totalWeight = 0;
        for (const region of BLOSSOM_SPAWN_REGIONS) totalWeight += region[4];
        let roll = Math.random() * totalWeight;
        let picked = BLOSSOM_SPAWN_REGIONS[0];
        for (const region of BLOSSOM_SPAWN_REGIONS) {
          roll -= region[4];
          if (roll <= 0) {
            picked = region;
            break;
          }
        }
        const q = px([
          picked[0] + Math.random() * picked[2],
          picked[1] + picked[3] * Math.pow(Math.random(), 0.6),
        ]);
        x = q[0];
        y = q[1];
        if (x < -20 || x > map.W + 20 || y < -40 || y > map.H) {
          x = Math.random() * map.W * 0.7;
          y = -20;
        }
      } else {
        x = sx + (Math.random() - 0.5) * 150 * map.s;
        y = sy + (Math.random() - 0.5) * 90 * map.s;
      }

      const z = Math.random();
      const k = Math.max(0.62, Math.min(1.35, map.s / 0.8));
      const ground = map.oy + (800 + z * 190 + Math.random() * 30) * map.s;
      petals.push({
        x,
        y,
        z,
        size: (15 + z * 19) * k,
        vx: (Math.random() - 0.3) * 14,
        vy: fromBurst ? -10 + Math.random() * 25 : 4 + Math.random() * 10,
        fall: (30 + z * 38 + Math.random() * 16) * k,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 2.2,
        flip: Math.random() * Math.PI * 2,
        vf: 1.2 + Math.random() * 2.6,
        ph: Math.random() * Math.PI * 2,
        fq: 0.7 + Math.random() * 1.1,
        amp: (14 + Math.random() * 26) * k,
        age: 0,
        life: 0,
        state: 0,
        rest: 1.6 + Math.random() * 3.2,
        ground: Math.min(ground, map.H - 4 - Math.random() * 10),
        sp: sprites[(Math.random() * sprites.length) | 0],
        a: 0.62 + z * 0.38,
      });
    };

    const burst = (cx: number, cy: number) => {
      if (time - lastBurst < 0.9) return;
      lastBurst = time;
      gust = 1;
      const x = cx - map.left;
      const y = cy - map.top;
      const count = petals.length > 90 ? 4 : 12;
      for (let i = 0; i < count; i += 1) {
        spawn(x, y, true);
      }
    };

    const cleanups: Array<() => void> = [];
    const bindZone = (
      zone: HTMLElement,
      key: string,
      onEnter: (e: PointerEvent) => void,
      onLeave: () => void,
      onClick?: () => void
    ) => {
      const handleEnter = (e: PointerEvent) => {
        if (e.pointerType !== 'touch') onEnter(e);
      };
      const handleLeave = (e: PointerEvent) => {
        if (e.pointerType !== 'touch') onLeave();
      };
      const handleDown = (e: PointerEvent) => {
        if (e.pointerType !== 'touch') return;
        onEnter(e);
        window.clearTimeout(hold[key]);
        hold[key] = window.setTimeout(onLeave, 2400);
      };
      zone.addEventListener('pointerenter', handleEnter);
      zone.addEventListener('pointerleave', handleLeave);
      zone.addEventListener('pointerdown', handleDown);
      if (onClick) zone.addEventListener('click', onClick);
      cleanups.push(() => {
        zone.removeEventListener('pointerenter', handleEnter);
        zone.removeEventListener('pointerleave', handleLeave);
        zone.removeEventListener('pointerdown', handleDown);
        if (onClick) zone.removeEventListener('click', onClick);
        window.clearTimeout(hold[key]);
      });
    };

    bindZone(
      zTree,
      'tree',
      (e) => {
        hov.tree = 1;
        burst(e.clientX, e.clientY);
      },
      () => {
        hov.tree = 0;
      },
      () => onTreeRef.current()
    );
    bindZone(
      zDiary,
      'diary',
      () => {
        hov.diary = 1;
      },
      () => {
        hov.diary = 0;
      },
      () => onDiaryRef.current()
    );
    LANTERNS.forEach((_, idx) => {
      const zL = lanternZoneRefs.current[idx];
      if (!zL) return;
      bindZone(
        zL,
        `l${idx}`,
        () => {
          hov.lantern[idx] = 1;
        },
        () => {
          hov.lantern[idx] = 0;
        }
      );
    });

    const onPointerMove = (e: PointerEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.t = performance.now();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', layout, { passive: true });

    const ro = window.ResizeObserver ? new ResizeObserver(layout) : null;
    ro?.observe(scene);
    layout();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (reduceQuery?.matches || document.hidden) {
        last = now;
        return;
      }
      if (!map.W) {
        layout();
        if (!map.W) return;
      }

      const dt = Math.min(0.05, (now - last) / 1000 || 0);
      last = now;
      time += dt;

      const ease = 1 - Math.exp(-dt * 4.5);
      cur.tree += (hov.tree - cur.tree) * (1 - Math.exp(-dt * 2.2));
      cur.diary += (hov.diary - cur.diary) * ease;
      gust += (0 - gust) * (1 - Math.exp(-dt * 0.8));

      const amp = 0.16 + cur.tree * 0.5;
      const angle = amp * (Math.sin(time * 1.15) * 0.7 + Math.sin(time * 2.05 + 1.3) * 0.3);
      canopy.style.transform = `rotate(${angle.toFixed(4)}deg)`;

      const d = cur.diary;
      if (d < 0.004) {
        if (diaryVisible) {
          diaryVisible = false;
          diaryWrap.style.visibility = 'hidden';
        }
      } else {
        if (!diaryVisible) {
          diaryVisible = true;
          diaryWrap.style.visibility = 'visible';
        }
        const scale = 1 + 0.034 * d + 0.005 * d * Math.sin(time * 2.4);
        diary.style.transform = `scale(${scale.toFixed(4)})`;
        diaryWrap.style.filter = `drop-shadow(0 0 ${((16 * d * map.s) / 0.8).toFixed(
          1
        )}px rgba(255,208,140,${(0.6 * d).toFixed(3)})) brightness(${(1 + 0.07 * d).toFixed(3)})`;
      }

      for (let i = 0; i < LANTERNS.length; i += 1) {
        cur.lantern[i] += (hov.lantern[i] - cur.lantern[i]) * ease;
        const flicker =
          0.5 +
          0.5 *
            (Math.sin(time * 7.3 + i * 2.1) * 0.5 +
              Math.sin(time * 12.7 + i) * 0.3 +
              Math.sin(time * 3.1 + i * 4) * 0.2);
        const opacity = 0.07 + 0.05 * flicker + cur.lantern[i] * (0.42 + 0.2 * flicker);
        const glowEl = glowRefs.current[i];
        if (glowEl) {
          glowEl.style.opacity = opacity.toFixed(3);
          glowEl.style.transform = `scale(${(1 + cur.lantern[i] * 0.1 + 0.03 * flicker).toFixed(3)})`;
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, map.W, map.H);

      let active = 0;
      for (const p of petals) {
        if (p.state === 0) active += 1;
      }

      if (!warm) {
        warm = true;
        for (let j = 0; j < want * 0.6; j += 1) {
          spawn();
          const lastPetal = petals[petals.length - 1];
          lastPetal.age = 1;
          lastPetal.y += Math.random() * (lastPetal.ground - lastPetal.y) * 0.95;
          lastPetal.x += Math.random() * 120 * map.s;
          lastPetal.vx = 14;
          lastPetal.vy = lastPetal.fall;
        }
        active = petals.length;
      }

      if (active < want && Math.random() < dt * (5 + cur.tree * 8)) {
        spawn();
      }

      const wind =
        (16 +
          10 * Math.sin(time * 0.31) +
          7 * Math.sin(time * 0.83 + 2) +
          cur.tree * 14 +
          gust * 46) *
        Math.max(0.62, map.s / 0.8);
      const mx = mouse.x - map.left;
      const my = mouse.y - map.top;
      const near = now - mouse.t < 1500;

      for (let j = petals.length - 1; j >= 0; j -= 1) {
        const p = petals[j];
        p.age += dt;
        let alpha = p.a * Math.min(1, p.age / 0.7);
        let sy = 1;

        if (p.state === 0) {
          const k2 = 0.55 + p.z * 0.6;
          p.vx += (wind * k2 - p.vx) * (1 - Math.exp(-dt * 1.1));
          p.vy += (p.fall - p.vy) * (1 - Math.exp(-dt * 1.4));
          if (near) {
            const dx = p.x - mx;
            const dy = p.y - my;
            const d2 = dx * dx + dy * dy;
            if (d2 < 9000 && d2 > 1) {
              const force = ((1 - d2 / 9000) * 260 * dt) / Math.sqrt(d2);
              p.vx += dx * force;
              p.vy += dy * force * 0.6;
            }
          }
          p.ph += dt * p.fq * 2;
          const sway = Math.cos(p.ph) * p.amp;
          p.x += (p.vx + sway) * dt;
          p.y += p.vy * (0.78 + 0.22 * Math.sin(p.ph * 2)) * dt;
          p.rot += (p.vr + sway * 0.012) * dt;
          p.flip += p.vf * dt;

          if (p.y >= p.ground) {
            p.state = 1;
            p.life = 0;
            p.y = p.ground;
          }
          if (p.x > map.W + 40 || p.x < -60) {
            petals.splice(j, 1);
            continue;
          }
          sy = Math.cos(p.flip);
          if (Math.abs(sy) < 0.16) sy = sy < 0 ? -0.16 : 0.16;
        } else {
          p.life += dt;
          sy = 0.42;
          if (p.life > p.rest) {
            alpha *= Math.max(0, 1 - (p.life - p.rest) / 1.4);
            if (alpha <= 0.01) {
              petals.splice(j, 1);
              continue;
            }
          }
        }

        ctx.globalAlpha = alpha;
        ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
        ctx.rotate(p.rot);
        ctx.scale(1, sy);
        ctx.drawImage(p.sp, -p.size / 2, -p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', layout);
      for (const cleanup of cleanups) cleanup();
    };
  }, [view, imageSrc]);

  if (view !== 'garden') return null;

  return (
    <div ref={rootRef} className="ofg-fx" aria-hidden="true">
      <img
        ref={canopyRef}
        src={imageSrc}
        alt=""
        draggable={false}
        className="natural-photo ofg-clone"
      />
      <div ref={diaryWrapRef} className="ofg-diary" style={{ visibility: 'hidden' }}>
        <img
          ref={diaryRef}
          src={imageSrc}
          alt=""
          draggable={false}
          className="natural-photo ofg-clone"
        />
      </div>
      {LANTERNS.map((_, idx) => (
        <div
          key={`glow-${idx}`}
          ref={(el) => {
            glowRefs.current[idx] = el;
          }}
          className="ofg-glow"
        />
      ))}
      <canvas ref={canvasRef} className="ofg-canvas" />
      <div
        ref={treeZoneRef}
        className="ofg-zone cursor-pointer"
        style={{ left: 0, top: 0, width: '100%', height: '100%' }}
      />
      <div
        ref={diaryZoneRef}
        className="ofg-zone cursor-pointer"
        style={{ left: 0, top: 0, width: '100%', height: '100%' }}
      />
      {LANTERNS.map((_, idx) => (
        <div
          key={`zone-${idx}`}
          ref={(el) => {
            lanternZoneRefs.current[idx] = el;
          }}
          className="ofg-zone"
        />
      ))}
    </div>
  );
}
