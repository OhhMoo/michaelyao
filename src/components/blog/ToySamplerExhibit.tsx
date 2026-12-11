"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { THEME_CHANGE_EVENT } from "@/components/ThemeToggle";
import { gaussian, mulberry32 } from "@/lib/randomnet";
import {
  TOY_MEANS,
  TOY_STD,
  clustersOf,
  makeStarts,
  runToy,
  sameCluster,
  type ToyArm,
} from "@/lib/sampler";

import { Choice, Transport } from "./ExhibitControls";
import { pad } from "./format";
import { useAnimationLoop, useBox, usePrefersReducedMotion } from "./useExhibit";

const POINTS = 90;
/** The step counts and γ the real runs used. */
const GAMMA: Record<number, number> = { 32: 1.5, 64: 1.0 };
const STEP_CHOICES = [32, 64] as const;
/** Half the width of the square the canvases show, in the toy's units. */
const EXTENT = 1.7;
/** At speed 1 a whole run takes this long. */
const RUN_MS = 5200;
const HOLD_MS = 2600;

const ARMS: { arm: ToyArm; name: string; note: string }[] = [
  { arm: "sde", name: "SDE", note: "FRESH NOISE" },
  { arm: "zero", name: "ZERO", note: "NO FRESH NOISE" },
  { arm: "reuse", name: "REUSE", note: "REUSED NOISE" },
  { arm: "ode", name: "ODE", note: "NO CONTRACTION" },
];

type Run = {
  frames: Record<ToyArm, Float64Array[]>;
  /** For each arm, which points end in a different cluster than ODE sends them to. */
  moved: Record<ToyArm, Uint8Array>;
  same: Record<ToyArm, number>;
};

function simulate(steps: number, seed: number): Run {
  const starts = makeStarts(POINTS, gaussian(mulberry32(seed * 7919 + 13)));
  const frames = {} as Run["frames"];
  for (const { arm } of ARMS) frames[arm] = runToy(arm, starts, steps, GAMMA[steps], gaussian(mulberry32(seed * 104729 + 5)));
  const last = (arm: ToyArm) => frames[arm][steps];
  const ode = clustersOf(last("ode"));
  const moved = {} as Run["moved"];
  const same = {} as Run["same"];
  for (const { arm } of ARMS) {
    const mine = clustersOf(last(arm));
    moved[arm] = Uint8Array.from(mine, (c, i) => (c === ode[i] ? 0 : 1));
    same[arm] = sameCluster(mine, ode);
  }
  return { frames, moved, same };
}

function drawPanel(canvas: HTMLCanvasElement, frames: Float64Array[], pos: number, moved: Uint8Array) {
  const w = canvas.clientWidth;
  const ctx = canvas.getContext("2d");
  if (!w || !ctx) return;
  const dpr = window.devicePixelRatio || 1;
  const px = Math.round(w * dpr);
  if (canvas.width !== px) {
    canvas.width = px;
    canvas.height = px;
  }
  const style = getComputedStyle(canvas);
  const ink = style.color;
  const muted = style.getPropertyValue("--muted").trim() || ink;
  const faint = style.getPropertyValue("--faint").trim() || muted;
  const paper = style.getPropertyValue("--paper").trim() || "transparent";
  const scale = w / (2 * EXTENT);
  const X = (x: number) => w / 2 + x * scale;
  const Y = (y: number) => w / 2 - y * scale;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, w);

  ctx.strokeStyle = faint;
  ctx.lineWidth = 1;
  for (const [mx, my] of TOY_MEANS) {
    ctx.beginPath();
    ctx.arc(X(mx), Y(my), 2 * TOY_STD * scale, 0, 2 * Math.PI);
    ctx.stroke();
  }

  const last = frames.length - 1;
  const i = Math.min(Math.floor(pos), last - 1);
  const f = Math.min(1, pos - i);
  const n = frames[0].length / 2;
  const now = new Float64Array(2 * n);
  for (let p = 0; p < 2 * n; p++) now[p] = frames[i][p] + (frames[i + 1][p] - frames[i][p]) * f;

  ctx.strokeStyle = muted;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.3;
  for (let p = 0; p < n; p++) {
    ctx.beginPath();
    ctx.moveTo(X(frames[0][2 * p]), Y(frames[0][2 * p + 1]));
    for (let j = 1; j <= i; j++) ctx.lineTo(X(frames[j][2 * p]), Y(frames[j][2 * p + 1]));
    ctx.lineTo(X(now[2 * p]), Y(now[2 * p + 1]));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (let p = 0; p < n; p++) {
    const cx = X(now[2 * p]);
    const cy = Y(now[2 * p + 1]);
    ctx.beginPath();
    if (moved[p]) {
      ctx.arc(cx, cy, 3.2, 0, 2 * Math.PI);
      ctx.fillStyle = paper;
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      ctx.arc(cx, cy, 2.3, 0, 2 * Math.PI);
      ctx.fillStyle = ink;
      ctx.fill();
    }
  }
}

