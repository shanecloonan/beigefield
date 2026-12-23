import {
  clamp,
  comboMultiplier,
  lerp,
  pick,
  rand,
  sectorForDistance,
  type Donkey,
  type Floater,
  type Hazard,
  type HudSnapshot,
  type InputState,
  type Nebula,
  type Particle,
  type Phase,
  type Pickup,
  type PickupKind,
  type PlanetVariant,
  type ShootingStar,
  type SoundName,
  type StarLayer,
} from "./types";

const DONKEY_R = 28;
const BOOST_DURATION = 0.46;
const BOOST_COOLDOWN = 2.35;
const HIT_INVULN = 1.35;
const COMBO_WINDOW = 2.15;
const START_LIVES = 3;

export class DonkeyEngine {
  width = 800;
  height = 600;
  phase: Phase = "title";
  time = 0;
  donkey: Donkey = this.freshDonkey();
  hazards: Hazard[] = [];
  pickups: Pickup[] = [];
  particles: Particle[] = [];
  floaters: Floater[] = [];
  stars: StarLayer[] = [];
  nebulae: Nebula[] = [];
  shooters: ShootingStar[] = [];
  input: InputState = this.freshInput();
  score = 0;
  highScore = 0;
  combo = 0;
  comboTimer = 0;
  lives = START_LIVES;
  shield = false;
  magnet = 0;
  hyper = 0;
  boostTime = 0;
  boostCooldown = 0;
  invuln = 0;
  shake = 0;
  scroll = 0;
  distance = 0;
  carrots = 0;
  nearMisses = 0;
  spawnTimer = 0.6;
  pickupTimer = 0.8;
  shooterTimer = 1.4;
  sector = sectorForDistance(0);
  muted = false;
  newBest = false;
  sounds: SoundName[] = [];
  private nextId = 1;
  private boostLatch = false;

  constructor() {
    this.seedBackdrop();
  }

  resize(width: number, height: number): void {
    const prevW = this.width || width;
    const prevH = this.height || height;
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    if (prevW > 0 && prevH > 0) {
      this.donkey.x = (this.donkey.x / prevW) * this.width;
      this.donkey.y = (this.donkey.y / prevH) * this.height;
    }
    this.clampDonkey();
    if (this.stars.length === 0) this.seedBackdrop();
  }

  setHighScore(value: number): void {
    this.highScore = Math.max(0, Math.floor(value));
  }

  snapshot(): HudSnapshot {
    return {
      phase: this.phase,
      score: Math.floor(this.score),
      highScore: Math.max(this.highScore, Math.floor(this.score)),
      combo: this.combo,
      multiplier: comboMultiplier(this.combo),
      lives: this.lives,
      shield: this.shield,
      magnet: this.magnet,
      hyper: this.hyper,
      sector: this.sector,
      muted: this.muted,
      boost: this.boostCooldown <= 0 ? 1 : 1 - this.boostCooldown / BOOST_COOLDOWN,
      boostReady: this.boostCooldown <= 0,
      carrots: this.carrots,
      distance: Math.floor(this.distance),
      nearMisses: this.nearMisses,
      newBest: this.newBest,
    };
  }

  startRun(): void {
    this.phase = "playing";
    this.score = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.lives = START_LIVES;
    this.shield = false;
    this.magnet = 0;
    this.hyper = 0;
    this.boostTime = 0;
    this.boostCooldown = 0;
    this.invuln = 0.8;
    this.shake = 0;
    this.scroll = 0;
    this.distance = 0;
    this.carrots = 0;
    this.nearMisses = 0;
    this.spawnTimer = 0.85;
    this.pickupTimer = 0.45;
    this.sector = sectorForDistance(0);
    this.newBest = false;
    this.hazards = [];
    this.pickups = [];
    this.particles = [];
    this.floaters = [];
    this.donkey = this.freshDonkey();
    this.sounds.push("start");
    this.burst(this.donkey.x, this.donkey.y, 18, "#9be7ff", 90);
  }

