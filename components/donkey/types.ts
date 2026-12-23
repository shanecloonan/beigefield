export type Phase = "title" | "playing" | "paused" | "gameover";

export type HazardKind = "asteroid" | "star" | "planet";
export type PickupKind = "carrot" | "shield" | "magnet" | "hyper";
export type PlanetVariant = "gas" | "moon" | "ice";
export type SoundName =
  | "boost"
  | "carrot"
  | "shield"
  | "shieldPop"
  | "hit"
  | "nearMiss"
  | "power"
  | "start"
  | "gameOver"
  | "sector";

export interface Vec {
  x: number;
  y: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  drag: number;
  glow: boolean;
}

export interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  vy: number;
}

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  seed: number;
  variant: number;
  planet: PlanetVariant;
  nearMissed: boolean;
  closest: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  r: number;
  bob: number;
}

export interface StarLayer {
  x: number;
  y: number;
  z: number;
  size: number;
  twinkle: number;
  hue: number;
}

export interface Nebula {
  x: number;
  y: number;
  r: number;
  hue: number;
  drift: number;
  alpha: number;
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface Donkey {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  flap: number;
  blink: number;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  boost: boolean;
  pointerActive: boolean;
  pointerX: number;
  pointerY: number;
  stickX: number;
  stickY: number;
}

export interface HudSnapshot {
  phase: Phase;
  score: number;
  highScore: number;
  combo: number;
  multiplier: number;
  lives: number;
  shield: boolean;
  magnet: number;
  hyper: number;
  sector: string;
  muted: boolean;
  boost: number;
  boostReady: boolean;
  carrots: number;
  distance: number;
  nearMisses: number;
  newBest: boolean;
}

export const HIGH_SCORE_KEY = "beigefield-donkey-highscore";
export const MUTE_KEY = "beigefield-donkey-muted";

export const SECTORS = [
  { at: 0, name: "Lunar Pasture" },
  { at: 900, name: "Nebula Drift" },
  { at: 2000, name: "Asteroid Belt" },
  { at: 3400, name: "Supernova Run" },
] as const;

export function sectorForDistance(distance: number): string {
  let name: string = SECTORS[0].name;
  for (const sector of SECTORS) {
    if (distance >= sector.at) name = sector.name;
  }
  return name;
}

export function comboMultiplier(combo: number): number {
  if (combo >= 12) return 5;
  if (combo >= 8) return 4;
  if (combo >= 5) return 3;
  if (combo >= 3) return 2;
  return 1;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)] as T;
}
