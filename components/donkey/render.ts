import type { DonkeyEngine } from "./engine";
import type { Hazard, Pickup } from "./types";

export function renderGame(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const { width, height } = engine;
  ctx.save();
  if (engine.shake > 0) {
    const mag = engine.shake * 10;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawSpace(ctx, engine);
  for (const pickup of engine.pickups) drawPickup(ctx, pickup, engine.time);
  for (const hazard of engine.hazards) drawHazard(ctx, hazard, engine.time);
  drawParticles(ctx, engine);
  drawDonkey(ctx, engine);
  drawFloaters(ctx, engine);
  ctx.restore();

  if (engine.phase === "playing" || engine.phase === "paused") {
    drawVignette(ctx, width, height);
  }
}

function drawSpace(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const { width, height } = engine;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#07061a");
  sky.addColorStop(0.45, "#120a2c");
  sky.addColorStop(1, "#050814");
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, width + 40, height + 40);

  for (const nebula of engine.nebulae) {
    const glow = ctx.createRadialGradient(nebula.x, nebula.y, 8, nebula.x, nebula.y, nebula.r);
    glow.addColorStop(0, `hsla(${nebula.hue}, 90%, 68%, ${nebula.alpha + 0.08})`);
    glow.addColorStop(0.45, `hsla(${nebula.hue + 24}, 80%, 50%, ${nebula.alpha})`);
    glow.addColorStop(1, "hsla(240, 40%, 10%, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(nebula.x, nebula.y, nebula.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const star of engine.stars) {
    const twinkle = 0.45 + Math.sin(star.twinkle) * 0.55;
    ctx.globalAlpha = 0.35 + twinkle * 0.65 * star.z;
    ctx.fillStyle = star.z > 0.7 ? "#fff6d8" : "#d7e7ff";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const shooter of engine.shooters) {
    const alpha = shooter.life / shooter.maxLife;
    ctx.strokeStyle = `rgba(255, 244, 214, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(shooter.x, shooter.y);
    ctx.lineTo(shooter.x - shooter.vx * 0.08, shooter.y - shooter.vy * 0.08);
    ctx.stroke();
  }
}

function drawHazard(ctx: CanvasRenderingContext2D, hazard: Hazard, time: number): void {
  ctx.save();
  ctx.translate(hazard.x, hazard.y);
  if (hazard.kind === "asteroid") drawAsteroid(ctx, hazard);
  else if (hazard.kind === "star") drawStarHazard(ctx, hazard, time);
  else drawPlanet(ctx, hazard, time);
  ctx.restore();
}

function drawAsteroid(ctx: CanvasRenderingContext2D, hazard: Hazard): void {
  ctx.rotate(hazard.rot);
  const points = 9;
  ctx.beginPath();
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const jag = 0.72 + ((Math.sin(hazard.seed * 12.3 + i * 2.1) + 1) * 0.18);
    const r = hazard.r * jag;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const fill = ctx.createRadialGradient(-hazard.r * 0.3, -hazard.r * 0.3, 4, 0, 0, hazard.r);
  fill.addColorStop(0, "#d7c4a6");
  fill.addColorStop(0.55, "#8d7358");
  fill.addColorStop(1, "#4c3b2e");
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 236, 210, 0.28)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = "rgba(40, 28, 20, 0.28)";
  ctx.beginPath();
  ctx.arc(-hazard.r * 0.18, hazard.r * 0.1, hazard.r * 0.16, 0, Math.PI * 2);
  ctx.arc(hazard.r * 0.22, -hazard.r * 0.12, hazard.r * 0.1, 0, Math.PI * 2);
  ctx.fill();
}

function drawStarHazard(ctx: CanvasRenderingContext2D, hazard: Hazard, time: number): void {
  const pulse = 1 + Math.sin(time * 4 + hazard.seed) * 0.08;
  const aura = ctx.createRadialGradient(0, 0, hazard.r * 0.2, 0, 0, hazard.r * 2.6 * pulse);
  aura.addColorStop(0, "rgba(255, 236, 170, 0.55)");
  aura.addColorStop(0.35, "rgba(255, 140, 60, 0.22)");
  aura.addColorStop(1, "rgba(255, 80, 40, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, hazard.r * 2.6 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 0.6 + hazard.rot);
  ctx.fillStyle = "#ffe9a0";
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? hazard.r * pulse : hazard.r * 0.46 * pulse;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#fff7d6";
  ctx.beginPath();
  ctx.arc(0, 0, hazard.r * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlanet(ctx: CanvasRenderingContext2D, hazard: Hazard, time: number): void {
  if (hazard.planet === "gas") {
    ctx.save();
    ctx.rotate(-0.4);
    ctx.strokeStyle = "rgba(255, 214, 160, 0.55)";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(0, 0, hazard.r * 1.55, hazard.r * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const body = ctx.createRadialGradient(-hazard.r * 0.35, -hazard.r * 0.3, 6, 0, 0, hazard.r);
  if (hazard.planet === "gas") {
    body.addColorStop(0, "#ffd7a1");
    body.addColorStop(0.45, "#e0894a");
    body.addColorStop(1, "#8a3d2a");
  } else if (hazard.planet === "ice") {
    body.addColorStop(0, "#e9fbff");
    body.addColorStop(0.5, "#8fd0ea");
    body.addColorStop(1, "#2d5f86");
  } else {
    body.addColorStop(0, "#efe6d6");
    body.addColorStop(0.55, "#b7aa96");
    body.addColorStop(1, "#6d6256");
  }
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, hazard.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, hazard.r, 0, Math.PI * 2);
  ctx.clip();
  if (hazard.planet === "gas") {
    ctx.fillStyle = "rgba(120, 40, 30, 0.28)";
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillRect(-hazard.r, i * hazard.r * 0.28 + Math.sin(time + i) * 2, hazard.r * 2, hazard.r * 0.1);
    }
  } else {
    ctx.fillStyle = "rgba(40, 30, 24, 0.22)";
    ctx.beginPath();
    ctx.arc(-hazard.r * 0.25, hazard.r * 0.1, hazard.r * 0.18, 0, Math.PI * 2);
    ctx.arc(hazard.r * 0.28, -hazard.r * 0.18, hazard.r * 0.12, 0, Math.PI * 2);
    ctx.arc(hazard.r * 0.05, hazard.r * 0.32, hazard.r * 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (hazard.planet === "gas") {
    ctx.save();
    ctx.rotate(-0.4);
    ctx.strokeStyle = "rgba(255, 230, 190, 0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, hazard.r * 1.55, hazard.r * 0.38, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPickup(ctx: CanvasRenderingContext2D, pickup: Pickup, time: number): void {
  const bob = Math.sin(pickup.bob) * 4;
  ctx.save();
  ctx.translate(pickup.x, pickup.y + bob);
  ctx.scale(1.28, 1.28);
  if (pickup.kind === "carrot") {
    ctx.rotate(-0.5 + Math.sin(time * 3 + pickup.bob) * 0.12);
    ctx.fillStyle = "#3fbf62";
    ctx.beginPath();
    ctx.ellipse(-7, -10, 4, 8, -0.6, 0, Math.PI * 2);
    ctx.ellipse(0, -12, 3.5, 8, 0, 0, Math.PI * 2);
    ctx.ellipse(7, -10, 4, 8, 0.6, 0, Math.PI * 2);
    ctx.fill();
    const carrot = ctx.createLinearGradient(0, -8, 0, 14);
    carrot.addColorStop(0, "#ffe08a");
    carrot.addColorStop(1, "#f0a020");
    ctx.fillStyle = carrot;
    ctx.beginPath();
    ctx.moveTo(0, 14);
    ctx.quadraticCurveTo(9, 2, 6, -8);
    ctx.quadraticCurveTo(0, -12, -6, -8);
    ctx.quadraticCurveTo(-9, 2, 0, 14);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(-2, -1, 1.6, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const color =
      pickup.kind === "shield" ? "#7ad7ff" : pickup.kind === "magnet" ? "#ff8ad4" : "#ffe08a";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = "700 10px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      pickup.kind === "shield" ? "SH" : pickup.kind === "magnet" ? "MG" : "HH",
      0,
      1,
    );
  }
  ctx.restore();
}

function drawDonkey(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const d = engine.donkey;
  const flash = engine.invuln > 0 && Math.floor(engine.time * 18) % 2 === 0 && engine.phase === "playing";
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.tilt);
  ctx.scale(1.38, 1.38);
  if (flash) ctx.globalAlpha = 0.45;

  drawCape(ctx, engine);
  drawJetpack(ctx, engine);
  drawBody(ctx, engine);
  drawHelmet(ctx, engine);

  if (engine.shield) {
    ctx.strokeStyle = "rgba(122, 215, 255, 0.85)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(2, 0, 34 + Math.sin(engine.time * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(122, 215, 255, 0.1)";
    ctx.fill();
  }
  if (engine.magnet > 0) {
    ctx.strokeStyle = "rgba(255, 138, 212, 0.45)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawCape(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const t = engine.time;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.bezierCurveTo(
    -28,
    -18 + Math.sin(t * 7) * 5,
    -52,
    -8 + Math.sin(t * 6 + 1) * 8,
    -70,
    10 + Math.sin(t * 8) * 7,
  );
  ctx.quadraticCurveTo(-48, 16 + Math.cos(t * 7) * 5, -10, 12);
  ctx.closePath();
  const cape = ctx.createLinearGradient(-70, 0, -4, 0);
  cape.addColorStop(0, "#2ee6d6");
  cape.addColorStop(0.45, "#6b3cff");
  cape.addColorStop(1, "#ff5ea8");
  ctx.fillStyle = cape;
  ctx.fill();
}

function drawJetpack(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  ctx.fillStyle = "#4b5470";
  roundRect(ctx, -28, 1, 14, 18, 3);
  ctx.fill();
  ctx.fillStyle = "#c5d4f0";
  ctx.fillRect(-26, 5, 10, 3);
  ctx.fillStyle = "#7ad7ff";
  ctx.fillRect(-25, 10, 8, 2);
  const flame = 14 + Math.sin(engine.time * 28) * 5 + (engine.boostTime > 0 ? 14 : 0);
  const fire = ctx.createLinearGradient(-21, 18, -21, 18 + flame);
  fire.addColorStop(0, "#fff4c2");
  fire.addColorStop(0.4, "#ff9a3a");
  fire.addColorStop(1, "rgba(255, 70, 40, 0)");
  ctx.fillStyle = fire;
  ctx.beginPath();
  ctx.moveTo(-26, 18);
  ctx.lineTo(-21, 19 + flame);
  ctx.lineTo(-16, 18);
  ctx.fill();
}

function drawBody(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const flap = Math.sin(engine.donkey.flap);
  ctx.fillStyle = "#7a5a3c";
  ctx.beginPath();
  ctx.ellipse(-16, 12, 5, 8, 0.4, 0, Math.PI * 2);
  ctx.ellipse(-6, 14, 5, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#c4a06a";
  ctx.beginPath();
  ctx.ellipse(-2, 4, 20, 13, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e6d0aa";
  ctx.beginPath();
  ctx.ellipse(-1, 8, 12, 7, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#b08958";
  ctx.beginPath();
  ctx.ellipse(12, 12, 4.5, 7.5, -0.3, 0, Math.PI * 2);
  ctx.ellipse(18, 11, 4.5, 7.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#c9a36e";
  ctx.beginPath();
  ctx.ellipse(16, -4, 13, 11, 0.15, 0, Math.PI * 2);
  ctx.fill();

  drawEar(ctx, 12, -12, -0.55 + flap * 0.38, -1);
  drawEar(ctx, 20, -13, 0.18 - flap * 0.34, 1);

  ctx.fillStyle = "#f0dcc0";
  ctx.beginPath();
  ctx.ellipse(26, 0, 9, 6.5, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5a3b2a";
  ctx.beginPath();
  ctx.ellipse(32, 1, 1.5, 1.1, 0, 0, Math.PI * 2);
  ctx.ellipse(29, 2.4, 1.3, 1, 0, 0, Math.PI * 2);
  ctx.fill();

  const blinking = engine.donkey.blink < 0;
  ctx.fillStyle = "#2b241c";
  if (blinking) {
    ctx.fillRect(18, -7, 6, 1.4);
  } else {
    ctx.beginPath();
    ctx.ellipse(21, -6, 2.3, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(21.7, -6.8, 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "#5a3b2a";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(27, 3, 3.2, 0.15, Math.PI - 0.2);
  ctx.stroke();

  ctx.fillStyle = "#5c4030";
  ctx.beginPath();
  ctx.ellipse(8, -12, 7, 4, -0.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawEar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  side: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#c4a06a";
  ctx.beginPath();
  ctx.ellipse(0, -12, 4.2, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e7b7b0";
  ctx.beginPath();
  ctx.ellipse(side * 0.4, -12, 2.1, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawHelmet(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  ctx.strokeStyle = "rgba(190, 230, 255, 0.85)";
  ctx.lineWidth = 1.6;
  ctx.fillStyle = "rgba(160, 220, 255, 0.12)";
  ctx.beginPath();
  ctx.ellipse(16, -4, 20, 18, 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath();
  ctx.arc(10, -12, 6, 1.1, 2.2);
  ctx.stroke();
  void engine;
}

function drawParticles(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  for (const p of engine.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.glow) {
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  ctx.textAlign = "center";
  ctx.font = "700 16px Outfit, sans-serif";
  for (const floater of engine.floaters) {
    ctx.globalAlpha = Math.max(0, floater.life / floater.maxLife);
    ctx.fillStyle = floater.color;
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;
}

function drawVignette(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.72,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
