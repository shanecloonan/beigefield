import type { RunnerCard, RunnerStats, TrackCondition, TrackId } from "./types";
import { clamp } from "./types";

export const TRACKS: Record<TrackId, TrackCondition> = {
  clear: {
    id: "clear",
    name: "Clear Orbit",
    blurb: "Clean vacuum. Inside posts save ground on the rail.",
    weights: { gate: 0.24, speed: 0.3, stamina: 0.26, draft: 0.2 },
    hazardDensity: 0.55,
    crosswind: 0,
  },
  tailwind: {
    id: "tailwind",
    name: "Solar Tailwind",
    blurb: "A following solar wind. Top speed and wide posts cash in.",
    weights: { gate: 0.16, speed: 0.46, stamina: 0.2, draft: 0.18 },
    hazardDensity: 0.4,
    crosswind: 0.15,
  },
  crosswind: {
    id: "crosswind",
    name: "Ion Crosswind",
    blurb: "Shear across the lanes. Stamina, drafting, and middle posts matter.",
    weights: { gate: 0.18, speed: 0.2, stamina: 0.34, draft: 0.28 },
    hazardDensity: 0.7,
    crosswind: 1,
  },
  meteor: {
    id: "meteor",
    name: "Meteor Chop",
    blurb: "Debris in the stretch. Gate speed and stamina beat a late scramble.",
    weights: { gate: 0.34, speed: 0.18, stamina: 0.32, draft: 0.16 },
    hazardDensity: 1.15,
    crosswind: 0.35,
  },
};

const FRACTIONS: Array<{ label: string; value: number }> = [
  { label: "1-5", value: 0.2 },
  { label: "2-5", value: 0.4 },
  { label: "1-2", value: 0.5 },
  { label: "4-5", value: 0.8 },
  { label: "EVS", value: 1 },
  { label: "6-5", value: 1.2 },
  { label: "5-4", value: 1.25 },
  { label: "6-4", value: 1.5 },
  { label: "7-4", value: 1.75 },
  { label: "2-1", value: 2 },
  { label: "5-2", value: 2.5 },
  { label: "3-1", value: 3 },
  { label: "7-2", value: 3.5 },
  { label: "4-1", value: 4 },
  { label: "9-2", value: 4.5 },
  { label: "5-1", value: 5 },
  { label: "6-1", value: 6 },
  { label: "7-1", value: 7 },
  { label: "8-1", value: 8 },
  { label: "9-1", value: 9 },
  { label: "10-1", value: 10 },
  { label: "12-1", value: 12 },
  { label: "14-1", value: 14 },
  { label: "16-1", value: 16 },
  { label: "20-1", value: 20 },
  { label: "25-1", value: 25 },
  { label: "33-1", value: 33 },
  { label: "40-1", value: 40 },
  { label: "50-1", value: 50 },
];

export function postAdvantage(post: number, fieldSize: number, track: TrackCondition): number {
  const inside = post <= 2;
  const wide = post >= fieldSize - 1;
  const middle = !inside && !wide;
  switch (track.id) {
    case "clear":
      if (inside) return 7.5 - (post - 1) * 1.4;
      if (wide) return -4.2;
      return 1.2;
    case "tailwind":
      if (wide) return 8.4;
      if (post === fieldSize - 2) return 4.1;
      if (inside) return -3.6;
      return 0.6;
    case "crosswind":
      if (middle) return 6.8;
      if (wide) return -8.5;
      return -3.4;
    case "meteor":
      if (inside) return -6.2;
      if (middle) return 5.4;
      return 1.1;
  }
}

export function postNote(post: number, fieldSize: number, track: TrackCondition): string {
  const inside = post <= 2;
  const wide = post >= fieldSize - 1;
  switch (track.id) {
    case "clear":
      if (inside) return "Inside rail, shorter trip";
      if (wide) return "Wide post, extra ground";
      return "Middle post, balanced trip";
    case "tailwind":
      if (wide) return "Wide post, clean tailwind";
      if (inside) return "Inside rail, boxed in the wind";
      return "Middle post, partial tailwind";
    case "crosswind":
      if (wide) return "Wide post, fighting the shear";
      if (inside) return "Inside rail, bumped in the crosswind";
      return "Middle post, cleanest air";
    case "meteor":
      if (inside) return "Inside rail, denser debris";
      if (wide) return "Wide post, open but exposed";
      return "Middle post, cleaner lane";
  }
}

