export const rand = (a: number, b: number): number => a + Math.random() * (b - a);

export function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function fitCanvas(c: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  const w = c.clientWidth || 1;
  const h = c.clientHeight || 1;
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const g = c.getContext('2d')!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [g, w, h];
}

export function cloudSprite(tint: [number[], number[]]): HTMLCanvasElement {
  const N = 192;
  const c = createCanvas(N, N);
  const g = c.getContext('2d')!;
  const img = g.createImageData(N, N);
  const grid = Array.from({ length: 4096 }, Math.random);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const u = smooth(x - xi);
    const v = smooth(y - yi);
    const at = (a: number, b: number) => grid[(a & 63) + (b & 63) * 64];
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * u;
    const bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * u;
    return top + (bot - top) * v;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let n = 0;
      let amp = 0.55;
      let f = 5 / N;
      for (let o = 0; o < 5; o++) {
        n += amp * noise(x * f, y * f);
        amp *= 0.52;
        f *= 2.05;
      }
      const dx = (x - N / 2) / (N / 2);
      const dy = (y - N / 2) / (N * 0.36);
      const edge = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
      const a =
        Math.max(0, Math.min(1, edge * 1.7 + (n - 0.55) * 1.9 - 0.25)) *
        Math.min(1, edge * 3.5);
      const light = Math.max(0, Math.min(1, 1 - (y / N) * 1.5 + (n - 0.5) * 0.9 + 0.2));
      const k = (x + y * N) * 4;
      for (let ch = 0; ch < 3; ch++) {
        img.data[k + ch] = tint[0][ch] + (tint[1][ch] - tint[0][ch]) * light;
      }
      img.data[k + 3] = a * 235;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function petalSprite(a: string, b: string, blur: number): HTMLCanvasElement {
  const c = createCanvas(80, 80);
  const g = c.getContext('2d')!;
  g.translate(40, 40);
  if (blur && 'filter' in g) g.filter = `blur(${blur}px)`;
  const fill = g.createLinearGradient(0, -28, 0, 28);
  fill.addColorStop(0, a);
  fill.addColorStop(1, b);
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, 28);
  g.bezierCurveTo(-30, 10, -24, -26, -7, -27);
  g.quadraticCurveTo(-1, -24, 0, -18);
  g.quadraticCurveTo(1, -24, 7, -27);
  g.bezierCurveTo(24, -26, 30, 10, 0, 28);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 25);
  g.quadraticCurveTo(4, 4, 0, -12);
  g.stroke();
  return c;
}

export function glowSprite(color: string): HTMLCanvasElement {
  const c = createCanvas(64, 64);
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff');
  r.addColorStop(0.12, color);
  r.addColorStop(0.4, color + '44');
  r.addColorStop(1, color + '00');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}

export interface PetalParticle {
  x: number;
  y: number;
  z: number;
  s: number;
  r: number;
  vr: number;
  flip: number;
  vf: number;
  sway: number;
}

export function makePetals(n: number): PetalParticle[] {
  return Array.from({ length: n }, (_, i) => {
    const z = i < 3 ? rand(1.7, 2.4) : rand(0.35, 1.1);
    return {
      x: Math.random(),
      y: Math.random(),
      z,
      s: i < 3 ? 2 : i % 2,
      r: rand(0, 6.3),
      vr: rand(-1.2, 1.2),
      flip: rand(0, 6.3),
      vf: rand(1, 3),
      sway: rand(0, 6.3),
    };
  });
}

export function drawPetals(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  list: PetalParticle[],
  petals: HTMLCanvasElement[],
  t: number,
  dt: number,
  boost = 1
): void {
  const wind = 0.025 + Math.sin(t * 0.23) * 0.035;
  for (const p of list) {
    p.y += dt * (0.035 + p.z * 0.045) * boost;
    p.x += dt * (wind * p.z + Math.sin(t * 1.3 + p.sway) * 0.025) * boost;
    p.r += dt * p.vr;
    p.flip += dt * p.vf;
    if (p.y > 1.12) {
      p.y = -0.12;
      p.x = rand(-0.2, 1);
    }
    if (p.x > 1.15) p.x = -0.15;
    const size = 24 * p.z;
    g.save();
    g.translate(p.x * w, p.y * h);
    g.rotate(p.r + Math.sin(p.flip * 0.5) * 0.6);
    g.scale(0.2 + 0.8 * Math.abs(Math.cos(p.flip)), 1);
    g.globalAlpha = p.z > 1.5 ? 0.6 : Math.min(1, 0.45 + p.z * 0.55);
    g.drawImage(petals[p.s], -size, -size, size * 2, size * 2);
    g.restore();
  }
  g.globalAlpha = 1;
}
