import type { DonkeyEngine } from "./engine";
import { drawEquine } from "./equine";
import { TRACK_LENGTH, type Hazard, type RunnerState } from "./types";

export function renderGame(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const { width, height } = engine;
  ctx.save();
  if (engine.shake > 0) {
    const mag = engine.shake * 9;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  drawSpace(ctx, engine);
  drawLanes(ctx, engine);
  drawGate(ctx, engine);
  drawFinish(ctx, engine);
  drawHazards(ctx, engine);
  drawSpeedLines(ctx, engine);
  drawField(ctx, engine);
  drawParticles(ctx, engine);
  drawFloaters(ctx, engine);
  ctx.restore();

  if (engine.photoFlash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${engine.photoFlash * 0.72})`;
    ctx.fillRect(0, 0, width, height);
  }

  if (engine.phase === "racing" || engine.phase === "paused" || engine.phase === "gate") {
    drawVignette(ctx, width, height);
  }
}

function drawSpace(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const { width, height } = engine;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#050414");
  sky.addColorStop(0.42, "#120a2c");
  sky.addColorStop(1, "#070814");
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

  for (const planet of engine.planets) {
    const body = ctx.createRadialGradient(
      planet.x - planet.r * 0.3,
      planet.y - planet.r * 0.3,
      2,
      planet.x,
      planet.y,
      planet.r,
    );
    body.addColorStop(0, `hsla(${planet.hue}, 70%, 78%, 0.9)`);
    body.addColorStop(1, `hsla(${planet.hue}, 55%, 28%, 0.85)`);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
    ctx.fill();
    if (planet.ring) {
      ctx.strokeStyle = `hsla(${planet.hue}, 60%, 80%, 0.45)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.r * 1.55, planet.r * 0.38, -0.4, 0, Math.PI * 2);
      ctx.stroke();
    }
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

function drawLanes(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const field = engine.card.fieldSize;
  for (let lane = 0; lane < field; lane += 1) {
    const y = engine.laneY(lane);
    const glow = ctx.createLinearGradient(0, y - 10, 0, y + 10);
    glow.addColorStop(0, "rgba(90, 180, 255, 0)");
    glow.addColorStop(0.5, lane === engine.player().post - 1 ? "rgba(255, 214, 120, 0.16)" : "rgba(120, 190, 255, 0.1)");
    glow.addColorStop(1, "rgba(90, 180, 255, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, y - 12, engine.width, 24);

    ctx.strokeStyle = "rgba(170, 220, 255, 0.18)";
    ctx.setLineDash([10, 12]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y + 16);
    ctx.lineTo(engine.width, y + 16);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(246, 239, 228, 0.38)";
    ctx.font = "600 10px Outfit, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(String(lane + 1), 8, y - 14);
  }
}

function drawGate(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  if (engine.phase !== "gate" && engine.phase !== "card") return;
  const open = engine.gateOpen ? Math.min(1, engine.raceTime * 3.2) : 0;
  for (let lane = 0; lane < engine.card.fieldSize; lane += 1) {
    const y = engine.laneY(lane);
    const x = engine.worldToScreen(78);
    ctx.fillStyle = "rgba(20, 24, 40, 0.72)";
    ctx.fillRect(x - 18, y - 22, 10, 44);
    ctx.fillRect(x + 28, y - 22, 10, 44);
    ctx.save();
    ctx.translate(x + 8, y - 20);
    ctx.rotate(-open * 1.15);
    ctx.fillStyle = "#d9dee8";
    ctx.fillRect(0, 0, 22, 4);
    ctx.fillStyle = "#8b93a7";
    ctx.fillRect(0, 8, 22, 3);
    ctx.restore();
    ctx.fillStyle = "#f0c56e";
    ctx.font = "700 11px Outfit, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(lane + 1), x + 10, y + 28);
  }
}

function drawFinish(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const x = engine.worldToScreen(TRACK_LENGTH);
  if (x < -40 || x > engine.width + 40) return;
  const top = engine.playfieldTop - 8;
  const bottom = engine.height - engine.playfieldBottom + 8;
  for (let y = top; y < bottom; y += 10) {
    for (let col = 0; col < 2; col += 1) {
      ctx.fillStyle = (Math.floor(y / 10) + col) % 2 === 0 ? "#f8f4ea" : "#1a1a1a";
      ctx.fillRect(x + col * 8, y, 8, 10);
    }
  }
  ctx.fillStyle = "#ffe08a";
  ctx.font = "700 11px Outfit, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", x + 8, top - 6);
}