export function ToySamplerExhibit() {
  const figRef = useRef<HTMLElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const pos = useRef(0);
  const hold = useRef(0);
  const reduce = usePrefersReducedMotion();
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const [speed, setSpeed] = useState(1);
  const [steps, setSteps] = useState<number>(32);
  const [seed, setSeed] = useState(1);
  const [frame, setFrame] = useState(0);
  const { width } = useBox(figRef);
  const playing = userPlaying ?? !reduce;
  const run = useMemo(() => simulate(steps, seed), [steps, seed]);

  const paint = useMemo(
    () => () =>
      ARMS.forEach(({ arm }, k) => {
        const canvas = canvases.current[k];
        if (canvas) drawPanel(canvas, run.frames[arm], pos.current, run.moved[arm]);
      }),
    [run],
  );

  // A new run starts at the noise, or at the finished state when motion is reduced.
  useEffect(() => {
    pos.current = reduce ? steps : 0;
    hold.current = 0;
    setFrame(Math.floor(pos.current));
  }, [run, steps, reduce]);

  useEffect(() => {
    paint();
    window.addEventListener(THEME_CHANGE_EVENT, paint);
    return () => window.removeEventListener(THEME_CHANGE_EVENT, paint);
  }, [paint, width, frame]);

  useAnimationLoop(figRef, playing, (dt) => {
    if (pos.current >= steps) {
      hold.current += dt * speed;
      if (hold.current >= HOLD_MS) setSeed((s) => s + 1);
      return;
    }
    pos.current = Math.min(steps, pos.current + (dt * speed * steps) / RUN_MS);
    paint();
    const whole = Math.floor(pos.current);
    if (whole !== frame) setFrame(whole);
  });

  const jump = (to: number) => {
    pos.current = Math.max(0, Math.min(steps, to));
    hold.current = 0;
    paint();
    setFrame(Math.floor(pos.current));
  };

  const done = frame >= steps;
  const percent = (share: number) => `${Math.round(share * 100)}%`;

  return (
    <section className="exhibit" aria-labelledby="toy-title">
      <div className="l c gap">
        <h2 id="toy-title">EXHIBIT A: ONE START, FOUR SAMPLERS</h2>
      </div>
      <div className="l">
        <span>TOY: THREE CLUSTERS, EXACT DENOISER</span>
        <span>SIMULATED IN YOUR BROWSER</span>
      </div>
      <Choice
        label="STEPS"
        options={STEP_CHOICES}
        value={steps}
        format={String}
        onChange={(next) => {
          setSteps(next);
        }}
      >
        <button className="t" type="button" onClick={() => setSeed((s) => s + 1)}>
          [NEW DRAW]
        </button>{" "}
        #{pad(seed, 4)}
      </Choice>
      <figure
        className="toy-fig"
        ref={figRef}
        aria-label="The same cloud of noise pushed toward three clusters by four samplers: with fresh noise, with zero noise, with the starting noise reused, and with no contraction. Only the fresh-noise sampler sends many points to a different cluster."
      >
        {ARMS.map(({ arm, name, note }, k) => (
          <div className="toy-cell" key={arm}>
            <span className="toy-cap">{name}</span>
            <span className="toy-cap dim">{note}</span>
            <canvas
              ref={(el) => {
                canvases.current[k] = el;
              }}
              aria-hidden="true"
            />
            <span className="toy-cap">
              {arm === "ode" ? "THE REFERENCE" : done ? `SAME AS ODE: ${percent(run.same[arm])}` : "SAME AS ODE: ..."}
            </span>
          </div>
        ))}
      </figure>
      <div className="l ro">
        <span>
          STEP {pad(Math.min(frame, steps), 2)} OF {steps}
        </span>
        <span>γ {GAMMA[steps].toFixed(1)} · {POINTS} POINTS</span>
      </div>
      <Transport
        label="REPLAY"
        unit="step"
        playing={playing}
        speed={speed}
        onPlay={() => setUserPlaying(!playing)}
        onFirst={() => jump(0)}
        onPrev={() => jump(Math.ceil(pos.current) - 1)}
        onNext={() => jump(Math.floor(pos.current) + 1)}
        onSpeed={setSpeed}
      />
      <div className="l">
        <span className="legend">
          EVERY PANEL STARTS FROM THE SAME NOISE. HOLLOW DOTS END IN A DIFFERENT CLUSTER THAN ODE WOULD SEND THEM.
          THIS IS A TOY, NOT THE ELF MODEL, SO ITS PERCENTAGES ARE NOT THE MODEL&apos;S.
        </span>
      </div>
    </section>
  );
}
