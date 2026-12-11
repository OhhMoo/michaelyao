/** A source of standard normal draws, such as `gaussian(mulberry32(seed))` from randomnet. */
export type Normal = () => number;

/**
 * A toy of the released ELF sampler. The data are three tight clusters in the plane and the denoiser
 * is exact, so the only thing that varies between arms is the update rule. Time runs from 0 (noise)
 * to 1 (data) and a state at time t is z = t·x + (1 − t)·noise.
 */
export const TOY_STD = 0.13;
const RADIUS = 0.62;
export const TOY_MEANS: readonly (readonly [number, number])[] = [90, 210, 330].map((deg) => {
  const a = (deg * Math.PI) / 180;
  return [RADIUS * Math.cos(a), RADIUS * Math.sin(a)] as const;
});

export type ToyArm = "sde" | "zero" | "reuse" | "ode";

/** E[x | z_t = z]: the clean point the model would predict, written into out[k], out[k + 1]. */
function denoiseInto(out: Float64Array, k: number, zx: number, zy: number, t: number) {
  const s2 = t * t * TOY_STD * TOY_STD + (1 - t) * (1 - t);
  const gain = (t * TOY_STD * TOY_STD) / s2;
  const logw = TOY_MEANS.map(([mx, my]) => {
    const dx = zx - t * mx;
    const dy = zy - t * my;
    return -(dx * dx + dy * dy) / (2 * s2);
  });
  const top = Math.max(...logw);
  let total = 0;
  let px = 0;
  let py = 0;
  TOY_MEANS.forEach(([mx, my], c) => {
    const w = Math.exp(logw[c] - top);
    total += w;
    px += w * (mx + gain * (zx - t * mx));
    py += w * (my + gain * (zy - t * my));
  });
  out[k] = px / total;
  out[k + 1] = py / total;
}

/** n starting points, as x, y pairs, drawn from a standard Gaussian. */
export function makeStarts(n: number, gauss: Normal): Float64Array {
  return Float64Array.from({ length: 2 * n }, () => gauss());
}

/**
 * Runs one arm from the given starts and returns every state, steps + 1 frames of x, y pairs.
 * Each step contracts toward the noise term and moves the clock back, then takes one Euler step of
 * v = (x̂ − z) / (1 − t); the last step is a plain ODE step. The arms differ only in the noise term:
 * fresh draws (sde), zeros (zero), the starting draw again (reuse), or no contraction at all (ode).
 */
export function runToy(arm: ToyArm, starts: Float64Array, steps: number, gamma: number, gauss: Normal): Float64Array[] {
  const n = starts.length / 2;
  const frames = [Float64Array.from(starts)];
  const xhat = new Float64Array(2);
  let z = frames[0];
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    const dt = 1 / steps;
    const plain = arm === "ode" || i === steps - 1;
    const alpha = plain ? 1 : Math.min(1, Math.max(0, 1 - gamma * dt));
    const tb = alpha * t;
    const next = new Float64Array(2 * n);
    for (let k = 0; k < 2 * n; k += 2) {
      let bx = z[k];
      let by = z[k + 1];
      if (!plain) {
        const ex = arm === "sde" ? gauss() : arm === "reuse" ? starts[k] : 0;
        const ey = arm === "sde" ? gauss() : arm === "reuse" ? starts[k + 1] : 0;
        bx = alpha * bx + (1 - alpha) * ex;
        by = alpha * by + (1 - alpha) * ey;
      }
      denoiseInto(xhat, 0, bx, by, tb);
      const step = (t + dt - tb) / (1 - tb);
      next[k] = bx + step * (xhat[0] - bx);
      next[k + 1] = by + step * (xhat[1] - by);
    }
    frames.push(next);
    z = next;
  }
  return frames;
}

/** Index of the cluster nearest to a point. */
export function nearestCluster(x: number, y: number): number {
  let best = 0;
  let bestDist = Infinity;
  TOY_MEANS.forEach(([mx, my], c) => {
    const d = (x - mx) ** 2 + (y - my) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  });
  return best;
}

/** The cluster each point of a frame ends in. */
export function clustersOf(frame: Float64Array): Int8Array {
  return Int8Array.from({ length: frame.length / 2 }, (_, i) => nearestCluster(frame[2 * i], frame[2 * i + 1]));
}

/** Share of points that end in the same cluster in both runs. */
export function sameCluster(a: Int8Array, b: Int8Array): number {
  let hits = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === b[i]) hits++;
  return hits / a.length;
}
