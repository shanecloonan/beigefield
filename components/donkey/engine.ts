import { buildRaceCard, nextRaceSeed } from "./field";
import { mulberry32, randRange } from "./rng";
import {
  FIELD_SIZE,
  FURLONG_UNITS,
  TRACK_FURLONGS,
  TRACK_LENGTH,
  clamp,
  lengthsBehind,
  lerp,
  ordinal,
  type DistantPlanet,
  type FinishRow,
  type Floater,
  type Hazard,
  type HudSnapshot,
  type InputState,
  type Nebula,
  type Particle,
  type Phase,
  type RaceCard,
  type RunnerState,
  type ShootingStar,
  type SoundName,
  type Standing,
  type StarLayer,
} from "./types";

const COUNTDOWN = 3;
const GATE_WINDOW_PERFECT = 0.28;
const GATE_WINDOW_GOOD = 0.62;
const LANE_COUNT = FIELD_SIZE;
const BOOST_DRAIN = 0.2;
const BASE_DRAIN = 0.016;
const STAMINA_RECOVER = 0.045;

export class DonkeyEngine {
  width = 390;
  height = 844;
  phase: Phase = "card";
  time = 0;
  raceTime = 0;
  countdown = COUNTDOWN;
  gateOpen = false;
  breakResolved = false;
  card: RaceCard = buildRaceCard(Date.now() >>> 0, 1);
  runners: RunnerState[] = [];
  hazards: Hazard[] = [];
  particles: Particle[] = [];
  floaters: Floater[] = [];
  stars: StarLayer[] = [];
  nebulae: Nebula[] = [];
  planets: DistantPlanet[] = [];
  shooters: ShootingStar[] = [];
  input: InputState = this.freshInput();
  cameraX = 0;
  shake = 0;
  photoFlash = 0;
  photoFinish = false;
  muted = false;
  wins = 0;
  races = 0;
  sounds: SoundName[] = [];
  results: FinishRow[] = [];
  playfieldTop = 72;
  playfieldBottom = 120;
  private rng = mulberry32(1);
  private nextId = 1;
  private boostLatch = false;
  private shooterTimer = 1.6;
  private hazardTimer = 0.8;
  private lastTick = 4;
  private draftPing = 0;
  private playerBrokeAt: number | null = null;

  constructor(seed = 0xc0ffee) {
    this.card = buildRaceCard(seed, 1);
    this.rng = mulberry32(seed ^ 0xa5a5);
    this.seedBackdrop();
    this.resetRunners();
  }

  resize(width: number, height: number): void {
    this.width = Math.max(320, width);
    this.height = Math.max(320, height);
    const portrait = this.height >= this.width;
    this.playfieldTop = portrait ? 86 : 108;
    this.playfieldBottom = portrait ? 118 : 86;
    if (this.stars.length === 0) this.seedBackdrop();
  }

  setRecord(wins: number, races: number): void {
    this.wins = Math.max(0, Math.floor(wins));
    this.races = Math.max(0, Math.floor(races));
  }

  snapshot(): HudSnapshot {
    const player = this.player();
    const standings = this.standings();
    const position = standings.find((row) => row.post === player.post)?.place ?? this.card.fieldSize;
    const remaining = Math.max(0, TRACK_LENGTH - player.x);
    const cardRunner = this.card.runners.find((runner) => runner.post === player.post);
    return {
      phase: this.phase,
      muted: this.muted,
      raceNumber: this.card.raceNumber,
      trackName: this.card.track.name,
      trackBlurb: this.card.track.blurb,
      runners: this.card.runners,
      playerPost: player.post,
      playerName: player.name,
      playerOdds: cardRunner?.odds ?? "—",
      position,
      fieldSize: this.card.fieldSize,
      furlongsLeft: remaining / FURLONG_UNITS,
      stamina: player.stamina,
      boost: player.stamina,
      boostReady: player.stamina > 0.12 && player.stumble <= 0,
      drafting: player.drafting,
      countdown: this.countdown,
      gateOpen: this.gateOpen,
      breakHint: this.breakHint(),
      standings,
      results: this.results,
      photoFinish: this.photoFinish,
      playerPlace: this.results.find((row) => row.isDonkey)?.place ?? position,
      playerTime: player.finishTime ?? this.raceTime,
      winningOdds: this.results[0]?.odds ?? "—",
      wins: this.wins,
      races: this.races,
    };
  }

