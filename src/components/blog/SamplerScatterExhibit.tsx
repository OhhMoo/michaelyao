"use client";

import { useRef, useState } from "react";

import { Choice } from "./ExhibitControls";
import { Axes, MARGIN, scale, snap } from "./plot";
import { useTween } from "./useTween";
import { useAnimationLoop, useBox, usePrefersReducedMotion } from "./useExhibit";

type Arm = "sde" | "zero" | "ode" | "reuse";
type Point = { nll: number; lo: number; hi: number; entropy: number; repeat4: number; agreement: number };

/** Numbers from the confirmation runs: 128 paired starts per sampler in 32 time schedules. */
const RUNS: Record<number, { gamma: number; gain: number; gainLo: number; gainHi: number; arms: Record<Arm, Point> }> = {
  32: {
    gamma: 1.5,
    gain: 1.0121,
    gainLo: 0.973985,
    gainHi: 1.05662,
    arms: {
      sde: { nll: 3.17708, lo: 3.11252, hi: 3.23638, entropy: 5.11005, repeat4: 0.0676553, agreement: 1 },
      ode: { nll: 3.7872, lo: 3.72343, hi: 3.84879, entropy: 5.22637, repeat4: 0.0595291, agreement: 0.163018 },
      zero: { nll: 3.1697, lo: 3.10242, hi: 3.23369, entropy: 5.105, repeat4: 0.067735, agreement: 0.354207 },
      reuse: { nll: 3.72044, lo: 3.65759, hi: 3.78258, entropy: 5.207, repeat4: 0.0614269, agreement: 0.163346 },
    },
  },
  64: {
    gamma: 1.0,
    gain: 1.02888,
    gainLo: 0.969185,
    gainHi: 1.08849,
    arms: {
      sde: { nll: 2.92098, lo: 2.86123, hi: 2.97779, entropy: 5.00752, repeat4: 0.152385, agreement: 1 },
      ode: { nll: 3.29404, lo: 3.22612, hi: 3.36153, entropy: 5.09226, repeat4: 0.137865, agreement: 0.185905 },
      zero: { nll: 2.9102, lo: 2.85197, hi: 2.96343, entropy: 5.01529, repeat4: 0.156199, agreement: 0.372367 },
      reuse: { nll: 3.25581, lo: 3.18909, hi: 3.32165, entropy: 5.08225, repeat4: 0.141113, agreement: 0.187027 },
    },
  },
};

const ARMS: { arm: Arm; label: string; name: string; above: boolean }[] = [
  { arm: "sde", label: "SDE", name: "Released SDE", above: true },
  { arm: "zero", label: "ZERO", name: "Zero fresh noise", above: false },
  { arm: "ode", label: "ODE", name: "ODE", above: true },
  { arm: "reuse", label: "REUSE", name: "Reuse initial noise", above: false },
];

type MetricKey = "agreement" | "repeat4" | "entropy";
const METRICS: {
  key: MetricKey;
  choice: string;
  axis: string;
  domain: [number, number];
  ticks: number[];
  format: (v: number) => string;
}[] = [
  {
    key: "agreement",
    choice: "TEXT",
    axis: "TOKENS SAME AS SDE",
    domain: [0, 1.12],
    ticks: [0, 0.5, 1],
    format: (v) => `${Math.round(v * 100)}%`,
  },
  {
    key: "repeat4",
    choice: "REPEATS",
    axis: "REPEATED 4-GRAMS",
    domain: [0, 0.2],
    ticks: [0, 0.1, 0.2],
    format: (v) => `${(v * 100).toFixed(1)}%`,
  },
  {
    key: "entropy",
    choice: "ENTROPY",
    axis: "TOKEN ENTROPY, NATS",
    domain: [4.9, 5.3],
    ticks: [4.9, 5.0, 5.1, 5.2, 5.3],
    format: (v) => v.toFixed(2),
  },
];

const X_DOMAIN: [number, number] = [2.8, 3.9];
const BAND = 16;
/** The order the exhibit plays in until a reader picks something. */
const TOUR: [number, number][] = [
  [32, 0],
  [64, 0],
  [64, 1],
  [32, 1],
];
const TOUR_MS = 3200;

const pct = (share: number) => (share * 100).toFixed(1);

