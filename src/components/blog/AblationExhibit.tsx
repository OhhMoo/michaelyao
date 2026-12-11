"use client";

import { useRef, useState } from "react";

import { Choice } from "./ExhibitControls";
import { Axes, MARGIN, scale, snap } from "./plot";
import { useTween } from "./useTween";
import { useAnimationLoop, useBox, usePrefersReducedMotion } from "./useExhibit";

type Cohort = { low: number[]; random: number[] };

/**
 * Loss increase (nats/token) after zeroing 102 of 2,048 neurons, one value per seed. "low" removes
 * the lowest-leverage neurons; "random" is the mean of three random draws of the same size.
 */
const DATA: Record<string, Record<number, Cohort>> = {
  muon: {
    0: { low: [6.4373e-5, 4.64916e-6, 7.86781e-6], random: [0.0142561, 0.00782084, 0.0067662] },
    12: { low: [-5.48363e-6, -5.72205e-6, 1.38283e-5], random: [6.55254e-5, 6.67572e-6, 1.03315e-5] },
    23: { low: [2.03848e-5, -1.19209e-6, -2.01464e-5], random: [0.00142368, 0.0042669, 0.000425458] },
  },
  row_muon: {
    0: { low: [0.00143373, 0.00143886, 0.00184882], random: [0.00814482, 0.00629576, 0.00760615] },
    12: { low: [6.91414e-6, -1.16825e-5, -2.14577e-5], random: [-9.17912e-5, -6.31015e-5, 6.13928e-5] },
    23: { low: [3.03984e-5, 1.54972e-5, 5.126e-5], random: [3.56038e-5, 0.000182748, 0.000124335] },
  },
  aurora: {
    0: { low: [0.00154388, 0.00211883, 0.00162292], random: [0.00364387, 0.00731877, 0.00476241] },
    12: { low: [-1.75238e-5, 8.34465e-6, 0.000108123], random: [2.47955e-5, -7.97908e-5, 2.26498e-5] },
    23: { low: [0.000107288, -9.35793e-5, 8.74996e-5], random: [0.000236352, 0.000439763, 0.000584324] },
  },
};
const ARMS = [
  { arm: "muon", label: "MUON" },
  { arm: "row_muon", label: "ROW MUON" },
  { arm: "aurora", label: "AURORA" },
];
const LAYERS = [0, 12, 23];
const Y_DOMAIN: [number, number] = [-0.001, 0.016];
const BAND = 16;
const TOUR_MS = 3000;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
/** The mean of the three per-seed ratios, as in the text. */
const ratio = (c: Cohort) => mean(c.low.map((l, i) => l / c.random[i]));

