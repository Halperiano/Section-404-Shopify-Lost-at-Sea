
import { config } from './config';

function rr(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function ctaPrint(w: number, h: number, u: number, pr: number) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * pr);
  cv.height = Math.ceil(h * pr);

  const c = cv.getContext('2d')!;
  c.scale(pr, pr);

  const label = config.ctaText;
  c.font = `600 ${21 * u}px Inter`;

  const tw = c.measureText(label).width;
  const r = h * 0.33;
  const gap = 14 * u;
  const x0 = (w - (tw + gap + r * 2)) / 2;

  c.fillStyle = config.ctaTextColor;
  c.textBaseline = 'middle';
  c.fillText(label, x0, h / 2 + 0.5 * u);

  const cx = x0 + tw + gap + r;

  c.beginPath();
  c.arc(cx, h / 2, r, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = config.ctaBackgroundColor;
  c.lineWidth = 2.4 * u;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const a = r * 0.42;

  c.beginPath();
  c.moveTo(cx - a, h / 2);
  c.lineTo(cx + a, h / 2);
  c.moveTo(cx + a * 0.15, h / 2 - a * 0.85);
  c.lineTo(cx + a, h / 2);
  c.lineTo(cx + a * 0.15, h / 2 + a * 0.85);
  c.stroke();

  return cv;
}

/**
 * Creates the floating catalog card without external images.
 * The underwater artwork is generated directly on Canvas.
 */
export async function cardPrint(
  w: number,
  h: number,
  radius: number,
  u: number,
  pr: number,
) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * pr);
  cv.height = Math.ceil(h * pr);

  const c = cv.getContext('2d')!;
  c.scale(pr, pr);

  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#202327');
  bg.addColorStop(1, '#15171a');

  rr(c, 0, 0, w, h, radius);
  c.fillStyle = bg;
  c.fill();

  c.strokeStyle = 'rgba(255,255,255,0.09)';
  c.lineWidth = 1.2 * u;

  rr(c, 0.6 * u, 0.6 * u, w - 1.2 * u, h - 1.2 * u, radius - 0.6 * u);
  c.stroke();

  // Generated underwater illustration.
  const m = 11 * u;
  const ih = h * 0.56;
  const iw = w - 2 * m;

  c.save();
  rr(c, m, m, iw, ih, radius - m * 0.6);
  c.clip();

  const ocean = c.createLinearGradient(0, m, 0, m + ih);
  ocean.addColorStop(0, '#17445b');
  ocean.addColorStop(0.48, '#126078');
  ocean.addColorStop(1, '#091e2a');

  c.fillStyle = ocean;
  c.fillRect(m, m, iw, ih);

  // Underwater light.
  const light = c.createRadialGradient(
    m + iw * 0.68,
    m + ih * 0.12,
    0,
    m + iw * 0.68,
    m + ih * 0.12,
    iw * 0.7,
  );

  light.addColorStop(0, 'rgba(113,239,226,0.48)');
  light.addColorStop(1, 'rgba(113,239,226,0)');

  c.fillStyle = light;
  c.fillRect(m, m, iw, ih);

  // Soft underwater rays.
  c.save();
  c.globalAlpha = 0.12;
  c.strokeStyle = '#b5fff5';
  c.lineWidth = 9 * u;

  for (let i = 0; i < 5; i++) {
    c.beginPath();
    c.moveTo(m + iw * (0.12 + i * 0.2), m);
    c.lineTo(m + iw * (0.28 + i * 0.16), m + ih);
    c.stroke();
  }

  c.restore();

  // Sandy seabed.
  const sand = c.createLinearGradient(0, m + ih * 0.78, 0, m + ih);
  sand.addColorStop(0, 'rgba(190,190,150,0)');
  sand.addColorStop(1, 'rgba(190,190,150,0.45)');

  c.fillStyle = sand;
  c.fillRect(m, m + ih * 0.78, iw, ih * 0.22);

  // Small fish silhouettes.
  for (let i = 0; i < 4; i++) {
    const fx = m + iw * (0.2 + i * 0.19);
    const fy = m + ih * (0.36 + (i % 2) * 0.2);
    const s = 3.5 * u;

    c.fillStyle = i % 2 ? '#72d9ed' : '#d4f5ed';

    c.beginPath();
    c.ellipse(fx, fy, s * 1.5, s * 0.7, 0, 0, Math.PI * 2);
    c.fill();

    c.beginPath();
    c.moveTo(fx - s, fy);
    c.lineTo(fx - s * 2.2, fy - s);
    c.lineTo(fx - s * 2.2, fy + s);
    c.closePath();
    c.fill();
  }

  c.restore();

  // New tag.
  c.font = `600 ${11.5 * u}px Inter`;

  const tag = 'NEW';
  const tgw = c.measureText(tag).width + 16 * u;

  rr(c, m + 10 * u, m + 10 * u, tgw, 22 * u, 11 * u);

  c.fillStyle = 'rgba(255,255,255,0.88)';
  c.fill();

  c.fillStyle = '#16181b';
  c.textBaseline = 'middle';
  c.fillText(tag, m + 18 * u, m + 21.5 * u);

  // Card content.
  const ty = m + ih + 26 * u;

  c.fillStyle = '#f3f4f5';
  c.font = `600 ${19 * u}px Inter`;
  c.fillText('Tide Pool Kit', m + 4 * u, ty);

  c.fillStyle = 'rgba(178,183,188,0.9)';
  c.font = `500 ${13.5 * u}px Inter`;
  c.fillText('24 components · TideLab', m + 4 * u, ty + 25 * u);

  c.fillStyle = '#9fe6dc';
  c.font = `600 ${13.5 * u}px Inter`;

  const link = 'View  →';
  c.fillText(
    link,
    w - m - 4 * u - c.measureText(link).width,
    ty + 25 * u,
  );

  return cv;
}