export function SamplerScatterExhibit() {
  const figRef = useRef<HTMLElement>(null);
  const clock = useRef(0);
  const stop = useRef(0);
  const reduce = usePrefersReducedMotion();
  const [picked, setPicked] = useState(false);
  const [steps, setSteps] = useState(32);
  const [metricIndex, setMetricIndex] = useState(0);
  const { width, line } = useBox(figRef);

  const run = RUNS[steps];
  const metric = METRICS[metricIndex];
  const [d0, d1] = metric.domain;

  // Every arm as [nll, lo, hi, height in 0..1], so the points glide when either choice changes.
  const target = ARMS.flatMap(({ arm }) => {
    const p = run.arms[arm];
    return [p.nll, p.lo, p.hi, (p[metric.key] - d0) / (d1 - d0)];
  });
  const shown = useTween(target);

  useAnimationLoop(figRef, !picked && !reduce, (dt) => {
    clock.current += dt;
    if (clock.current < TOUR_MS) return;
    clock.current = 0;
    stop.current = (stop.current + 1) % TOUR.length;
    setSteps(TOUR[stop.current][0]);
    setMetricIndex(TOUR[stop.current][1]);
  });

  const height = snap(BAND + Math.max(260, Math.min(width * 0.5, 340)), line);
  const axesHeight = height - BAND;
  const x = scale(X_DOMAIN, [MARGIN.left, width - MARGIN.right - 8], [3.0, 3.5]);
  const y = scale([0, 1], [axesHeight - MARGIN.bottom, MARGIN.top], metric.ticks.map((t) => (t - d0) / (d1 - d0)));
  const yFormat = (t: number) => metric.format(d0 + t * (d1 - d0));

  const values = (keys: Arm[]) =>
    keys.map((arm) => `${ARMS.find((a) => a.arm === arm)?.label} ${metric.format(run.arms[arm][metric.key])}`).join(" · ");

  return (
    <section className="exhibit" aria-labelledby="scatter-title">
      <div className="l c gap">
        <h2 id="scatter-title">EXHIBIT B: SAME SCORE, DIFFERENT TEXT</h2>
      </div>
      <div className="l">
        <span>RELEASED ELF-B, 128 STARTS PER SAMPLER</span>
        <span>NUMBERS FROM THE RUNS</span>
      </div>
      <Choice
        label="STEPS"
        options={[32, 64]}
        value={steps}
        format={String}
        onChange={(next) => {
          setPicked(true);
          setSteps(next);
        }}
      />
      <Choice
        label="HEIGHT"
        options={[0, 1, 2]}
        value={metricIndex}
        format={(i) => METRICS[i].choice}
        onChange={(next) => {
          setPicked(true);
          setMetricIndex(next);
        }}
      />
      <figure
        className="plots"
        ref={figRef}
        aria-label="Each sampler as a point: likelihood across, a text measure up. Zero fresh noise sits on top of the SDE point for likelihood, but only about a third of its tokens match the SDE text. ODE and reused noise are about 0.5 nats worse and match even less."
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <text className="lbl" x={MARGIN.left} y={11}>
              {metric.axis}
            </text>
            <g transform={`translate(0 ${BAND})`}>
              <Axes
                width={width}
                height={axesHeight}
                x={x}
                y={y}
                xLabel="NLL"
                yLabel=""
                yFormat={yFormat}
              />
              {[
                [0, 1],
                [2, 3],
              ].map(([a, b]) => (
                <path
                  key={a}
                  className="id"
                  d={`M${x(shown[4 * a]).toFixed(1)} ${y(shown[4 * a + 3]).toFixed(1)}L${x(shown[4 * b]).toFixed(1)} ${y(shown[4 * b + 3]).toFixed(1)}`}
                />
              ))}
              {ARMS.map(({ arm, label, name, above }, i) => {
                const [nll, lo, hi, h] = shown.slice(4 * i, 4 * i + 4);
                const cy = y(h);
                const ring = arm === "zero" || arm === "reuse";
                return (
                  <g key={arm}>
                    <path
                      className="err"
                      d={`M${x(lo).toFixed(1)} ${cy.toFixed(1)}H${x(hi).toFixed(1)}M${x(lo).toFixed(1)} ${(cy - 4).toFixed(1)}v8M${x(hi).toFixed(1)} ${(cy - 4).toFixed(1)}v8`}
                    />
                    {ring ? (
                      <circle className={`pt-ring ${arm === "reuse" ? "soft" : ""}`} cx={x(nll)} cy={cy} r={8} />
                    ) : (
                      <circle className={arm === "sde" ? "dot" : "pt-ode"} cx={x(nll)} cy={cy} r={5} />
                    )}
                    <text className="lbl" x={x(nll)} y={above ? cy - 15 : cy + 24} textAnchor="middle">
                      {label}
                    </text>
                    <title>{`${name}: NLL ${nll.toFixed(2)}, ${metric.axis.toLowerCase()} ${metric.format(
                      d0 + h * (d1 - d0),
                    )}`}</title>
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </figure>
      <div className="l ro">
        <span>
          {steps} STEPS · γ {run.gamma.toFixed(1)}
        </span>
        <span>
          ZERO NOISE KEEPS {pct(run.gain)}% ({pct(run.gainLo)} TO {pct(run.gainHi)})
        </span>
      </div>
      <div className="l ro">
        <span>{values(metric.key === "agreement" ? ["zero", "ode", "reuse"] : ["sde", "zero", "ode", "reuse"])}</span>
      </div>
      <div className="l">
        <span className="legend">
          ACROSS: NLL, LOWER IS BETTER. FILLED: SDE AND ODE. RINGS: ZERO NOISE AND REUSED NOISE. WHISKERS ARE 95% INTERVALS OVER 32 TIME SCHEDULES.
          THE TWO STEP COUNTS ALSO DIFFER IN γ. THE VIEW CYCLES UNTIL YOU PICK ONE.
        </span>
      </div>
    </section>
  );
}