  togglePause(): void {
    if (this.phase === "playing") this.phase = "paused";
    else if (this.phase === "paused") this.phase = "playing";
  }

  requestBoost(): void {
    this.input.boost = true;
  }

  drainSounds(): SoundName[] {
    const out = this.sounds;
    this.sounds = [];
    return out;
  }

  step(dt: number): void {
    const step = clamp(dt, 0, 0.05);
    this.time += step;
    this.updateBackdrop(step);

    if (this.phase === "title") {
      this.donkey.flap += step * 9;
      this.donkey.y = this.height * 0.84 + Math.sin(this.time * 1.6) * 10;
      this.donkey.x = this.width * 0.5;
      this.donkey.tilt = Math.sin(this.time * 1.6) * 0.12;
      this.spawnTrail(step, false);
      this.updateParticles(step);
      this.updateFloaters(step);
      return;
    }

    if (this.phase !== "playing") {
      this.updateParticles(step);
      this.updateFloaters(step);
      return;
    }

    const difficulty = clamp(this.distance / 3400, 0, 1);
    const scrollSpeed = lerp(168, 390, difficulty) + (this.hyper > 0 ? 70 : 0);
    this.scroll += scrollSpeed * step;
    this.distance += scrollSpeed * step * 0.12;
    this.score += scrollSpeed * step * 0.045 * comboMultiplier(this.combo);

    const nextSector = sectorForDistance(this.distance);
    if (nextSector !== this.sector) {
      this.sector = nextSector;
      this.sounds.push("sector");
      this.float(this.width * 0.5, this.height * 0.28, nextSector.toUpperCase(), "#ffe08a");
    }

    this.updateTimers(step);
    this.updateDonkey(step, difficulty);
    this.spawnWorld(step, difficulty, scrollSpeed);
    this.updateHazards(step);
    this.updatePickups(step, scrollSpeed);
    this.collide();
    this.spawnTrail(step, this.boostTime > 0);
    this.updateParticles(step);
    this.updateFloaters(step);
    this.shake = Math.max(0, this.shake - step * 2.8);

    if (this.score > this.highScore) {
      this.highScore = Math.floor(this.score);
      this.newBest = true;
    }
  }

  private updateTimers(dt: number): void {
    this.boostTime = Math.max(0, this.boostTime - dt);
    this.boostCooldown = Math.max(0, this.boostCooldown - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.magnet = Math.max(0, this.magnet - dt);
    this.hyper = Math.max(0, this.hyper - dt);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer <= 0) this.combo = 0;
    this.donkey.blink -= dt;
    if (this.donkey.blink < -0.12) this.donkey.blink = rand(2.2, 4.8);
    this.donkey.flap += dt * (this.boostTime > 0 ? 16 : 10);
  }

  private updateDonkey(dt: number, difficulty: number): void {
    const boosting = this.tryBoost();
    const accel = boosting ? 2100 : 1550;
    const maxSpeed = (boosting ? 620 : 390) + difficulty * 40;
    let ax = 0;
    let ay = 0;

    const keyX = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const keyY = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
    const stickMag = Math.hypot(this.input.stickX, this.input.stickY);

    if (keyX !== 0 || keyY !== 0) {
      const mag = Math.hypot(keyX, keyY) || 1;
      ax = (keyX / mag) * accel;
      ay = (keyY / mag) * accel;
    } else if (stickMag > 0.12) {
      ax = this.input.stickX * accel;
      ay = this.input.stickY * accel;
    } else if (this.input.pointerActive) {
      const dx = this.input.pointerX - this.donkey.x;
      const dy = this.input.pointerY - this.donkey.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 6) {
        const pull = Math.min(1, dist / 90);
        ax = (dx / dist) * accel * pull;
        ay = (dy / dist) * accel * pull;
      }
    }

