export type Phase = "card" | "gate" | "racing" | "paused" | "finish";

export type TrackId = "clear" | "tailwind" | "crosswind" | "meteor";

export type CoatId =
  | "bay"
  | "chestnut"
  | "dappleGray"
  | "black"
  | "palomino"
  | "gray"
  | "roan"
  | "buckskin"
  | "donkeyDun";

export type HazardKind = "meteor" | "turbulence" | "ion";

export type SoundName =
  | "boost"
  | "hit"
  | "nearMiss"
  | "start"
  | "gameOver"
  | "gate"
  | "tick"
  | "finish"
  | "photo"
  | "draft"
  | "lane";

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

export interface StarLayer {
  x: number;
  y: number;
  z: number;
  size: number;
  twinkle: number;
}

export interface Nebula {
  x: number;
  y: number;
  r: number;
  hue: number;
  drift: number;
  alpha: number;
}

export interface DistantPlanet {
  x: number;
  y: number;
  r: number;
  hue: number;
  ring: boolean;
  drift: number;
}

export interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface SilkColors {
  primary: string;
  secondary: string;
  cap: string;
}

export interface RunnerStats {
  gate: number;
  speed: number;
  stamina: number;
  draft: number;
}

export interface RunnerCard {
  post: number;
  name: string;
  isDonkey: boolean;
  coat: CoatId;
  silks: SilkColors;
  stats: RunnerStats;
  rating: number;
  winProb: number;
  odds: string;
  decimalOdds: number;
  factors: string[];
  postNote: string;
}

export interface TrackCondition {
  id: TrackId;
  name: string;
  blurb: string;
  weights: RunnerStats;
  hazardDensity: number;
  crosswind: number;
}

export interface RaceCard {
  seed: number;
  raceNumber: number;
  fieldSize: number;
  track: TrackCondition;
  runners: RunnerCard[];
  playerPost: number;
}

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  lane: number;
  r: number;
  vx: number;
  spin: number;
  hit: boolean;
}

export interface RunnerState {
  post: number;
  name: string;
  isDonkey: boolean;
  coat: CoatId;
  silks: SilkColors;
  stats: RunnerStats;
  x: number;
  lane: number;
  targetLane: number;
  speed: number;
  stamina: number;
  gallop: number;
  blink: number;
  finished: boolean;
  finishTime: number | null;
  breakQuality: number;
  drafting: boolean;
  boostTime: number;
  stumble: number;
  preferredLane: number;
  aiBoosted: boolean;
}

export interface Standing {
  post: number;
  name: string;
  isDonkey: boolean;
  place: number;
  x: number;
  finished: boolean;
  finishTime: number | null;
  odds: string;
}

export interface FinishRow {
  place: number;
  post: number;
  name: string;
  isDonkey: boolean;
  time: number;
  margin: string;
  odds: string;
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
  swipeLane: number | null;
}

export interface HudSnapshot {
  phase: Phase;
  muted: boolean;
  raceNumber: number;
  trackName: string;
  trackBlurb: string;
  runners: RunnerCard[];
  playerPost: number;
  playerName: string;
  playerOdds: string;
  position: number;
  fieldSize: number;
  furlongsLeft: number;
  stamina: number;
  boost: number;
  boostReady: boolean;
  drafting: boolean;
  countdown: number;
  gateOpen: boolean;
  breakHint: string;
  standings: Standing[];
  results: FinishRow[];
  photoFinish: boolean;
  playerPlace: number;
  playerTime: number;
  winningOdds: string;
  wins: number;
  races: number;
}

export const HIGH_SCORE_KEY = "beigefield-donkey-highscore";
export const MUTE_KEY = "beigefield-donkey-muted";
export const RECORD_KEY = "beigefield-donkey-record";

export const FIELD_SIZE = 8;
export const TRACK_FURLONGS = 8;
export const FURLONG_UNITS = 420;
export const TRACK_LENGTH = TRACK_FURLONGS * FURLONG_UNITS;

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

export function ordinal(place: number): string {
  const mod100 = place % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${place}th`;
  switch (place % 10) {
    case 1:
      return `${place}st`;
    case 2:
      return `${place}nd`;
    case 3:
      return `${place}rd`;
    default:
      return `${place}th`;
  }
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe - mins * 60;
  if (mins <= 0) return `${secs.toFixed(2)}s`;
  return `${mins}:${secs.toFixed(2).padStart(5, "0")}`;
}

export function lengthsBehind(winnerTime: number, time: number, winnerSpeed: number): string {
  if (time <= winnerTime + 0.0005) return "—";
  const lengths = ((time - winnerTime) * winnerSpeed) / 18;
  if (lengths < 0.2) return "nose";
  if (lengths < 0.4) return "head";
  if (lengths < 0.7) return "neck";
  if (lengths < 1.15) return "½ len";
  return `${lengths.toFixed(1)} len`;
}