  dealNextRace(): void {
    const seed = nextRaceSeed(this.card.seed, this.card.raceNumber + 1);
    this.card = buildRaceCard(seed, this.card.raceNumber + 1);
    this.rng = mulberry32(seed ^ 0xa5a5);
    this.phase = "card";
    this.results = [];
    this.photoFinish = false;
    this.photoFlash = 0;
    this.resetRunners();
    this.hazards = [];
    this.particles = [];
    this.floaters = [];
    this.cameraX = 0;
  }

  enterGate(): void {
    if (this.phase !== "card" && this.phase !== "finish") return;
    if (this.phase === "finish") this.dealNextRace();
    this.phase = "gate";
    this.countdown = COUNTDOWN;
    this.gateOpen = false;
    this.breakResolved = false;
    this.playerBrokeAt = null;
    this.raceTime = 0;
    this.lastTick = 4;
    this.resetRunners();
    this.hazards = [];
    this.cameraX = 0;
    this.sounds.push("start");
  }

  requestBreak(): void {
    if (this.phase !== "gate") return;
    if (!this.gateOpen) {
      this.stumblePlayer(0.55, "EARLY!");
      this.breakResolved = true;
      return;
    }
    if (this.playerBrokeAt == null) {
      this.playerBrokeAt = this.raceTime;
      this.resolvePlayerBreak();
    }
  }

  togglePause(): void {
    if (this.phase === "racing") this.phase = "paused";
    else if (this.phase === "paused") this.phase = "racing";
  }

  requestBoost(): void {
    this.input.boost = true;
  }

  nudgeLane(delta: number): void {
    const player = this.player();
    player.targetLane = clamp(Math.round(player.targetLane) + delta, 0, LANE_COUNT - 1);
    this.sounds.push("lane");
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
    this.photoFlash = Math.max(0, this.photoFlash - step * 2.4);
    this.shake = Math.max(0, this.shake - step * 2.6);

    if (this.phase === "card" || this.phase === "finish") {
      this.idleParade(step);
      this.updateParticles(step);
      this.updateFloaters(step);
      return;
    }

    if (this.phase === "paused") {
      this.updateParticles(step);
      this.updateFloaters(step);
      return;
    }

    if (this.phase === "gate") {
      this.updateGate(step);
      this.updateParticles(step);
      this.updateFloaters(step);
      return;
    }

    this.raceTime += step;
    this.updatePlayerInput(step);
    this.updateRunners(step);
    this.spawnHazards(step);
    this.updateHazards(step);
    this.collide();
    this.spawnWakes(step);
    this.updateCamera(step);
    this.updateParticles(step);
    this.updateFloaters(step);
    this.checkFinish();
  }

  laneY(lane: number): number {
    const top = this.playfieldTop;
    const bottom = this.height - this.playfieldBottom;
    const span = Math.max(80, bottom - top);
    return top + (lane + 0.5) * (span / LANE_COUNT);
  }

  worldToScreen(x: number): number {
    return x - this.cameraX;
  }

  player(): RunnerState {
    return this.runners.find((runner) => runner.isDonkey) ?? this.runners[0]!;
  }

