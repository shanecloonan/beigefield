import type { CoatId, SilkColors } from "./types";

export interface CoatPalette {
  body: string;
  bodyDark: string;
  belly: string;
  mane: string;
  muzzle: string;
  hoof: string;
  highlight: string;
  points?: string;
  dapple?: boolean;
}

export const COATS: Record<CoatId, CoatPalette> = {
  bay: {
    body: "#8a4b2a",
    bodyDark: "#5c2e18",
    belly: "#a86a42",
    mane: "#1a120e",
    muzzle: "#3b2418",
    hoof: "#2a211c",
    highlight: "#c48458",
    points: "#1a120e",
  },
  chestnut: {
    body: "#b5522a",
    bodyDark: "#7a3218",
    belly: "#d07848",
    mane: "#8a3418",
    muzzle: "#6a3018",
    hoof: "#3a2418",
    highlight: "#e08a58",
  },
  dappleGray: {
    body: "#b7b3ae",
    bodyDark: "#7d7974",
    belly: "#d5d1cc",
    mane: "#4a4744",
    muzzle: "#6a6662",
    hoof: "#2f2c2a",
    highlight: "#ece8e3",
    dapple: true,
  },
  black: {
    body: "#2a2726",
    bodyDark: "#141211",
    belly: "#3d3937",
    mane: "#0c0b0a",
    muzzle: "#1a1817",
    hoof: "#11100f",
    highlight: "#5a5552",
  },
  palomino: {
    body: "#e0b15a",
    bodyDark: "#b8863a",
    belly: "#f0d090",
    mane: "#f4ead0",
    muzzle: "#c4924a",
    hoof: "#5a4630",
    highlight: "#f6d98a",
  },
  gray: {
    body: "#c5c2be",
    bodyDark: "#8b8884",
    belly: "#ddd9d4",
    mane: "#6a6764",
    muzzle: "#7a7672",
    hoof: "#33302e",
    highlight: "#f2eeea",
  },
  roan: {
    body: "#8d5a62",
    bodyDark: "#5e3840",
    belly: "#b07a82",
    mane: "#3a2428",
    muzzle: "#4a3034",
    hoof: "#2a1c1e",
    highlight: "#c49298",
    dapple: true,
  },
  buckskin: {
    body: "#c4a15a",
    bodyDark: "#8a6c34",
    belly: "#e0c888",
    mane: "#1c1610",
    muzzle: "#5a4630",
    hoof: "#2a2218",
    highlight: "#e8cc80",
    points: "#1c1610",
  },
  donkeyDun: {
    body: "#8d7b68",
    bodyDark: "#5e5044",
    belly: "#cbbba6",
    mane: "#3a3028",
    muzzle: "#e6d7c4",
    hoof: "#3a3028",
    highlight: "#b5a28c",
    points: "#3a3028",
  },
};

export interface EquineDraw {
  kind: "horse" | "donkey";
  coat: CoatId;
  gallop: number;
  blink: boolean;
  post: number;
  silks: SilkColors;
  boosting: boolean;
  drafting: boolean;
  scale: number;
}

export function drawEquine(ctx: CanvasRenderingContext2D, draw: EquineDraw): void {
  const palette = COATS[draw.coat];
  const donkey = draw.kind === "donkey";
  ctx.save();
  ctx.scale(draw.scale, draw.scale);

  if (draw.drafting) {
    ctx.strokeStyle = "rgba(155, 231, 255, 0.28)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-46, 4);
    ctx.quadraticCurveTo(-70, 0, -92, 6);
    ctx.stroke();
  }

  drawTail(ctx, palette, draw.gallop, donkey);
  drawLeg(ctx, palette, draw.gallop, 0.0, -16, 8, true, donkey);
  drawLeg(ctx, palette, draw.gallop, 0.5, 14, 8, true, donkey);
  drawBody(ctx, palette, donkey);
  drawNeckHead(ctx, palette, draw, donkey);
  drawLeg(ctx, palette, draw.gallop, 0.18, -12, 10, false, donkey);
  drawLeg(ctx, palette, draw.gallop, 0.68, 18, 10, false, donkey);
  drawSaddle(ctx, draw, donkey);
  if (!donkey) drawJockey(ctx, draw);
  if (donkey) drawBridle(ctx);
  ctx.restore();
}

