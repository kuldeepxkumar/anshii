import { useEffect, useRef, useState } from 'react';
import { SCENE_IMAGES, SOFT_SONGS, UNIVERSE_CONFIG } from '../../data/universeConfig';
import type { SongTrack } from '../../types/universe';
import {
  drawPetals,
  fitCanvas,
  glowSprite,
  makePetals,
  petalSprite,
  rand,
} from '../../utils/canvasSprites';
import { computeTimeDiff, computeTotalDays } from '../../utils/timeDiff';
import { LoveLetterModal } from './LoveLetterModal';
import { QuoteModal } from './QuoteModal';

interface BurstItem {
  id: number;
  x: number;
  y: number;
  kind: 'heart' | 'star';
}

interface RollingDigitsProps {
  value: string;
}

function RollingDigits({ value }: RollingDigitsProps) {
  const prevRef = useRef<string>('');
  const prev = prevRef.current;

  useEffect(() => {
    prevRef.current = value;
  }, [value]);

  return (
    <>
      {Array.from(value).map((ch, i) => {
        const prevCh = prev[i];
        const changed = prevCh !== undefined && prevCh !== ch;
        return (
          <span key={i} className="digit">
            {changed && <span className="old">{prevCh}</span>}
            <span key={ch} className="new">
              {ch}
            </span>
          </span>
        );
      })}
    </>
  );
}

interface HeroSectionProps {
  introVisible: boolean;
  revealed: boolean;
  onExplore: () => void;
}

