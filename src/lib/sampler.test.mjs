import assert from "node:assert/strict";
import test from "node:test";

import { gaussian, mulberry32 } from "./randomnet.ts";
import { TOY_MEANS, clustersOf, makeStarts, runToy, sameCluster } from "./sampler.ts";

const N = 600;
const draws = (seed) => gaussian(mulberry32(seed));
const starts = makeStarts(N, draws(3));
const last = (frames) => frames[frames.length - 1];

const meanDistance = (frame) => {
  let sum = 0;
  for (let i = 0; i < frame.length; i += 2) {
    sum += Math.min(...TOY_MEANS.map(([mx, my]) => Math.hypot(frame[i] - mx, frame[i + 1] - my)));
  }
  return sum / (frame.length / 2);
};

test("a run has steps + 1 frames and begins at the starts", () => {
  const frames = runToy("sde", starts, 12, 1.5, draws(1));
  assert.equal(frames.length, 13);
  assert.deepEqual(frames[0], starts);
});

test("the ODE arm turns noise into the three clusters, in roughly equal shares", () => {
  const end = last(runToy("ode", starts, 24, 1.5, draws(1)));
  assert.ok(meanDistance(end) < 0.2, `mean distance to a cluster centre was ${meanDistance(end)}`);
  const counts = [0, 0, 0];
  clustersOf(end).forEach((c) => counts[c]++);
  for (const count of counts) assert.ok(count / N > 0.25 && count / N < 0.42, `cluster share ${count / N}`);
});

test("only the SDE arm uses the random stream", () => {
  for (const arm of ["zero", "reuse", "ode"]) {
    assert.deepEqual(last(runToy(arm, starts, 16, 1.5, draws(1))), last(runToy(arm, starts, 16, 1.5, draws(99))), arm);
  }
  assert.notDeepEqual(last(runToy("sde", starts, 16, 1.5, draws(1))), last(runToy("sde", starts, 16, 1.5, draws(99))));
  assert.deepEqual(last(runToy("sde", starts, 16, 1.5, draws(7))), last(runToy("sde", starts, 16, 1.5, draws(7))));
});

test("at the exhibit's settings every arm forms the clusters, and only fresh noise re-rolls the destination", () => {
  for (const [steps, gamma] of [[32, 1.5], [64, 1.0]]) {
    const ends = {};
    for (const arm of ["ode", "sde", "zero", "reuse"]) ends[arm] = last(runToy(arm, starts, steps, gamma, draws(1)));
    for (const arm of Object.keys(ends)) {
      assert.ok(meanDistance(ends[arm]) < 0.2, `${arm} at ${steps} steps: mean distance ${meanDistance(ends[arm])}`);
    }
    const ode = clustersOf(ends.ode);
    const sde = sameCluster(clustersOf(ends.sde), ode);
    assert.ok(sde > 0.35 && sde < 0.85, `SDE agreement with ODE at ${steps} steps was ${sde}`);
    for (const arm of ["zero", "reuse"]) {
      const share = sameCluster(clustersOf(ends[arm]), ode);
      assert.ok(share > 0.95, `${arm} agreement with ODE at ${steps} steps was ${share}`);
    }
  }
});

test("without contraction the sampler is the plain ODE even for gamma = 0", () => {
  assert.deepEqual(last(runToy("zero", starts, 16, 0, draws(1))), last(runToy("ode", starts, 16, 0, draws(1))));
});