export function AblationExhibit() {
  const figRef = useRef<HTMLElement>(null);
  const clock = useRef(0);
  const reduce = usePrefersReducedMotion();
  const [picked, setPicked] = useState(false);
  const [layer, setLayer] = useState(0);
  const { width, line } = useBox(figRef);

  // Per arm: the random mean, the weakest mean, then the six seed dots.
  const target = ARMS.flatMap(({ arm }) => {
    const c = DATA[arm][layer];
    return [mean(c.random), mean(c.low), ...c.random, ...c.low];
  });
  const shown = useTween(target, 700);

  useAnimationLoop(figRef, !picked && !reduce, (dt) => {
    clock.current += dt;
    if (clock.current < TOUR_MS) return;
    clock.current = 0;
    setLayer((l) => LAYERS[(LAYERS.indexOf(l) + 1) % LAYERS.length]);
  });

  const height = snap(BAND + Math.max(240, Math.min(width * 0.45, 320)), line);
  const axesHeight = height - BAND;
  const x = scale([0, 3], [MARGIN.left + 4, width - MARGIN.right], []);
  const y = scale(Y_DOMAIN, [axesHeight - MARGIN.bottom, MARGIN.top], [0, 0.005, 0.01, 0.015]);
  const slot = x(1) - x(0);
  const bar = Math.min(slot * 0.3, 54);
  const base = y(0);

  const biggest = Math.max(...ARMS.flatMap((_, i) => [Math.abs(shown[8 * i]), Math.abs(shown[8 * i + 1])]));
  const bars = (v: number) => ({ y: Math.min(y(v), base), height: Math.abs(base - y(v)) });

  return (
    <section className="exhibit" aria-labelledby="ablation-title">
      <div className="l c gap">
        <h2 id="ablation-title">EXHIBIT B: WHAT THE WEAKEST NEURONS ARE WORTH</h2>
      </div>
      <div className="l">
        <span>102 OF 2,048 NEURONS ZEROED, ONE LAYER AT A TIME</span>
        <span>NUMBERS FROM THE RUNS</span>
      </div>
      <Choice
        label="LAYER"
        options={LAYERS}
        value={layer}
        format={String}
        onChange={(next) => {
          setPicked(true);
          setLayer(next);
        }}
      />
      <figure
        className="plots"
        ref={figRef}
        aria-label="Loss increase after removing the weakest neurons and after removing random neurons, for Muon, row-normalized Muon and Aurora. In layer 0, removing Muon's weakest neurons costs almost nothing while Aurora's cost about a third of a random group. In layers 12 and 23 every bar is tiny."
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <text className="lbl" x={MARGIN.left} y={11}>
              LOSS INCREASE, NATS/TOKEN
            </text>
            <g transform={`translate(0 ${BAND})`}>
              <Axes
                width={width}
                height={axesHeight}
                x={x}
                y={y}
                xLabel=""
                yLabel=""
                yFormat={(t) => t.toFixed(3)}
              />
              <path className="id" d={`M${MARGIN.left} ${base}H${width - MARGIN.right}`} />
              {ARMS.map(({ arm, label }, i) => {
                const cx = x(i + 0.5);
                const [rand, low, ...dots] = shown.slice(8 * i, 8 * i + 8);
                const r = bars(rand);
                const l = bars(low);
                const pairs = [
                  { cx: cx - bar * 0.55, values: dots.slice(0, 3), className: "bar-faint" },
                  { cx: cx + bar * 0.55, values: dots.slice(3, 6), className: "bar-ink" },
                ];
                return (
                  <g key={arm}>
                    <rect className="bar-faint" x={cx - bar * 1.05} width={bar} y={r.y} height={r.height} />
                    <rect className="bar-ink" x={cx + 0.05 * bar} width={bar} y={l.y} height={l.height} />
                    {pairs.map((p, k) =>
                      p.values.map((v, j) => (
                        <circle
                          key={`${k}${j}`}
                          className="seed"
                          cx={p.cx + (j - 1) * bar * 0.22}
                          cy={y(v)}
                          r={2.6}
                        />
                      )),
                    )}
                    {layer === 0 && (
                      <text className="lbl" x={cx + 0.55 * bar} y={Math.min(l.y, ...dots.slice(3, 6).map(y)) - 8} textAnchor="middle">
                        {`${(ratio(DATA[arm][0]) * 100).toFixed(1)}%`}
                      </text>
                    )}
                    <text x={cx} y={axesHeight - MARGIN.bottom + 15} textAnchor="middle">
                      {label}
                    </text>
                  </g>
                );
              })}
            </g>
          </svg>
        )}
      </figure>
      <div className="l ro">
        <span>LAYER {layer}</span>
        <span>
          {layer === 0
            ? "LABELS: WEAKEST / RANDOM COST"
            : `NO BAR ABOVE ${biggest.toPrecision(1)} NATS/TOKEN`}
        </span>
      </div>
      <div className="l">
        <span className="legend">
          IN EACH PAIR, THE LEFT BAR IS 102 RANDOM NEURONS (MEAN OF THREE DRAWS) AND THE RIGHT, STRONGER BAR IS THE
          102 LOWEST-LEVERAGE NEURONS. DOTS ARE THE THREE SEEDS. IN LAYERS 12 AND 23 EVERY BAR IS NEAR ZERO, SO THE
          RATIO MEANS NOTHING THERE.
        </span>
      </div>
    </section>
  );
}