export function runnerRating(
  stats: RunnerStats,
  post: number,
  fieldSize: number,
  track: TrackCondition,
): number {
  const w = track.weights;
  const form =
    stats.gate * w.gate + stats.speed * w.speed + stats.stamina * w.stamina + stats.draft * w.draft;
  return form + postAdvantage(post, fieldSize, track);
}

export function winProbabilities(ratings: number[], temperature = 9.4): number[] {
  const max = Math.max(...ratings);
  const exps = ratings.map((rating) => Math.exp((rating - max) / temperature));
  const sum = exps.reduce((acc, value) => acc + value, 0) || 1;
  return exps.map((value) => value / sum);
}

export function fractionalOdds(winProb: number, overround = 1.16): { label: string; decimal: number } {
  const implied = clamp(winProb * overround, 0.018, 0.82);
  const profit = (1 - implied) / implied;
  let best = FRACTIONS[FRACTIONS.length - 1]!;
  let bestDelta = Number.POSITIVE_INFINITY;
  for (const fraction of FRACTIONS) {
    const delta = Math.abs(fraction.value - profit);
    if (delta < bestDelta) {
      best = fraction;
      bestDelta = delta;
    }
  }
  return { label: best.label, decimal: best.value + 1 };
}

export function describeFactors(
  stats: RunnerStats,
  post: number,
  fieldSize: number,
  track: TrackCondition,
): string[] {
  const factors: string[] = [];
  const ranked = (
    [
      ["gate", stats.gate, "Sharp gate"],
      ["speed", stats.speed, "Top-end speed"],
      ["stamina", stats.stamina, "Stayer stamina"],
      ["draft", stats.draft, "Slipstream craft"],
    ] as const
  )
    .slice()
    .sort((a, b) => b[1] * track.weights[a[0]] - a[1] * track.weights[b[0]]);

  const best = ranked[0];
  const worst = ranked[ranked.length - 1];
  if (best && best[1] >= 68) factors.push(best[2]);
  factors.push(postNote(post, fieldSize, track));
  if (track.id === "tailwind" && stats.speed >= 70) factors.push("Loves a solar tow");
  if (track.id === "crosswind" && stats.draft >= 68) factors.push("Drafts through shear");
  if (track.id === "meteor" && stats.gate >= 70) factors.push("Clears debris early");
  if (track.id === "clear" && stats.stamina >= 72) factors.push("Holds form late");
  if (worst && worst[1] <= 48) {
    const labels = {
      gate: "Slow away",
      speed: "Lacks a turn of foot",
      stamina: "Fades late",
      draft: "Poor drafter",
    } as const;
    factors.push(labels[worst[0]]);
  }
  return factors.slice(0, 3);
}

export function applyOdds(
  runners: Array<Omit<RunnerCard, "rating" | "winProb" | "odds" | "decimalOdds" | "factors" | "postNote">>,
  track: TrackCondition,
  fieldSize: number,
): RunnerCard[] {
  const ratings = runners.map((runner) =>
    runnerRating(runner.stats, runner.post, fieldSize, track),
  );
  const probs = winProbabilities(ratings);
  return runners.map((runner, index) => {
    const rating = ratings[index] ?? 0;
    const winProb = probs[index] ?? 0;
    const priced = fractionalOdds(winProb);
    return {
      ...runner,
      rating,
      winProb,
      odds: priced.label,
      decimalOdds: priced.decimal,
      factors: describeFactors(runner.stats, runner.post, fieldSize, track),
      postNote: postNote(runner.post, fieldSize, track),
    };
  });
}

export function favoritePost(runners: RunnerCard[]): number {
  let best = runners[0];
  for (const runner of runners) {
    if (!best || runner.winProb > best.winProb) best = runner;
  }
  return best?.post ?? 1;
}