function drawBody(ctx: CanvasRenderingContext2D, palette: CoatPalette, donkey: boolean): void {
  const body = ctx.createLinearGradient(0, -16, 0, 16);
  body.addColorStop(0, palette.highlight);
  body.addColorStop(0.38, palette.body);
  body.addColorStop(1, palette.bodyDark);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.bezierCurveTo(-30, -16, -10, donkey ? -18 : -17, 8, donkey ? -15 : -16);
  ctx.bezierCurveTo(24, -15, 30, -8, 28, 2);
  ctx.bezierCurveTo(26, 14, 10, donkey ? 16 : 15, -6, 15);
  ctx.bezierCurveTo(-22, 15, -30, 10, -26, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = palette.belly;
  ctx.beginPath();
  ctx.ellipse(-1, 8, donkey ? 16 : 17, 6.2, 0.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.ellipse(-4, -8, 14, 4.2, -0.12, 0, Math.PI * 2);
  ctx.fill();

  if (palette.dapple) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    for (const [x, y, r] of [
      [-10, -2, 3.2],
      [2, -4, 2.6],
      [12, 0, 2.8],
      [-2, 3, 2.2],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (donkey) {
    ctx.strokeStyle = "rgba(50, 40, 32, 0.45)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.quadraticCurveTo(0, -12, 20, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, -14);
    ctx.lineTo(2, 10);
    ctx.stroke();
  }
}

function drawNeckHead(
  ctx: CanvasRenderingContext2D,
  palette: CoatPalette,
  draw: EquineDraw,
  donkey: boolean,
): void {
  const neckLift = donkey ? 0 : -2;
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.moveTo(18, -8);
  ctx.bezierCurveTo(26, -10 + neckLift, 30, donkey ? -18 : -24, donkey ? 32 : 36, donkey ? -20 : -26);
  ctx.bezierCurveTo(donkey ? 38 : 42, donkey ? -16 : -20, 40, -8, 30, -2);
  ctx.bezierCurveTo(24, 2, 18, 0, 18, -8);
  ctx.fill();

  ctx.fillStyle = palette.highlight;
  ctx.beginPath();
  ctx.moveTo(22, -10);
  ctx.quadraticCurveTo(30, donkey ? -18 : -24, donkey ? 34 : 38, donkey ? -18 : -24);
  ctx.quadraticCurveTo(32, -12, 24, -8);
  ctx.fill();

  drawMane(ctx, palette, draw.gallop, donkey);

  const hx = donkey ? 40 : 46;
  const hy = donkey ? -16 : -22;
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.ellipse(hx, hy, donkey ? 11 : 10, donkey ? 7.4 : 6.4, donkey ? 0.18 : 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = palette.muzzle;
  ctx.beginPath();
  ctx.ellipse(hx + (donkey ? 10 : 9), hy + 3.2, donkey ? 7.2 : 6.2, donkey ? 4.4 : 3.6, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a211c";
  ctx.beginPath();
  ctx.ellipse(hx + (donkey ? 14.5 : 13.2), hy + 3.4, 1.3, 1, 0, 0, Math.PI * 2);
  ctx.ellipse(hx + (donkey ? 12.2 : 11.2), hy + 5, 1.1, 0.8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1c1612";
  if (draw.blink) {
    ctx.fillRect(hx - 1, hy - 1.2, 5.2, 1.2);
  } else {
    ctx.beginPath();
    ctx.ellipse(hx + 1.4, hy - 1.4, 2.1, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(hx + 2, hy - 2.1, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawEar(ctx, palette, hx - 6, hy - 6, donkey ? -0.18 : -0.42, donkey, draw.gallop, -1);
  drawEar(ctx, palette, hx - 1, hy - 7, donkey ? 0.22 : 0.08, donkey, draw.gallop, 1);
}

function drawEar(
  ctx: CanvasRenderingContext2D,
  palette: CoatPalette,
  x: number,
  y: number,
  angle: number,
  donkey: boolean,
  gallop: number,
  side: number,
): void {
  const twitch = Math.sin(gallop * 1.7 + side) * (donkey ? 0.08 : 0.04);
  const length = donkey ? 20 : 9.5;
  const width = donkey ? 4.4 : 2.6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + twitch);
  ctx.fillStyle = palette.body;
  ctx.beginPath();
  ctx.moveTo(-width, 0);
  ctx.quadraticCurveTo(-width * 0.7, -length * 0.7, 0, -length);
  ctx.quadraticCurveTo(width * 0.8, -length * 0.65, width, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = donkey ? "#d7a8a0" : "#c9a090";
  ctx.beginPath();
  ctx.moveTo(-width * 0.45, -1);
  ctx.quadraticCurveTo(0, -length * 0.72, width * 0.2, -length * 0.55);
  ctx.quadraticCurveTo(width * 0.15, -length * 0.2, 0, -1);
  ctx.fill();
  if (donkey) {
    ctx.strokeStyle = palette.mane;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1.4, -length + 1);
    ctx.lineTo(-2.4, -length - 3.2);
    ctx.moveTo(0.4, -length);
    ctx.lineTo(0.2, -length - 3.8);
    ctx.moveTo(1.8, -length + 1);
    ctx.lineTo(2.8, -length - 2.8);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMane(
  ctx: CanvasRenderingContext2D,
  palette: CoatPalette,
  gallop: number,
  donkey: boolean,
): void {
  ctx.strokeStyle = palette.mane;
  ctx.lineCap = "round";
  if (donkey) {
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(20, -12);
    for (let i = 0; i < 6; i += 1) {
      const x = 22 + i * 2.1;
      const y = -14 - i * 1.1 + Math.sin(gallop * 2 + i) * 0.6;
      ctx.lineTo(x, y - 4.5);
      ctx.lineTo(x + 1.2, y);
    }
    ctx.stroke();
    return;
  }
  ctx.lineWidth = 1.7;
  for (let i = 0; i < 8; i += 1) {
    const wave = Math.sin(gallop * 2.4 + i * 0.5) * 3.2;
    ctx.beginPath();
    ctx.moveTo(20 + i * 1.8, -12 - i * 1.3);
    ctx.quadraticCurveTo(16 + i * 1.2, -20 - i * 1.1 + wave, 12 + i, -16 - i * 0.4 + wave);
    ctx.stroke();
  }
}

function drawTail(
  ctx: CanvasRenderingContext2D,
  palette: CoatPalette,
  gallop: number,
  donkey: boolean,
): void {
  const sway = Math.sin(gallop * 2.1) * 5;
  ctx.strokeStyle = palette.mane;
  ctx.lineCap = "round";
  if (donkey) {
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-26, -2);
    ctx.quadraticCurveTo(-40, 4 + sway * 0.3, -46, 16 + sway);
    ctx.stroke();
    ctx.fillStyle = palette.mane;
    ctx.beginPath();
    ctx.ellipse(-47, 18 + sway, 3.4, 5.2, 0.4, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(-26, -1 + i * 0.4);
    ctx.quadraticCurveTo(-42, 2 + sway + i, -54, 10 + sway * 1.2 + i * 1.4);
    ctx.stroke();
  }
}

function drawLeg(
  ctx: CanvasRenderingContext2D,
  palette: CoatPalette,
  gallop: number,
  offset: number,
  hipX: number,
  hipY: number,
  far: boolean,
  donkey: boolean,
): void {
  const t = (gallop / (Math.PI * 2) + offset) % 1;
  const swing = t < 0.38 ? t / 0.38 : 1 - (t - 0.38) / 0.62;
  const lift = t > 0.38 ? Math.sin(((t - 0.38) / 0.62) * Math.PI) : 0;
  const thigh = (swing - 0.5) * (donkey ? 0.7 : 0.85);
  const knee = 0.35 + lift * 0.9;
  const len1 = donkey ? 11 : 13;
  const len2 = donkey ? 10 : 12;
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(thigh);
  ctx.strokeStyle = far ? palette.bodyDark : palette.points ?? palette.bodyDark;
  ctx.fillStyle = far ? palette.bodyDark : palette.body;
  ctx.lineWidth = far ? 3.1 : 3.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, len1);
  ctx.stroke();
  ctx.translate(0, len1);
  ctx.rotate(knee);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0.4, len2);
  ctx.stroke();
  ctx.fillStyle = palette.hoof;
  ctx.beginPath();
  ctx.ellipse(1.2, len2 + 1.2, 3.1, 1.7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSaddle(ctx: CanvasRenderingContext2D, draw: EquineDraw, donkey: boolean): void {
  ctx.fillStyle = donkey ? "#c9a227" : draw.silks.primary;
  ctx.beginPath();
  ctx.moveTo(-6, -14);
  ctx.arcTo(10, -14, 10, -2, 2);
  ctx.arcTo(10, -2, -8, -2, 2);
  ctx.arcTo(-8, -2, -8, -14, 2);
  ctx.arcTo(-8, -14, 10, -14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = donkey ? "#1f2937" : draw.silks.secondary;
  ctx.fillRect(-8, -9, 18, 2.2);
  ctx.fillStyle = donkey ? "#1f2937" : "#111";
  ctx.font = "700 8px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(draw.post), 1, -8);
}

function drawJockey(ctx: CanvasRenderingContext2D, draw: EquineDraw): void {
  ctx.fillStyle = draw.silks.primary;
  ctx.beginPath();
  ctx.ellipse(4, -20, 7.5, 5.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = draw.silks.secondary;
  ctx.fillRect(0, -22, 8, 2);
  ctx.fillStyle = "#f1d2b0";
  ctx.beginPath();
  ctx.arc(10, -24, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = draw.silks.cap;
  ctx.beginPath();
  ctx.ellipse(10, -26, 3.4, 2.2, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#2a211c";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(8, -18);
  ctx.lineTo(16, -12);
  ctx.stroke();
}

function drawBridle(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = "#3b2a20";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(34, -18);
  ctx.quadraticCurveTo(44, -20, 50, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(38, -12);
  ctx.lineTo(48, -11);
  ctx.stroke();
  ctx.fillStyle = "#c9a227";
  ctx.beginPath();
  ctx.arc(46, -12.5, 1.1, 0, Math.PI * 2);
  ctx.fill();
}