  standings(): Standing[] {
    const ordered = this.runners.slice().sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime ?? 0) - (b.finishTime ?? 0);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.x - a.x;
    });
    return ordered.map((runner, index) => ({
      post: runner.post,
      name: runner.name,
      isDonkey: runner.isDonkey,
      place: index + 1,
      x: runner.x,
      finished: runner.finished,
      finishTime: runner.finishTime,
      odds: this.card.runners.find((card) => card.post === runner.post)?.odds ?? "—",
    }));
  }

  private updateGate(dt: number): void {
    this.countdown -= dt;
    const tick = Math.ceil(this.countdown);
    if (tick < this.lastTick && tick >= 1) {
      this.lastTick = tick;
      this.sounds.push("tick");
    }
    this.idleParade(dt);
    if (!this.gateOpen && this.countdown <= 0) {
      this.gateOpen = true;
      this.raceTime = 0;
      this.sounds.push("gate");
      this.float(this.width * 0.5, this.height * 0.28, "GO!", "#ffe08a");
    }
    if (this.gateOpen) {
      this.raceTime += dt;
      if (!this.breakResolved && this.raceTime > GATE_WINDOW_GOOD + 0.42) {
        this.stumblePlayer(0.42, "LATE!");
        this.breakResolved = true;
        this.player().breakQuality = 0.55;
      }
      if (this.breakResolved || this.playerBrokeAt != null) {
        this.phase = "racing";
        this.raceTime = 0;
        this.launchField();
      }
    }
  }

  private resolvePlayerBreak(): void {
    const delay = this.playerBrokeAt ?? 1;
    const player = this.player();
    if (delay <= GATE_WINDOW_PERFECT) {
      player.breakQuality = 1.12 + player.stats.gate / 400;
      this.float(this.width * 0.42, this.laneY(player.lane) - 36, "PERFECT BREAK", "#9be7ff");
    } else if (delay <= GATE_WINDOW_GOOD) {
      player.breakQuality = 0.92 + player.stats.gate / 500;
      this.float(this.width * 0.42, this.laneY(player.lane) - 36, "CLEAN BREAK", "#ffe08a");
    } else {
      player.breakQuality = 0.62;
      this.stumblePlayer(0.3, "LATE!");
    }
    this.breakResolved = true;
  }

  private launchField(): void {
    for (const runner of this.runners) {
      if (!runner.isDonkey) {
        const skill = runner.stats.gate / 100;
        runner.breakQuality = 0.72 + skill * 0.38 + randRange(this.rng, -0.06, 0.08);
      }
      runner.speed = 38 + runner.breakQuality * 42;
    }
  }

  private updatePlayerInput(dt: number): void {
    const player = this.player();
    if (this.input.swipeLane != null) {
      player.targetLane = clamp(this.input.swipeLane, 0, LANE_COUNT - 1);
    } else {
      if (this.input.up) player.targetLane = clamp(player.targetLane - dt * 3.4, 0, LANE_COUNT - 1);
      if (this.input.down) player.targetLane = clamp(player.targetLane + dt * 3.4, 0, LANE_COUNT - 1);
    }

    if (this.input.pointerActive) {
      const lane = this.laneFromY(this.input.pointerY);
      player.targetLane = lane;
    }

    this.tryBoost(player);
  }

  private tryBoost(player: RunnerState): boolean {
    const pressed = this.input.boost;
    if (pressed && player.stamina > 0.08 && player.stumble <= 0 && this.phase === "racing") {
      if (!this.boostLatch) {
        this.sounds.push("boost");
        this.boostLatch = true;
      }
      player.boostTime = 0.12;
      return true;
    }
    if (!pressed) this.boostLatch = false;
    return player.boostTime > 0;
  }

  private updateRunners(dt: number): void {
    for (const runner of this.runners) {
      if (runner.finished) {
        runner.x += runner.speed * dt * 0.35;
        runner.gallop += dt * 8;
        continue;
      }

      runner.blink -= dt;
      if (runner.blink < -0.12) runner.blink = randRange(this.rng, 2.1, 4.6);
      runner.stumble = Math.max(0, runner.stumble - dt);
      runner.boostTime = Math.max(0, runner.boostTime - dt);

      if (!runner.isDonkey) this.updateAi(runner, dt);

      runner.lane = lerp(runner.lane, runner.targetLane, 1 - Math.exp(-8.5 * dt));
      runner.drafting = this.isDrafting(runner);

      const condition = this.conditionSpeed(runner);
      const staminaFactor = 0.86 + runner.stamina * 0.14;
      const gateFactor = this.raceTime < 1.4 ? runner.breakQuality : 1;
      let target =
        (92 + runner.stats.speed * 0.28) * staminaFactor * condition * gateFactor;

      if (runner.drafting) {
        target *= 1.07 + runner.stats.draft / 900;
      }
      if (runner.boostTime > 0) {
        target *= 1.16 + runner.stats.stamina / 1400;
      }
      if (runner.stumble > 0) target *= 0.62;

      const postDrag = this.postDrag(runner);
      target *= postDrag;

      const accel = 46 + runner.stats.gate * 0.35;
      runner.speed = lerp(runner.speed, target, 1 - Math.exp(-accel * dt * 0.08));
      runner.x += runner.speed * dt;

      const drain =
        BASE_DRAIN * dt * (1.15 - runner.stats.stamina / 180) +
        (runner.boostTime > 0 ? BOOST_DRAIN * dt : 0) +
        (this.card.track.id === "crosswind" ? 0.02 * dt : 0) +
        (runner.drafting ? -0.03 * dt : 0);
      const recover = runner.boostTime > 0 ? 0 : STAMINA_RECOVER * dt;
      runner.stamina = clamp(runner.stamina - drain + recover, 0, 1);

      const cadence = 9.2 + runner.speed * 0.035 + (runner.boostTime > 0 ? 3 : 0);
      runner.gallop += dt * cadence;

      if (runner.x >= TRACK_LENGTH && !runner.finished) {
        runner.finished = true;
        runner.finishTime = this.raceTime;
        if (runner.isDonkey) {
          this.sounds.push("finish");
          this.photoFlash = 1;
        }
      }
    }

    if (this.player().drafting) {
      this.draftPing -= dt;
      if (this.draftPing <= 0) {
        this.draftPing = 1.4;
        this.sounds.push("draft");
      }
    }
  }

  private updateAi(runner: RunnerState, dt: number): void {
    const hazard = this.hazards.find(
      (item) =>
        !item.hit &&
        item.x > runner.x + 20 &&
        item.x < runner.x + 160 &&
        Math.abs(item.lane - runner.lane) < 0.55,
    );
    if (hazard) {
      const dir = runner.lane < LANE_COUNT / 2 ? 1 : -1;
      runner.targetLane = clamp(Math.round(runner.lane) + dir, 0, LANE_COUNT - 1);
    } else {
      const pack = this.runners
        .filter((other) => other.post !== runner.post && other.x > runner.x && other.x < runner.x + 150)
        .sort((a, b) => a.x - b.x)[0];
      if (pack && runner.stats.draft > 60 && this.rng() < 0.02) {
        runner.targetLane = pack.lane;
      } else if (this.rng() < 0.008) {
        runner.targetLane = clamp(runner.preferredLane + randRange(this.rng, -0.4, 0.4), 0, LANE_COUNT - 1);
      }
    }

    const remaining = TRACK_LENGTH - runner.x;
    if (
      !runner.aiBoosted &&
      remaining < FURLONG_UNITS * 1.7 &&
      runner.stamina > 0.34 &&
      runner.stats.stamina > 55
    ) {
      runner.boostTime = 0.85 + runner.stats.stamina / 180;
      runner.aiBoosted = true;
    }
    void dt;
  }

  private isDrafting(runner: RunnerState): boolean {
    return this.runners.some((other) => {
      if (other.post === runner.post || other.finished) return false;
      const gap = other.x - runner.x;
      return gap > 18 && gap < 92 && Math.abs(other.lane - runner.lane) < 0.42;
    });
  }

  private conditionSpeed(runner: RunnerState): number {
    switch (this.card.track.id) {
      case "tailwind":
        return 1.04 + (runner.post >= this.card.fieldSize - 1 ? 0.05 : 0) + runner.stats.speed / 1800;
      case "crosswind":
        return 0.96 + runner.stats.stamina / 1400 - Math.abs(runner.lane - 3.5) * 0.012;
      case "meteor":
        return 0.98 + runner.stats.gate / 2000;
      default:
        return 1;
    }
  }

  private postDrag(runner: RunnerState): number {
    const post = runner.post;
    const wide = post >= this.card.fieldSize - 1;
    const inside = post <= 2;
    switch (this.card.track.id) {
      case "clear":
        return inside ? 1.025 : wide ? 0.975 : 1;
      case "tailwind":
        return wide ? 1.04 : inside ? 0.97 : 1;
      case "crosswind":
        return wide ? 0.94 : inside ? 0.975 : 1.02;
      case "meteor":
        return inside ? 0.96 : 1.01;
    }
  }

  private spawnHazards(dt: number): void {
    this.hazardTimer -= dt;
    if (this.hazardTimer > 0) return;
    const density = this.card.track.hazardDensity;
    this.hazardTimer = randRange(this.rng, 0.42, 0.9) / density;
    const player = this.player();
    if (player.x < 180 || player.x > TRACK_LENGTH - 120) return;
    const lane = Math.floor(randRange(this.rng, 0, LANE_COUNT));
    const kindRoll = this.rng();
    const kind = kindRoll < 0.5 ? "meteor" : kindRoll < 0.82 ? "turbulence" : "ion";
    this.hazards.push({
      id: this.nextId++,
      kind,
      x: player.x + randRange(this.rng, 160, 340),
      lane,
      r: kind === "meteor" ? randRange(this.rng, 14, 22) : randRange(this.rng, 18, 28),
      vx: kind === "meteor" ? randRange(this.rng, -18, 12) : 0,
      spin: randRange(this.rng, 0, Math.PI * 2),
      hit: false,
    });
  }

  private updateHazards(dt: number): void {
    for (const hazard of this.hazards) {
      hazard.x += hazard.vx * dt;
      hazard.spin += dt * 2.4;
    }
    const tail = Math.min(...this.runners.map((runner) => runner.x));
    this.hazards = this.hazards.filter((hazard) => hazard.x > tail - 80 && hazard.x < TRACK_LENGTH + 40);
  }

  private collide(): void {
    for (const runner of this.runners) {
      if (runner.finished || runner.stumble > 0) continue;
      for (const hazard of this.hazards) {
        if (hazard.hit) continue;
        if (Math.abs(hazard.lane - runner.lane) > 0.48) continue;
        if (Math.abs(hazard.x - runner.x) > hazard.r + 22) continue;
        hazard.hit = runner.isDonkey;
        runner.stumble = hazard.kind === "turbulence" ? 0.38 : 0.55;
        runner.speed *= 0.7;
        runner.stamina = clamp(runner.stamina - 0.08, 0, 1);
        if (runner.isDonkey) {
          this.shake = 0.4;
          this.sounds.push("hit");
          this.float(
            this.worldToScreen(runner.x),
            this.laneY(runner.lane) - 30,
            hazard.kind === "ion" ? "ION HIT" : "CLIPPED!",
            "#ffb199",
          );
        }
      }
    }
  }

  private checkFinish(): void {
    const player = this.player();
    const allDone = this.runners.every((runner) => runner.finished);
    if (!player.finished && !allDone) return;
    if (!player.finished) return;

    const unfinished = this.runners.filter((runner) => !runner.finished);
    if (unfinished.length > 0 && this.raceTime < (player.finishTime ?? 0) + 2.4) return;

    for (const runner of unfinished) {
      runner.finished = true;
      runner.finishTime = this.raceTime + (TRACK_LENGTH - runner.x) / Math.max(40, runner.speed);
    }

    const ordered = this.runners.slice().sort((a, b) => (a.finishTime ?? 99) - (b.finishTime ?? 99));
    const winner = ordered[0]!;
    const second = ordered[1];
    this.photoFinish = Boolean(second && Math.abs((second.finishTime ?? 0) - (winner.finishTime ?? 0)) < 0.12);
    if (this.photoFinish) {
      this.sounds.push("photo");
      this.photoFlash = 1;
    }

    this.results = ordered.map((runner, index) => ({
      place: index + 1,
      post: runner.post,
      name: runner.name,
      isDonkey: runner.isDonkey,
      time: runner.finishTime ?? this.raceTime,
      margin: lengthsBehind(winner.finishTime ?? 0, runner.finishTime ?? 0, winner.speed),
      odds: this.card.runners.find((card) => card.post === runner.post)?.odds ?? "—",
    }));

    this.races += 1;
    if (this.results[0]?.isDonkey) this.wins += 1;
    this.phase = "finish";
    this.sounds.push("gameOver");
  }

  private updateCamera(dt: number): void {
    const player = this.player();
    const lookAhead = this.width * (this.height >= this.width ? 0.3 : 0.22);
    const target = player.x - lookAhead;
    this.cameraX = lerp(this.cameraX, Math.max(0, target), 1 - Math.exp(-6 * dt));
  }

  private idleParade(dt: number): void {
    for (const runner of this.runners) {
      runner.gallop += dt * 7.5;
      runner.blink -= dt;
      if (runner.blink < -0.12) runner.blink = randRange(this.rng, 2.2, 4.8);
      runner.x = 70 + runner.post * 8;
    }
    this.cameraX = 0;
  }

  private spawnWakes(dt: number): void {
    for (const runner of this.runners) {
      const rate = runner.boostTime > 0 ? 28 : runner.drafting ? 16 : 10;
      if (this.rng() > rate * dt) continue;
      this.particles.push({
        x: runner.x - 28,
        y: this.laneY(runner.lane) + randRange(this.rng, -6, 8),
        vx: randRange(this.rng, -70, -24) - runner.speed * 0.15,
        vy: randRange(this.rng, -10, 10),
        life: runner.boostTime > 0 ? 0.34 : 0.24,
        maxLife: 0.34,
        size: runner.boostTime > 0 ? randRange(this.rng, 2.4, 4.8) : randRange(this.rng, 1.4, 3),
        color: runner.isDonkey
          ? runner.boostTime > 0
            ? "#ffe08a"
            : "#d7c4a6"
          : runner.silks.primary,
        drag: 1.6,
        glow: true,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-p.drag * dt);
      p.vy *= Math.exp(-p.drag * dt);
    }
    this.particles = this.particles.filter((p) => p.life > 0).slice(-260);
  }

  private updateFloaters(dt: number): void {
    for (const floater of this.floaters) {
      floater.life -= dt;
      floater.y += floater.vy * dt;
    }
    this.floaters = this.floaters.filter((floater) => floater.life > 0);
  }

  private updateBackdrop(dt: number): void {
    const speed = this.phase === "racing" ? 1 : 0.4;
    const scroll = this.phase === "racing" ? this.player().speed * 0.18 : 18;
    for (const star of this.stars) {
      star.x -= (12 + star.z * 46 + scroll * star.z) * speed * dt;
      star.twinkle += dt * (1.4 + star.z);
      if (star.x < -4) {
        star.x = this.width + 4;
        star.y = randRange(this.rng, 0, this.height);
      }
    }
    for (const nebula of this.nebulae) {
      nebula.x -= nebula.drift * speed * dt;
      if (nebula.x < -nebula.r) {
        nebula.x = this.width + nebula.r;
        nebula.y = randRange(this.rng, 0, this.height);
      }
    }
    for (const planet of this.planets) {
      planet.x -= planet.drift * speed * dt;
      if (planet.x < -planet.r * 2) {
        planet.x = this.width + planet.r * 2;
        planet.y = randRange(this.rng, 40, this.height * 0.45);
      }
    }
    this.shooterTimer -= dt;
    if (this.shooterTimer <= 0) {
      this.shooters.push({
        x: randRange(this.rng, this.width * 0.3, this.width + 40),
        y: randRange(this.rng, 10, this.height * 0.4),
        vx: randRange(this.rng, -520, -280),
        vy: randRange(this.rng, 80, 180),
        life: 0.7,
        maxLife: 0.7,
      });
      this.shooterTimer = randRange(this.rng, 1.8, 4.4);
    }
    for (const shooter of this.shooters) {
      shooter.life -= dt;
      shooter.x += shooter.vx * dt;
      shooter.y += shooter.vy * dt;
    }
    this.shooters = this.shooters.filter((shooter) => shooter.life > 0);
  }

  private seedBackdrop(): void {
    this.stars = Array.from({ length: 150 }, () => ({
      x: randRange(this.rng, 0, this.width),
      y: randRange(this.rng, 0, this.height),
      z: randRange(this.rng, 0.15, 1),
      size: randRange(this.rng, 0.6, 2.2),
      twinkle: randRange(this.rng, 0, Math.PI * 2),
    }));
    this.nebulae = Array.from({ length: 6 }, () => ({
      x: randRange(this.rng, 0, this.width),
      y: randRange(this.rng, 0, this.height),
      r: randRange(this.rng, 90, 220),
      hue: pickHue(this.rng),
      drift: randRange(this.rng, 8, 22),
      alpha: randRange(this.rng, 0.08, 0.18),
    }));
    this.planets = Array.from({ length: 3 }, (_, i) => ({
      x: randRange(this.rng, 40, this.width),
      y: 50 + i * 70,
      r: randRange(this.rng, 18, 42),
      hue: pickHue(this.rng),
      ring: i === 1,
      drift: randRange(this.rng, 4, 10),
    }));
  }

  private resetRunners(): void {
    this.runners = this.card.runners.map((card) => ({
      post: card.post,
      name: card.name,
      isDonkey: card.isDonkey,
      coat: card.coat,
      silks: card.silks,
      stats: card.stats,
      x: 86,
      lane: card.post - 1,
      targetLane: card.post - 1,
      speed: 0,
      stamina: 1,
      gallop: card.post * 0.4,
      blink: 2 + card.post * 0.2,
      finished: false,
      finishTime: null,
      breakQuality: 1,
      drafting: false,
      boostTime: 0,
      stumble: 0,
      preferredLane: card.post - 1,
      aiBoosted: false,
    }));
  }

  private stumblePlayer(duration: number, label: string): void {
    const player = this.player();
    player.stumble = duration;
    player.breakQuality = Math.min(player.breakQuality, 0.58);
    this.sounds.push("hit");
    this.float(this.width * 0.45, this.laneY(player.lane) - 34, label, "#ffb199");
  }

  private breakHint(): string {
    if (this.phase !== "gate") return "";
    if (!this.gateOpen) return "Wait for the gate";
    return "Tap to break";
  }

  private laneFromY(y: number): number {
    const top = this.playfieldTop;
    const bottom = this.height - this.playfieldBottom;
    const span = Math.max(80, bottom - top);
    return clamp(((y - top) / span) * LANE_COUNT - 0.5, 0, LANE_COUNT - 1);
  }

  private float(x: number, y: number, text: string, color: string): void {
    this.floaters.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      vy: -32,
    });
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
      swipeLane: null,
    };
  }
}

function pickHue(rng: () => number): number {
  const hues = [268, 198, 322, 24, 168];
  return hues[Math.floor(rng() * hues.length)] ?? 220;
}

export function simulateHeadlessRace(seed: number, steps = 2400): DonkeyEngine {
  const engine = new DonkeyEngine(seed);
  engine.resize(390, 844);
  engine.enterGate();
  for (let i = 0; i < 180; i += 1) {
    engine.step(1 / 30);
    if (engine.gateOpen) break;
  }
  engine.requestBreak();
  for (let i = 0; i < steps; i += 1) {
    if (engine.phase === "racing") {
      const player = engine.player();
      engine.input.swipeLane = player.preferredLane;
      if (TRACK_LENGTH - player.x < FURLONG_UNITS * 1.6) engine.input.boost = true;
      else engine.input.boost = false;
    }
    engine.step(1 / 30);
    if (engine.phase === "finish") break;
  }
  return engine;
}

export { ordinal, TRACK_FURLONGS, TRACK_LENGTH };