function drawHazards(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  for (const hazard of engine.hazards) {
    if (hazard.hit) continue;
    drawHazard(ctx, engine, hazard);
  }
}

function drawHazard(ctx: CanvasRenderingContext2D, engine: DonkeyEngine, hazard: Hazard): void {
  const x = engine.worldToScreen(hazard.x);
  const y = engine.laneY(hazard.lane);
  ctx.save();
  ctx.translate(x, y);
  if (hazard.kind === "meteor") {
    ctx.rotate(hazard.spin);
    const fill = ctx.createRadialGradient(-4, -4, 2, 0, 0, hazard.r);
    fill.addColorStop(0, "#e7d3b0");
    fill.addColorStop(1, "#5a4636");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, hazard.r, 0, Math.PI * 2);
    ctx.fill();
  } else if (hazard.kind === "turbulence") {
    ctx.strokeStyle = "rgba(155, 231, 255, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, hazard.r, hazard.r * 0.55, hazard.spin, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, hazard.r * 1.6);
    aura.addColorStop(0, "rgba(180, 140, 255, 0.7)");
    aura.addColorStop(1, "rgba(80, 40, 160, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, hazard.r * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  if (engine.phase !== "racing") return;
  const speed = engine.player().speed;
  if (speed < 90) return;
  ctx.strokeStyle = `rgba(255,255,255,${Math.min(0.22, (speed - 90) / 280)})`;
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 10; i += 1) {
    const y = engine.playfieldTop + ((i * 67 + engine.time * 80) % (engine.height - engine.playfieldTop - engine.playfieldBottom));
    const x = (engine.time * 420 + i * 90) % engine.width;
    ctx.beginPath();
    ctx.moveTo(engine.width - x, y);
    ctx.lineTo(engine.width - x - 28 - speed * 0.08, y);
    ctx.stroke();
  }
}

function drawField(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  const portrait = engine.height >= engine.width;
  const laneH =
    (engine.height - engine.playfieldTop - engine.playfieldBottom) / Math.max(1, engine.card.fieldSize);
  const base = Math.min(portrait ? 0.78 : 1.02, Math.max(0.36, laneH / (portrait ? 62 : 74)));
  const ordered = engine.runners.slice().sort((a, b) => a.lane - b.lane);
  for (const runner of ordered) {
    drawRunner(ctx, engine, runner, runner.isDonkey ? base * 1.06 : base);
  }
}

function drawRunner(
  ctx: CanvasRenderingContext2D,
  engine: DonkeyEngine,
  runner: RunnerState,
  scale: number,
): void {
  const x = engine.worldToScreen(runner.x);
  const y = engine.laneY(runner.lane);
  if (x < -80 || x > engine.width + 80) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath();
  ctx.ellipse(0, 22 * scale, 26 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  drawEquine(ctx, {
    kind: runner.isDonkey ? "donkey" : "horse",
    coat: runner.coat,
    gallop: runner.gallop,
    blink: runner.blink < 0,
    post: runner.post,
    silks: runner.silks,
    boosting: runner.boostTime > 0,
    drafting: runner.drafting,
    scale,
  });
  ctx.restore();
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
    ctx.arc(engine.worldToScreen(p.x), p.y, p.size * alpha, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx: CanvasRenderingContext2D, engine: DonkeyEngine): void {
  ctx.textAlign = "center";
  ctx.font = "700 15px Outfit, sans-serif";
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