export function HeroSection({ introVisible, revealed, onExplore }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const arcRef = useRef<SVGCircleElement | null>(null);
  const cometRef = useRef<SVGGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [lanternOn, setLanternOn] = useState(true);
  const [bursts, setBursts] = useState<BurstItem[]>([]);
  const burstIdRef = useRef(0);

  const [showLetter, setShowLetter] = useState(false);
  const [quoteIndex, setQuoteIndex] = useState<number | null>(null);

  // Timer state
  const [now, setNow] = useState(() => new Date());
  const startDate = useRef(new Date(UNIVERSE_CONFIG.start));
  const validStart = !Number.isNaN(startDate.current.getTime());

  // Music state
  const [tracks, setTracks] = useState<SongTrack[]>(() =>
    (UNIVERSE_CONFIG.songs.length ? UNIVERSE_CONFIG.songs : SOFT_SONGS).slice()
  );
  const [currentTrack, setCurrentTrack] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [seekValue, setSeekValue] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const currentTrackRef = useRef(0);
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  currentTrackRef.current = currentTrack;

  function showNote(msg: string) {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3000);
  }

  // Live timer ticks + ring orbit
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 200);
    let raf = 0;
    function ringLoop() {
      const part = (Date.now() % 60000) / 60000;
      if (arcRef.current) {
        arcRef.current.style.strokeDashoffset = String(1000 * (1 - part));
      }
      if (cometRef.current) {
        cometRef.current.setAttribute('transform', `rotate(${part * 360} 100 100)`);
      }
      raf = requestAnimationFrame(ringLoop);
    }
    raf = requestAnimationFrame(ringLoop);
    return () => {
      window.clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Hero cherry petals, fireflies, shooting stars canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const heroEl = heroRef.current;
    if (!canvas || !heroEl) return;

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const petals = [
      petalSprite('#ffe0f0', '#ff6fb5', 0),
      petalSprite('#ffc1e3', '#e83e96', 0),
      petalSprite('#ffd9ee', '#ff85c2', 3),
    ];
    const gold = glowSprite('#ffcf6e');
    const pink = glowSprite('#ff7ac8');
    const list = makePetals(calm ? 8 : 30);
    const flies = Array.from({ length: 24 }, (_, i) => ({
      x: Math.random(),
      y: rand(0.25, 0.95),
      p: rand(0, 6.3),
      q: rand(0, 6.3),
      s: rand(10, 30),
      g: i % 3 ? gold : pink,
    }));

    let last = performance.now();
    let visible = true;
    let star: { x: number; y: number; age: number } | null = null;
    let nextStar = 3;
    let raf = 0;

    const io = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? true;
    });
    io.observe(heroEl);

    function frame(nowMs: number) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (nowMs - last) / 1000);
      const t = nowMs / 1000;
      last = nowMs;
      if (!visible || introVisible || !canvas) return;

      const [g, w, h] = fitCanvas(canvas);
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = 'lighter';
      for (const f of flies) {
        const x =
          (f.x + Math.sin(t * 0.17 + f.p) * 0.05 + Math.sin(t * 0.6 + f.q) * 0.012) * w;
        const y =
          (f.y + Math.cos(t * 0.21 + f.q) * 0.04 + Math.sin(t * 0.8 + f.p) * 0.01) * h;
        g.globalAlpha = 0.15 + 0.75 * Math.pow(Math.max(0, Math.sin(t * 0.9 + f.p)), 2);
        g.drawImage(f.g, x - f.s / 2, y - f.s / 2, f.s, f.s);
      }
      if (!calm && (nextStar -= dt) < 0) {
        star = { x: rand(0.25, 0.85) * w, y: rand(0.02, 0.2) * h, age: 0 };
        nextStar = rand(5, 10);
      }
      if (star) {
        star.age += dt;
        const x = star.x - star.age * 420;
        const y = star.y + star.age * 190;
        const tail = g.createLinearGradient(x, y, x + 120, y - 54);
        tail.addColorStop(0, 'rgba(255,255,255,.95)');
        tail.addColorStop(1, 'rgba(255,170,225,0)');
        g.globalAlpha = Math.max(0, Math.sin(Math.min(1, star.age / 1.1) * Math.PI));
        g.strokeStyle = tail;
        g.lineWidth = 2;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 120, y - 54);
        g.stroke();
        if (star.age > 1.1) star = null;
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      drawPetals(g, w, h, list, petals, t, dt);
    }

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [introVisible]);

  // Audio setup + gentle wake-on-interaction
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    if (tracksRef.current.length > 0) {
      audio.src = tracksRef.current[0].src;
    }

    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onTime = () => {
      if (audio.duration) {
        setSeekValue(Math.round((audio.currentTime / audio.duration) * 1000));
      }
    };
    const onEnded = () => {
      const list = tracksRef.current;
      if (!list.length) return;
      const next = (currentTrackRef.current + 1) % list.length;
      setCurrentTrack(next);
      audio.src = list[next].src;
      setSeekValue(0);
      audio.play().catch(() => {});
    };
    const onError = () => showNote('This song could not be loaded ♪');

    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    const startSoft = () => {
      if (!audio.paused || !tracksRef.current.length) return;
      if (!audio.src) audio.src = tracksRef.current[currentTrackRef.current].src;
      audio.volume = 0;
      audio
        .play()
        .then(() => {
          const t0 = performance.now();
          const fade = () => {
            const k = Math.min(1, (performance.now() - t0) / 3500);
            audio.volume = 0.6 * k;
            if (k < 1) requestAnimationFrame(fade);
          };
          fade();
        })
        .catch(() => {
          audio.volume = 0.6;
        });
    };

    const WAKE_EVENTS = ['click', 'touchend', 'keydown'] as const;
    const wakeMusic = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('#player, #btnMusic, #btnStop, #spotMusic')) return;
      startSoft();
    };
    WAKE_EVENTS.forEach((evt) => document.addEventListener(evt, wakeMusic, true));
    audio.addEventListener(
      'playing',
      () => WAKE_EVENTS.forEach((evt) => document.removeEventListener(evt, wakeMusic, true)),
      { once: true }
    );

    return () => {
      WAKE_EVENTS.forEach((evt) => document.removeEventListener(evt, wakeMusic, true));
      audio.pause();
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, []);

  function loadAndPlay(index: number, list: SongTrack[] = tracks) {
    const audio = audioRef.current;
    if (!audio || !list.length) return;
    const next = (index + list.length) % list.length;
    setCurrentTrack(next);
    audio.src = list[next].src;
    setSeekValue(0);
    audio.volume = 0.6;
    audio.play().catch((err) => {
      if (err?.name !== 'AbortError') showNote('This song could not play ♪');
    });
  }

  function toggleMusic() {
    const audio = audioRef.current;
    if (!tracks.length) {
      fileInputRef.current?.click();
      showNote('Choose our song ♪');
      return;
    }
    if (!audio) return;
    if (!audio.src) {
      loadAndPlay(currentTrack);
      return;
    }
    if (audio.paused) {
      audio.volume = 0.6;
      audio.play().catch((err) => {
        if (err?.name !== 'AbortError') showNote('This song could not play ♪');
      });
    } else {
      audio.pause();
    }
  }

  function stopMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    if (audio.src) audio.currentTime = 0;
    setSeekValue(0);
  }

  function skip(step: number) {
    const audio = audioRef.current;
    if (!tracks.length) {
      toggleMusic();
      return;
    }
    if (!audio) return;
    const wasPlaying = playing;
    if (step < 0 && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    const next = (currentTrack + step + tracks.length) % tracks.length;
    setCurrentTrack(next);
    audio.src = tracks[next].src;
    setSeekValue(0);
    if (wasPlaying) {
      audio.play().catch((err) => {
        if (err?.name !== 'AbortError') showNote('This song could not play ♪');
      });
    }
  }

  function triggerBurst(clientX: number, clientY: number, kind: 'heart' | 'star') {
    const id = ++burstIdRef.current;
    setBursts((prev) => [...prev, { id, x: clientX, y: clientY, kind }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 2600);
  }

  const timeParts = computeTimeDiff(startDate.current, now);
  const totalDays = computeTotalDays(startDate.current, now);
  const sinceFormatted = validStart
    ? 'Since ' +
      startDate.current.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Please set a valid start date.';

  const timeLabels = [
    { key: 'Years', label: 'Years' },
    { key: 'Months', label: 'Months' },
    { key: 'Days', label: 'Days' },
    { key: 'Hours', label: 'Hours' },
    { key: 'Minutes', label: 'Mins' },
    { key: 'Seconds', label: 'Secs' },
  ] as const;

  return (
    <section className="hero" id="hero" ref={heroRef}>
      <div className="backdrop">
        <div className="stick">
          <div className="scene" style={{ translate: '0 0' }}>
            <img
              className="tree"
              src={SCENE_IMAGES.tree}
              alt="Magical cherry blossom tree with hanging lanterns, hearts and stars"
            />
            <div className={`lantern-glow ${lanternOn ? 'on' : 'off'}`} id="lanternGlow" />
            <button
              type="button"
              className="spot"
              style={{
                left: '17.2%',
                top: '18%',
                height: '14%',
                width: '6%',
                transformOrigin: 'top center',
                animation: 'swing 4s ease-in-out infinite',
              }}
              aria-label="Toggle lantern"
              id="spotLantern"
              onClick={() => setLanternOn((v) => !v)}
            />
            <button
              type="button"
              className="spot"
              style={{ left: '26%', top: '18.5%', height: '9%', width: '5%' }}
              aria-label="Release hearts"
              onClick={(e) => triggerBurst(e.clientX, e.clientY, 'heart')}
            />
            <button
              type="button"
              className="spot"
              style={{ left: '17%', top: '35%', height: '7%', width: '4%' }}
              aria-label="Release hearts"
              onClick={(e) => triggerBurst(e.clientX, e.clientY, 'heart')}
            />
            <button
              type="button"
              className="spot"
              style={{ left: '31.9%', top: '22%', height: '7%', width: '4%' }}
              aria-label="Starburst"
              onClick={(e) => triggerBurst(e.clientX, e.clientY, 'star')}
            />
            <button
              type="button"
              className="spot"
              style={{
                left: '39%',
                top: '21%',
                height: '7%',
                width: '4%',
                background: playing
                  ? 'radial-gradient(closest-side, oklch(0.85 0.15 80 / 55%), transparent)'
                  : undefined,
              }}
              aria-label="Play our song"
              id="spotMusic"
              onClick={toggleMusic}
            />
            <button
              type="button"
              className="spot"
              style={{ left: '43.6%', top: '27%', height: '9%', width: '5%' }}
              aria-label="Open a love quote"
              id="spotQuote"
              onClick={() => setQuoteIndex((prev) => (prev === null ? 0 : prev))}
            />
            <button
              type="button"
              className="spot"
              style={{ left: '49.6%', top: '33%', height: '7%', width: '4%' }}
              aria-label="Starburst"
              onClick={(e) => triggerBurst(e.clientX, e.clientY, 'star')}
            />
          </div>
          <div className="shade" />
          <canvas ref={canvasRef} id="heroFx" aria-hidden="true" />
          <div className="bursts" id="bursts" aria-hidden="true">
            {bursts.map((b) => (
              <div key={b.id} className="b" style={{ left: `${b.x}px`, top: `${b.y}px` }}>
                {Array.from({ length: 14 }, (_, i) => {
                  const angle = (i / 14) * Math.PI * 2;
                  return (
                    <span
                      key={i}
                      style={
                        {
                          color: b.kind === 'heart' ? 'var(--rose)' : 'var(--gold)',
                          '--bx': `${Math.cos(angle) * 120}px`,
                          '--by': `${Math.sin(angle) * 120 + 80}px`,
                          animationDuration: `${1.8 + (i % 3) * 0.3}s`,
                        } as React.CSSProperties
                      }
                    >
                      {b.kind === 'heart' ? '♥' : '✦'}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <header className="top">
        <span className="brand glow">Our Little Universe ♡</span>
        <div className="tools">
          <button
            type="button"
            className="round glass"
            id="btnMusic"
            aria-label={playing ? 'Pause music' : 'Music'}
            onClick={toggleMusic}
          >
            {playing ? '❚❚' : '♪'}
          </button>
          <button
            type="button"
            className="round glass"
            id="btnStop"
            aria-label="Stop music"
            hidden={!playing}
            onClick={stopMusic}
          >
            ■
          </button>
          <button
            type="button"
            className="round glass"
            id="btnQuote"
            aria-label="Quotes"
            onClick={() => setQuoteIndex((prev) => (prev === null ? 0 : prev))}
          >
            ❝
          </button>
        </div>
      </header>

      <div className="side-col">
        <div className={`timer reveal ${revealed ? 'in' : ''}`}>
          <h2 className="glow">Every Second With You</h2>
          <p className="sub">Our Journey Together</p>
          <div className="orbit">
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <defs>
                <linearGradient id="ringG" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#ffe3a8" />
                  <stop offset=".5" stopColor="#ff6fbd" />
                  <stop offset="1" stopColor="#b57bff" />
                </linearGradient>
              </defs>
              <circle
                cx="100"
                cy="100"
                r="95"
                fill="none"
                stroke="#ffd6ef"
                strokeOpacity=".35"
                strokeWidth="1.5"
                strokeDasharray="1 8.95"
                strokeLinecap="round"
              />
              <circle
                cx="100"
                cy="100"
                r="87"
                fill="none"
                stroke="#fff"
                strokeOpacity=".14"
                strokeWidth="3"
              />
              <circle
                ref={arcRef}
                id="arc"
                cx="100"
                cy="100"
                r="87"
                fill="none"
                stroke="url(#ringG)"
                strokeWidth="4"
                strokeLinecap="round"
                pathLength={1000}
                strokeDasharray="1000"
                strokeDashoffset="1000"
                transform="rotate(-90 100 100)"
                style={{ filter: 'drop-shadow(0 0 4px #ff6fbd)' }}
              />
              <g ref={cometRef} id="comet">
                <circle cx="100" cy="13" r="9" fill="#ff8fd0" opacity=".35" />
                <text
                  x="100"
                  y="18.5"
                  textAnchor="middle"
                  fontSize="16"
                  fill="#fff"
                  style={{ filter: 'drop-shadow(0 0 4px #ff4fae)' }}
                >
                  ♥
                </text>
              </g>
            </svg>
            <div className="core">
              <div className="heart">♥</div>
              <div className="total" id="total" aria-label={String(totalDays)}>
                <RollingDigits value={String(totalDays)} />
              </div>
              <div className="cap">days of us</div>
            </div>
          </div>
          <div className="cells glass" id="cells">
            {timeLabels.map(({ key, label }) => {
              const formatted = String(timeParts[key]).padStart(2, '0');
              return (
                <div key={key} className="cell">
                  <b data-k={key} aria-label={formatted}>
                    <RollingDigits value={formatted} />
                  </b>
                  <i>{label}</i>
                </div>
              );
            })}
          </div>
          <p className="since" id="since">
            {sinceFormatted}
          </p>
        </div>

        <div className={`keepsake env-col reveal ${revealed ? 'in' : ''}`}>
          <div className="env-wrap">
            <span className="bfly" style={{ left: '-.4rem', top: '-.6rem' }}>
              <svg viewBox="0 0 64 52" aria-hidden="true">
                <g fill="#ff9be6" stroke="#ffe3f8" strokeWidth="1.5">
                  <path d="M31 24C24 6 8 0 3 6s2 22 28 21z" />
                  <path d="M33 24C40 6 56 0 61 6s-2 22-28 21z" />
                  <path d="M31 28C16 27 9 36 14 44s16 3 17-16z" />
                  <path d="M33 28c15-1 22 8 17 16s-16 3-17-16z" />
                </g>
                <path
                  d="M32 18v22M32 19l-5-8M32 19l5-8"
                  stroke="#fff"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span
              className="bfly"
              style={{ right: '-.2rem', top: '-1.4rem', width: '3.1rem', animationDelay: '-2.5s' }}
            >
              <svg viewBox="0 0 64 52" aria-hidden="true">
                <g fill="#ff9be6" stroke="#ffe3f8" strokeWidth="1.5">
                  <path d="M31 24C24 6 8 0 3 6s2 22 28 21z" />
                  <path d="M33 24C40 6 56 0 61 6s-2 22-28 21z" />
                  <path d="M31 28C16 27 9 36 14 44s16 3 17-16z" />
                  <path d="M33 28c15-1 22 8 17 16s-16 3-17-16z" />
                </g>
                <path
                  d="M32 18v22M32 19l-5-8M32 19l5-8"
                  stroke="#fff"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span
              className="bfly"
              style={{ left: '-.8rem', top: '48%', width: '2rem', animationDelay: '-4.5s' }}
            >
              <svg viewBox="0 0 64 52" aria-hidden="true">
                <g fill="#ff9be6" stroke="#ffe3f8" strokeWidth="1.5">
                  <path d="M31 24C24 6 8 0 3 6s2 22 28 21z" />
                  <path d="M33 24C40 6 56 0 61 6s-2 22-28 21z" />
                  <path d="M31 28C16 27 9 36 14 44s16 3 17-16z" />
                  <path d="M33 28c15-1 22 8 17 16s-16 3-17-16z" />
                </g>
                <path
                  d="M32 18v22M32 19l-5-8M32 19l5-8"
                  stroke="#fff"
                  strokeWidth="2"
                  fill="none"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <button
              type="button"
              className="env"
              id="btnEnvelope"
              aria-label="Open the envelope"
              onClick={() => setShowLetter(true)}
            >
              <img
                src={SCENE_IMAGES.envelope}
                width={900}
                height={593}
                alt="Pink envelope with a ribbon, a heart seal and an Open me tag"
              />
            </button>
          </div>
        </div>

        <div className={`keepsake song-col reveal ${revealed ? 'in' : ''}`}>
          <div className={`player ${playing ? 'on' : ''}`} id="player">
            <div className="head">
              <button
                type="button"
                className="disc"
                id="btnPick"
                aria-label="Choose a song from this device"
                onClick={() => fileInputRef.current?.click()}
              >
                ♫
              </button>
              <div className="name" id="songName">
                {tracks[currentTrack]?.title || 'Our Song ♡'}
              </div>
            </div>
            <div className="controls">
              <button
                type="button"
                id="btnPrev"
                aria-label="Previous song"
                onClick={() => skip(-1)}
              >
                <svg viewBox="0 0 24 24">
                  <path d="M5 4h3v16H5zM20 4v16L9 12z" />
                </svg>
              </button>
              <button
                type="button"
                className="play"
                id="btnPlay"
                aria-label={playing ? 'Pause' : 'Play'}
                onClick={toggleMusic}
              >
                {playing ? (
                  <svg viewBox="0 0 24 24">
                    <path d="M6 4h4v16H6zM14 4h4v16h-4z" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24">
                    <path d="M7 4l13 8-13 8z" />
                  </svg>
                )}
              </button>
              <button type="button" id="btnNext" aria-label="Next song" onClick={() => skip(1)}>
                <svg viewBox="0 0 24 24">
                  <path d="M16 4h3v16h-3zM4 4l11 8-11 8z" />
                </svg>
              </button>
            </div>
            <input
              className="seek"
              id="seek"
              type="range"
              min={0}
              max={1000}
              value={seekValue}
              aria-label="Song position"
              style={{ '--p': `${seekValue / 10}%` } as React.CSSProperties}
              onChange={(e) => {
                const audio = audioRef.current;
                const val = Number(e.target.value);
                if (!audio || !audio.duration) {
                  setSeekValue(0);
                  return;
                }
                audio.currentTime = (val / 1000) * audio.duration;
                setSeekValue(val);
              }}
            />
            <input
              ref={fileInputRef}
              id="songFile"
              type="file"
              accept="audio/*"
              multiple
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (!files.length) return;
                const uploaded = files.map((f) => ({
                  title: f.name.replace(/\.[^.]+$/, ''),
                  src: URL.createObjectURL(f),
                }));
                setTracks(uploaded);
                loadAndPlay(0, uploaded);
              }}
            />
          </div>
        </div>
      </div>

      <div className="cta">
        <p className="ask glow">Ready to explore our little universe?</p>
        <button type="button" className="btn-magic" id="btnExplore" onClick={onExplore}>
          Move to Our New World →
        </button>
        <p className="muted italic">Scroll to discover more…</p>
        <div className="chev">⌄</div>
      </div>

      {playing && (
        <div className="eq" id="eqBox" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>
      )}

      {toastMsg && (
        <div className="note glass" role="status">
          {toastMsg}
        </div>
      )}

      {showLetter && <LoveLetterModal onClose={() => setShowLetter(false)} />}

      {quoteIndex !== null && (
        <QuoteModal
          index={quoteIndex}
          onNext={() => setQuoteIndex((prev) => ((prev ?? 0) + 1) % UNIVERSE_CONFIG.quotes.length)}
          onClose={() => setQuoteIndex(null)}
        />
      )}
    </section>
  );
}
