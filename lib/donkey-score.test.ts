import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { comboMultiplier, sectorForDistance } from "../components/donkey/types";

describe("cosmic donkey scoring", () => {
  it("ramps combo multipliers", () => {
    assert.equal(comboMultiplier(0), 1);
    assert.equal(comboMultiplier(3), 2);
    assert.equal(comboMultiplier(5), 3);
    assert.equal(comboMultiplier(8), 4);
    assert.equal(comboMultiplier(12), 5);
  });

  it("names sectors by distance", () => {
    assert.equal(sectorForDistance(0), "Lunar Pasture");
    assert.equal(sectorForDistance(900), "Nebula Drift");
    assert.equal(sectorForDistance(2000), "Asteroid Belt");
    assert.equal(sectorForDistance(3400), "Supernova Run");
  });
});
