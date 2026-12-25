import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DonkeyEngine, simulateHeadlessRace } from "../components/donkey/engine";
import { buildRaceCard } from "../components/donkey/field";
import {
  applyOdds,
  favoritePost,
  fractionalOdds,
  postAdvantage,
  runnerRating,
  TRACKS,
  winProbabilities,
} from "../components/donkey/odds";
import { FIELD_SIZE, lengthsBehind, ordinal } from "../components/donkey/types";

describe("flying donkey derby odds", () => {
  it("turns stronger ratings into shorter prices", () => {
    const probs = winProbabilities([80, 70, 60, 50]);
    assert.ok(probs[0]! > probs[1]!);
    assert.ok(probs[1]! > probs[2]!);
    assert.ok(Math.abs(probs.reduce((sum, value) => sum + value, 0) - 1) < 1e-9);
    const favorite = fractionalOdds(probs[0]!);
    const outsider = fractionalOdds(probs[3]!);
    assert.ok(favorite.decimal < outsider.decimal);
  });

  it("prices a field from gate, speed, stamina, draft, post, and track", () => {
    const card = buildRaceCard(42, 1);
    assert.equal(card.runners.length, FIELD_SIZE);
    assert.equal(card.runners.filter((runner) => runner.isDonkey).length, 1);
    const total = card.runners.reduce((sum, runner) => sum + runner.winProb, 0);
    assert.ok(Math.abs(total - 1) < 1e-9);
    for (const runner of card.runners) {
      assert.match(runner.odds, /^(EVS|\d+-\d+)$/);
      assert.ok(runner.factors.length >= 1);
      assert.ok(runner.rating > 0);
    }
    const favorite = card.runners.find((runner) => runner.post === favoritePost(card.runners));
    const longest = card.runners.slice().sort((a, b) => a.winProb - b.winProb)[0];
    assert.ok(favorite);
    assert.ok(longest);
    assert.ok(favorite.decimalOdds <= longest.decimalOdds);
  });

  it("shifts post advantage with track conditions", () => {
    const clearInside = postAdvantage(1, 8, TRACKS.clear);
    const clearWide = postAdvantage(8, 8, TRACKS.clear);
    const windInside = postAdvantage(1, 8, TRACKS.tailwind);
    const windWide = postAdvantage(8, 8, TRACKS.tailwind);
    const shearMid = postAdvantage(4, 8, TRACKS.crosswind);
    const shearWide = postAdvantage(8, 8, TRACKS.crosswind);
    assert.ok(clearInside > clearWide);
    assert.ok(windWide > windInside);
    assert.ok(shearMid > shearWide);
  });

  it("recomputes odds when the same form races on a different track", () => {
    const stats = { gate: 80, speed: 60, stamina: 70, draft: 66 };
    const base = {
      post: 8,
      name: "Wide Wind",
      isDonkey: false,
      coat: "bay" as const,
      silks: { primary: "#fff", secondary: "#000", cap: "#fff" },
      stats,
    };
    const filler = Array.from({ length: 7 }, (_, index) => ({
      ...base,
      post: index + 1,
      name: `Filler ${index + 1}`,
      stats: { gate: 62, speed: 62, stamina: 62, draft: 62 },
    }));
    const clear = applyOdds([base, ...filler], TRACKS.clear, 8);
    const tail = applyOdds([base, ...filler], TRACKS.tailwind, 8);
    const clearWide = clear.find((runner) => runner.post === 8)!;
    const tailWide = tail.find((runner) => runner.post === 8)!;
    assert.ok(tailWide.rating > clearWide.rating);
    assert.ok(tailWide.winProb > clearWide.winProb);
    assert.notEqual(
      runnerRating(stats, 8, 8, TRACKS.clear),
      runnerRating(stats, 8, 8, TRACKS.meteor),
    );
  });
});

describe("flying donkey derby simulation", () => {
  it("finishes a full field with ordered times and margins", () => {
    const engine = simulateHeadlessRace(99);
    assert.equal(engine.phase, "finish");
    assert.equal(engine.results.length, FIELD_SIZE);
    for (let i = 1; i < engine.results.length; i += 1) {
      assert.ok(engine.results[i]!.time >= engine.results[i - 1]!.time);
    }
    assert.equal(engine.results[0]!.margin, "—");
    assert.ok(engine.results.some((row) => row.isDonkey));
  });

  it("recovers stamina after a boost ends", () => {
    const engine = new DonkeyEngine(7);
    engine.resize(390, 844);
    engine.enterGate();
    for (let i = 0; i < 180; i += 1) {
      engine.step(1 / 30);
      if (engine.gateOpen) break;
    }
    engine.requestBreak();
    engine.step(1 / 30);
    const player = engine.player();
    engine.input.boost = true;
    for (let i = 0; i < 18; i += 1) engine.step(1 / 30);
    const drained = player.stamina;
    engine.input.boost = false;
    for (let i = 0; i < 36; i += 1) engine.step(1 / 30);
    assert.ok(drained < 0.98);
    assert.ok(player.stamina > drained);
    assert.equal(player.boostTime, 0);
  });

  it("formats race language", () => {
    assert.equal(ordinal(1), "1st");
    assert.equal(ordinal(2), "2nd");
    assert.equal(ordinal(3), "3rd");
    assert.equal(ordinal(11), "11th");
    assert.equal(lengthsBehind(30, 30, 100), "—");
    assert.equal(lengthsBehind(30, 30.02, 100), "nose");
  });
});
