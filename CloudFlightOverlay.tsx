import { useEffect, useRef, useState } from 'react';
import { SCENE_IMAGES } from '../../data/universeConfig';
import {
  cloudSprite,
  drawPetals,
  fitCanvas,
  glowSprite,
  makePetals,
  petalSprite,
  rand,
} from '../../utils/canvasSprites';

interface CloudFlightOverlayProps {
  mode: 'intro' | 'travel';
  onReady?: () => void;
  onComplete: () => void;
}

export function CloudFlightOverlay({ mode, onReady, onComplete }: CloudFlightOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showTravel, setShowTravel] = useState(mode === 'intro');
  const [bright, setBright] = useState(false);
  const [hide, setHide] = useState(false);

  const onReadyRef = useRef(onReady);
  const onCompleteRef = useRef(onComplete);
  onReadyRef.current = onReady;
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const cloudsSprites = [
      cloudSprite([
        [150, 110, 205],
        [255, 214, 235],
      ]),
      cloudSprite([
        [205, 120, 190],
        [255, 238, 240],
      ]),
      cloudSprite([
        [120, 105, 200],
        [238, 190, 235],
      ]),
    ];
    const petals = [
      petalSprite('#ffe0f0', '#ff6fb5', 0),
      petalSprite('#ffc1e3', '#e83e96', 0),
      petalSprite('#ffd9ee', '#ff85c2', 3),
    ];
    const pinkGlow = glowSprite('#ff7ac8');

    const FAR = 3.4;
    const NEAR = 0.12;
    let side = 0;
    const puff = (i: number, z: number) => {
      const a = (side++ % 2 ? 0 : Math.PI) + rand(-1.25, 1.25);
      const d = rand(0.3, 1.2);
      return {
        x: Math.cos(a) * d,
        y: Math.sin(a) * d * 0.85 + 0.12,
        z,
        s: i % 3,
        size: rand(0.55, 1.15),
        flip: Math.random() < 0.5 ? -1 : 1,
      };
    };

    const clouds = Array.from({ length: 46 }, (_, i) =>
      puff(i, NEAR + 0.1 + (i / 46) * (FAR - NEAR - 0.1))
    );
    const petalsList = makePetals(22);
    const stars = Array.from({ length: 70 }, () => ({
      a: rand(0, 6.283),
      r: Math.random(),
      s: rand(4, 13),
    }));

    let speed = mode === 'intro' ? 0.45 : 1;
    let target = mode === 'intro' ? 0.9 : 2.2;
    let last = performance.now();
    let alive = true;
    let rafId = 0;

    function frame(now: number) {
      if (!alive || !canvas) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      const t = now / 1000;
      last = now;
      speed += (target - speed) * Math.min(1, dt * 1.5);
      const move = calm ? 0 : dt * speed;
      const [g, w, h] = fitCanvas(canvas);
      const m = Math.max(w, h);
      g.clearRect(0, 0, w, h);
      g.save();
      g.translate(w / 2, h / 2);
      if (!calm) {
        g.rotate(Math.sin(t * 0.45) * 0.025);
        g.translate(Math.sin(t * 0.6) * w * 0.015, Math.sin(t * 0.9) * h * 0.012);
      }
      for (const s of stars) {
        const before = s.r;
        s.r += move * (0.08 + s.r * 0.55);
        if (s.r > 1) {
          s.r = 0.03;
          s.a = rand(0, 6.283);
          continue;
        }
        const x = Math.cos(s.a) * s.r * m * 0.75;
        const y = Math.sin(s.a) * s.r * m * 0.75;
        g.globalAlpha = Math.min(1, s.r * 2.5);
        if (speed > 0.8) {
          const tail = Math.max(0.01, (s.r - before) * (speed - 0.8) * 5);
          g.strokeStyle = 'rgba(255,240,250,.65)';
          g.lineWidth = 1.2;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x * (1 - tail / s.r), y * (1 - tail / s.r));
          g.stroke();
        }
        g.drawImage(pinkGlow, x - s.s / 2, y - s.s / 2, s.s, s.s);
      }
      clouds.forEach((q, i) => {
        q.z -= move;
        if (q.z < NEAR) Object.assign(q, puff(i, q.z + FAR - NEAR));
      });
      [...clouds]
        .sort((a, b) => b.z - a.z)
        .forEach((q) => {
          const size = Math.min(m * 3, (m * 0.4 * q.size) / q.z);
          const x = (q.x * m * 0.36) / q.z;
          const y = (q.y * m * 0.36) / q.z;
          g.globalAlpha =
            Math.max(0, Math.min(1, (FAR - q.z) * 1.1) * Math.min(1, (q.z - NEAR) * 2.6)) * 0.92;
          g.save();
          g.translate(x, y);
          g.scale(q.flip, 1);
          g.drawImage(cloudsSprites[q.s], -size / 2, -size / 2, size, size);
          g.restore();
        });
      g.restore();
      g.globalAlpha = 1;
      drawPetals(g, w, h, petalsList, petals, t, calm ? 0 : dt, 1 + speed * 2);
      rafId = requestAnimationFrame(frame);
    }

    rafId = requestAnimationFrame(frame);

    const timers: number[] = [];
    if (mode === 'travel') {
      rafId = requestAnimationFrame(() => {
        requestAnimationFrame(() => setShowTravel(true));
      });
      timers.push(window.setTimeout(() => setBright(true), calm ? 0 : 2600));
      timers.push(
        window.setTimeout(() => {
          onReadyRef.current?.();
          target = 0.6;
          setHide(true);
        }, calm ? 800 : 3700)
      );
      timers.push(
        window.setTimeout(() => {
          alive = false;
          onCompleteRef.current();
        }, calm ? 2100 : 5000)
      );
    } else {
      timers.push(window.setTimeout(() => setBright(true), calm ? 0 : 4300));
      timers.push(
        window.setTimeout(() => {
          setHide(true);
          onReadyRef.current?.();
        }, calm ? 300 : 5000)
      );
      timers.push(
        window.setTimeout(() => {
          alive = false;
          onCompleteRef.current();
        }, calm ? 1000 : 7000)
      );
    }

    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [mode]);

  const titleText = 'Our Little Universe ♡';
  const words = titleText.split(' ');
  let charIndex = 0;

  return (
    <div
      className={`intro ${mode === 'travel' ? 'travel' : ''} ${showTravel ? 'show' : ''} ${
        bright ? 'bright' : ''
      } ${hide ? 'hide' : ''}`}
      id={mode === 'intro' ? 'intro' : undefined}
      role={mode === 'intro' ? 'dialog' : undefined}
      aria-label={mode === 'intro' ? 'Welcome' : undefined}
    >
      <img className="sky" src={SCENE_IMAGES.sky} alt="" />
      <img className="sky near" src={SCENE_IMAGES.sky} alt="" />
      <div className="rays" />
      <canvas ref={canvasRef} id={mode === 'intro' ? 'introFx' : undefined} aria-hidden="true" />
      <div className="vig" />
      {mode === 'intro' ? (
        <div className="title">
          <h1 id="introTitle" aria-label={titleText}>
            {words.map((word, wi) => (
              <span key={wi}>
                <span className="word" aria-hidden="true">
                  {Array.from(word).map((ch, ci) => {
                    const delay = 0.6 + charIndex++ * 0.11;
                    return (
                      <span key={ci} style={{ animationDelay: `${delay}s` }}>
                        {ch}
                      </span>
                    );
                  })}
                </span>
                {wi < words.length - 1 ? ' ' : ''}
              </span>
            ))}
          </h1>
        </div>
      ) : (
        <p className="journey" role="status">
          Travelling to our new world…
        </p>
      )}
      <div className="bloom" />
    </div>
  );
}
