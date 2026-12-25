import { applyOdds, TRACKS } from "./odds";
import { mulberry32, pickRng, randInt, randRange, shuffleInPlace } from "./rng";
import {
  FIELD_SIZE,
  type CoatId,
  type RaceCard,
  type RunnerStats,
  type SilkColors,
  type TrackId,
} from "./types";

const HORSE_NAMES = [
  "Nebula Bay",
  "Solar Flare",
  "Ion Dancer",
  "Comet Tail",
  "Orbit Queen",
  "Pulsar Gold",
  "Void Runner",
  "Starboard",
  "Lunar Silk",
  "Quasar Kid",
  "Meteor Maid",
  "Astro Prince",
  "Nova Drift",
  "Cosmic Ember",
  "Galactic Gem",
  "Photon Dash",
  "Eclipse",
  "Redshift",
  "Aphelion",
  "Zenith",
];

const DONKEY_NAMES = ["Orbit Bray", "Star Burro", "Nebula Jack", "Comet Donk", "Lunar Bray"];

const HORSE_COATS: CoatId[] = [
  "bay",
  "chestnut",
  "dappleGray",
  "black",
  "palomino",
  "gray",
  "roan",
  "buckskin",
];

const SILKS: SilkColors[] = [
  { primary: "#e23b3b", secondary: "#f4f0e6", cap: "#e23b3b" },
  { primary: "#1f6feb", secondary: "#f4d35e", cap: "#1f6feb" },
  { primary: "#2ea44f", secondary: "#f4f0e6", cap: "#1b7a38" },
  { primary: "#f0c14a", secondary: "#1b1b1b", cap: "#f0c14a" },
  { primary: "#8b5cf6", secondary: "#f4f0e6", cap: "#6d28d9" },
  { primary: "#f97316", secondary: "#111827", cap: "#ea580c" },
  { primary: "#14b8a6", secondary: "#f8fafc", cap: "#0f766e" },
  { primary: "#e11d48", secondary: "#111827", cap: "#9f1239" },
];

const TRACK_IDS: TrackId[] = ["clear", "tailwind", "crosswind", "meteor"];

function statsFor(rng: () => number, donkey: boolean): RunnerStats {
  const jitter = () => randRange(rng, 46, 92);
  const stats = {
    gate: jitter(),
    speed: jitter(),
    stamina: jitter(),
    draft: jitter(),
  };
  if (donkey) {
    stats.speed = clampStat(stats.speed - 4 + rng() * 8);
    stats.stamina = clampStat(stats.stamina + 4);
    stats.draft = clampStat(stats.draft + 3);
    stats.gate = clampStat(stats.gate + (rng() * 10 - 3));
  }
  return stats;
}

function clampStat(value: number): number {
  return Math.max(38, Math.min(96, value));
}

export function buildRaceCard(seed: number, raceNumber: number, fieldSize = FIELD_SIZE): RaceCard {
  const rng = mulberry32(seed);
  const track = TRACKS[pickRng(rng, TRACK_IDS)];
  const playerPost = randInt(rng, 1, fieldSize);
  const names = shuffleInPlace(rng, HORSE_NAMES.slice());
  const coats = shuffleInPlace(rng, HORSE_COATS.slice());
  const silks = shuffleInPlace(rng, SILKS.slice());
  const donkeyName = pickRng(rng, DONKEY_NAMES);

  const raw = Array.from({ length: fieldSize }, (_, index) => {
    const post = index + 1;
    const isDonkey = post === playerPost;
    return {
      post,
      name: isDonkey ? donkeyName : (names[index] ?? `Runner ${post}`),
      isDonkey,
      coat: isDonkey ? ("donkeyDun" as const) : (coats[index % coats.length] ?? "bay"),
      silks: isDonkey
        ? { primary: "#c9a227", secondary: "#1f2937", cap: "#c9a227" }
        : (silks[index % silks.length] ?? SILKS[0]!),
      stats: statsFor(rng, isDonkey),
    };
  });

  return {
    seed,
    raceNumber,
    fieldSize,
    track,
    runners: applyOdds(raw, track, fieldSize),
    playerPost,
  };
}

export function nextRaceSeed(previous: number, raceNumber: number): number {
  return (Math.imul(previous ^ 0x9e3779b9, 1664525) + raceNumber * 1013904223) >>> 0;
}