    this.donkey.vx += ax * dt;
    this.donkey.vy += ay * dt;
    const damp = Math.exp(-(ax === 0 && ay === 0 ? 7.2 : 3.4) * dt);
    this.donkey.vx *= damp;
    this.donkey.vy *= damp;
    const speed = Math.hypot(this.donkey.vx, this.donkey.vy);
    if (speed > maxSpeed) {
      this.donkey.vx = (this.donkey.vx / speed) * maxSpeed;
      this.donkey.vy = (this.donkey.vy / speed) * maxSpeed;
    }

    this.donkey.x += this.donkey.vx * dt;
    this.donkey.y += this.donkey.vy * dt;
    this.clampDonkey();

    const targetTilt = clamp(this.donkey.vy / 420, -0.48, 0.48) + this.donkey.vx * 0.00035;
    this.donkey.tilt = lerp(this.donkey.tilt, targetTilt, 1 - Math.exp(-10 * dt));
  }

  private tryBoost(): boolean {
    const pressed = this.input.boost;
    if (pressed && !this.boostLatch && this.boostCooldown <= 0 && this.phase === "playing") {
      this.boostTime = BOOST_DURATION;
      this.boostCooldown = BOOST_COOLDOWN;
      this.invuln = Math.max(this.invuln, BOOST_DURATION);
      this.donkey.vx += 220;
      this.sounds.push("boost");
      this.burst(this.donkey.x - 18, this.donkey.y + 8, 22, "#ffe08a", 160);
      this.boostLatch = true;
      this.input.boost = false;
      return true;
    }
    if (!pressed) this.boostLatch = false;
    return this.boostTime > 0;
  }

  private spawnWorld(dt: number, difficulty: number, scrollSpeed: number): void {
    this.spawnTimer -= dt;
    this.pickupTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnHazard(difficulty, scrollSpeed);
      this.spawnTimer = lerp(1.05, 0.34, difficulty) * rand(0.82, 1.18);
    }
    if (this.pickupTimer <= 0) {
      this.spawnPickupWave();
      this.pickupTimer = lerp(2.4, 1.15, difficulty) * rand(0.85, 1.2);
    }
  }

  private spawnHazard(difficulty: number, scrollSpeed: number): void {
    const roll = Math.random();
    const y = rand(this.playTop(), this.playBottom());
    if (roll < 0.16 + difficulty * 0.08) {
      const r = rand(46, 78);
      this.hazards.push(
        this.makeHazard("planet", this.width + r + 20, y, r, scrollSpeed, {
          planet: pick<PlanetVariant>(["gas", "moon", "ice"]),
          vy: rand(-18, 18),
        }),
      );
      return;
    }
    if (roll < 0.34 + difficulty * 0.06) {
      const r = rand(18, 30);
      this.hazards.push(
        this.makeHazard("star", this.width + r + 16, y, r, scrollSpeed, {
          vy: rand(-12, 12),
        }),
      );
      return;
    }
    const count = difficulty > 0.55 && Math.random() < 0.45 ? 3 : difficulty > 0.25 ? 2 : 1;
    for (let i = 0; i < count; i += 1) {
      const r = rand(14, 34 + difficulty * 10);
      this.hazards.push(
        this.makeHazard(
          "asteroid",
          this.width + r + 18 + i * rand(36, 70),
          clamp(y + rand(-70, 70), this.playTop(), this.playBottom()),
          r,
          scrollSpeed,
          { vy: rand(-28, 28) },
        ),
      );
    }
  }

  private spawnPickupWave(): void {
    const powerRoll = Math.random();
    if (powerRoll < 0.16) {
      const kind: PickupKind = pick(["shield", "magnet", "hyper"]);
      this.pickups.push({
        id: this.nextId++,
        kind,
        x: this.width + 30,
        y: rand(this.playTop(), this.playBottom()),
        r: 16,
        bob: rand(0, Math.PI * 2),
      });
      return;
    }
    const n = 3 + Math.floor(Math.random() * 2);
    const baseY = rand(this.playTop(), this.playBottom());
    const startX = this.width + 24;
    for (let i = 0; i < n; i += 1) {
      this.pickups.push({
        id: this.nextId++,
        kind: "carrot",
        x: startX + i * 34,
        y: clamp(baseY + Math.sin(i * 0.9) * 26, this.playTop(), this.playBottom()),
        r: 13,
        bob: i * 0.6,
      });
    }
  }

  private makeHazard(
    kind: Hazard["kind"],
    x: number,
    y: number,
    r: number,
    scrollSpeed: number,
    extra: { vy?: number; planet?: PlanetVariant },
  ): Hazard {
    return {
      id: this.nextId++,
      kind,
      x,
      y,
      r,
      vx: -(scrollSpeed * rand(0.72, 1.18) + (kind === "planet" ? -20 : 30)),
      vy: extra.vy ?? 0,
      rot: rand(0, Math.PI * 2),
      rotSpeed: kind === "asteroid" ? rand(-2.4, 2.4) : rand(-0.4, 0.4),
      seed: rand(1, 1000),
      variant: Math.floor(rand(0, 4)),
      planet: extra.planet ?? "gas",
      nearMissed: false,
      closest: 9999,
    };
  }

  private updateHazards(dt: number): void {
    for (const hazard of this.hazards) {
      hazard.x += hazard.vx * dt;
      hazard.y += hazard.vy * dt;
      hazard.rot += hazard.rotSpeed * dt;
      if (hazard.y < hazard.r * 0.4 || hazard.y > this.height - hazard.r * 0.4) {
        hazard.vy *= -1;
      }
      if (hazard.kind === "star") {
        const dx = this.donkey.x - hazard.x;
        const dy = this.donkey.y - hazard.y;
        const dist = Math.hypot(dx, dy);
        if (dist < hazard.r * 5.2 && dist > 1) {
          const pull = 38 * (1 - dist / (hazard.r * 5.2));
          this.donkey.vx += (dx / dist) * pull * dt;
          this.donkey.vy += (dy / dist) * pull * dt;
        }
      }
      const gap =
        Math.hypot(this.donkey.x - hazard.x, this.donkey.y - hazard.y) -
        this.hitRadius(hazard) -
        DONKEY_R;
      hazard.closest = Math.min(hazard.closest, gap);
      if (
        !hazard.nearMissed &&
        hazard.x + hazard.r < this.donkey.x - 8 &&
        hazard.closest > 0 &&
        hazard.closest < 28
      ) {
        hazard.nearMissed = true;
        this.nearMisses += 1;
        this.score += 50;
        this.sounds.push("nearMiss");
        this.float(this.donkey.x + 28, this.donkey.y - 30, "CLOSE CALL! +50", "#9be7ff");
        this.burst(this.donkey.x + 10, this.donkey.y, 10, "#9be7ff", 70);
      }
    }
    this.hazards = this.hazards.filter((hazard) => hazard.x > -hazard.r * 2.4);
  }

  private updatePickups(dt: number, scrollSpeed: number): void {
    for (const pickup of this.pickups) {
      pickup.x -= scrollSpeed * 0.92 * dt;
      pickup.bob += dt * 4;
      pickup.y += Math.sin(pickup.bob) * 10 * dt;
      if (this.magnet > 0 && pickup.kind === "carrot") {
        const dx = this.donkey.x - pickup.x;
        const dy = this.donkey.y - pickup.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 210 && dist > 1) {
          pickup.x += (dx / dist) * 260 * dt;
          pickup.y += (dy / dist) * 260 * dt;
        }
      }
    }
    this.pickups = this.pickups.filter((pickup) => pickup.x > -40);
  }

  private collide(): void {
    for (const pickup of this.pickups) {
      const dist = Math.hypot(this.donkey.x - pickup.x, this.donkey.y - pickup.y);
      if (dist < DONKEY_R + pickup.r) {
        pickup.x = -999;
        this.collect(pickup);
      }
    }

    if (this.invuln > 0) return;

    for (const hazard of this.hazards) {
      const dist = Math.hypot(this.donkey.x - hazard.x, this.donkey.y - hazard.y);
      if (dist < DONKEY_R + this.hitRadius(hazard)) {
        this.hit(hazard);
        break;
      }
    }
  }

  private collect(pickup: Pickup): void {
    if (pickup.kind === "carrot") {
      this.combo += 1;
      this.comboTimer = COMBO_WINDOW;
      this.carrots += 1;
      const gained = 100 * comboMultiplier(this.combo);
      this.score += gained;
      this.sounds.push("carrot");
      this.float(pickup.x, pickup.y - 10, `+${gained}`, "#ffd36a");
      this.burst(pickup.x, pickup.y, 16, "#ffbf4a", 120);
      return;
    }
    this.sounds.push(pickup.kind === "shield" ? "shield" : "power");
    this.burst(pickup.x, pickup.y, 20, "#c9a6ff", 130);
    if (pickup.kind === "shield") {
      this.shield = true;
      this.float(this.donkey.x, this.donkey.y - 36, "SHIELD!", "#9be7ff");
    } else if (pickup.kind === "magnet") {
      this.magnet = 6.5;
      this.float(this.donkey.x, this.donkey.y - 36, "MAGNET!", "#ff9ad5");
    } else {
      this.hyper = 4.2;
      this.invuln = Math.max(this.invuln, 0.5);
      this.float(this.donkey.x, this.donkey.y - 36, "HYPER-HOOF!", "#ffe08a");
      for (const hazard of this.hazards) {
        if (hazard.kind !== "asteroid") continue;
        const dist = Math.hypot(this.donkey.x - hazard.x, this.donkey.y - hazard.y);
        if (dist < 170) {
          hazard.x = -999;
          this.score += 25;
          this.burst(hazard.x, hazard.y, 12, "#d9c2a3", 110);
        }
      }
    }
  }

  private hit(hazard: Hazard): void {
    if (this.shield) {
      this.shield = false;
      this.invuln = 0.9;
      this.shake = 0.28;
      this.sounds.push("shieldPop");
      this.float(this.donkey.x, this.donkey.y - 34, "SHIELD POP", "#9be7ff");
      this.burst(this.donkey.x, this.donkey.y, 22, "#9be7ff", 150);
      hazard.x -= 30;
      return;
    }
    this.lives -= 1;
    this.combo = 0;
    this.invuln = HIT_INVULN;
    this.shake = 0.55;
    this.sounds.push("hit");
    this.burst(this.donkey.x, this.donkey.y, 28, "#ff8a6a", 180);
    this.donkey.vx -= 80;
    this.float(this.donkey.x, this.donkey.y - 34, this.lives > 0 ? "OOF!" : "SPLAT", "#ffb199");
    if (this.lives <= 0) {
      this.phase = "gameover";
      this.sounds.push("gameOver");
      if (this.score > this.highScore) {
        this.highScore = Math.floor(this.score);
        this.newBest = true;
      }
    }
  }

  hitRadius(hazard: Hazard): number {
    if (hazard.kind === "star") return hazard.r * 0.72;
    if (hazard.kind === "planet") return hazard.r * 0.82;
    return hazard.r * 0.7;
  }

  private spawnTrail(dt: number, boosting: boolean): void {
    const rate = boosting ? 46 : 18;
    if (Math.random() > rate * dt) return;
    this.particles.push({
      x: this.donkey.x - 26,
      y: this.donkey.y + 10 + rand(-4, 4),
      vx: rand(-90, -30) - (boosting ? 80 : 0),
      vy: rand(-18, 22),
      life: boosting ? 0.38 : 0.28,
      maxLife: boosting ? 0.38 : 0.28,
      size: boosting ? rand(3, 6) : rand(2, 4),
      color: boosting ? pick(["#ffe08a", "#9be7ff", "#ff9ad5"]) : pick(["#ffb15a", "#ff7a3a", "#ffe0a3"]),
      drag: 1.4,
      glow: true,
    });
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy *= Math.exp(-p.drag * dt);
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-280);
  }

  private updateFloaters(dt: number): void {
    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y += floater.vy * dt;
    }
    this.floaters = this.floaters.filter((floater) => floater.life > 0);
  }

  private updateBackdrop(dt: number): void {
    const speed = this.phase === "playing" ? 1 : 0.45;
    for (const star of this.stars) {
      star.x -= (18 + star.z * 70) * speed * dt;
      star.twinkle += dt * (1.4 + star.z);
      if (star.x < -4) {
        star.x = this.width + 4;
        star.y = rand(0, this.height);
      }
    }
    for (const nebula of this.nebulae) {
      nebula.x -= nebula.drift * speed * dt;
      if (nebula.x < -nebula.r) {
        nebula.x = this.width + nebula.r;
        nebula.y = rand(0, this.height);
      }
    }
    this.shooterTimer -= dt;
    if (this.shooterTimer <= 0) {
      this.shooters.push({
        x: rand(this.width * 0.3, this.width + 40),
        y: rand(10, this.height * 0.45),
        vx: rand(-520, -280),
        vy: rand(80, 180),
        life: 0.7,
        maxLife: 0.7,
      });
      this.shooterTimer = rand(1.6, 4.2);
    }
    for (const shooter of this.shooters) {
      shooter.life -= dt;
      shooter.x += shooter.vx * dt;
      shooter.y += shooter.vy * dt;
    }
    this.shooters = this.shooters.filter((shooter) => shooter.life > 0);
  }

  private seedBackdrop(): void {
    this.stars = Array.from({ length: 140 }, () => ({
      x: rand(0, this.width),
      y: rand(0, this.height),
      z: rand(0.15, 1),
      size: rand(0.6, 2.2),
      twinkle: rand(0, Math.PI * 2),
      hue: rand(190, 60),
    }));
    this.nebulae = Array.from({ length: 6 }, () => ({
      x: rand(0, this.width),
      y: rand(0, this.height),
      r: rand(90, 220),
      hue: pick([268, 198, 322, 24, 168]),
      drift: rand(8, 22),
      alpha: rand(0.08, 0.18),
    }));
  }

  private burst(x: number, y: number, count: number, color: string, speed: number): void {
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const mag = rand(speed * 0.3, speed);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        life: rand(0.28, 0.55),
        maxLife: 0.55,
        size: rand(2, 4.5),
        color,
        drag: 2.2,
        glow: true,
      });
    }
  }

  private float(x: number, y: number, text: string, color: string): void {
    this.floaters.push({
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
      vy: -36,
    });
  }

  private playTop(): number {
    const compact = this.height < 740 || this.width < 820;
    return compact ? 150 : 88;
  }

  private playBottom(): number {
    const compact = this.height < 740 || this.width < 820;
    return this.height - (compact ? 150 : 48);
  }

  private clampDonkey(): void {
    const compact = this.height < 740 || this.width < 820;
    const padX = compact ? 56 : 48;
    const padTop = compact ? 204 : 112;
    const padBottom = compact ? 172 : 56;
    if (this.donkey.x < padX) {
      this.donkey.x = padX;
      this.donkey.vx = Math.max(0, this.donkey.vx);
    }
    if (this.donkey.x > this.width - padX) {
      this.donkey.x = this.width - padX;
      this.donkey.vx = Math.min(0, this.donkey.vx);
    }
    if (this.donkey.y < padTop) {
      this.donkey.y = padTop;
      this.donkey.vy = Math.max(0, this.donkey.vy);
    }
    if (this.donkey.y > this.height - padBottom) {
      this.donkey.y = this.height - padBottom;
      this.donkey.vy = Math.min(0, this.donkey.vy);
    }
  }

  private freshDonkey(): Donkey {
    return {
      x: this.width * 0.24,
      y: this.height * 0.5,
      vx: 0,
      vy: 0,
      tilt: 0,
      flap: 0,
      blink: 3,
    };
  }

  private freshInput(): InputState {
    return {
      up: false,
      down: false,
      left: false,
      right: false,
      boost: false,
      pointerActive: false,
      pointerX: 0,
      pointerY: 0,
      stickX: 0,
      stickY: 0,
    };
  }
}
