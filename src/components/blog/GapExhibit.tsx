"use client";

import { useRef } from "react";

import { Axes, MARGIN, polyline, scale, snap } from "./plot";
import { useBox } from "./useExhibit";

/** Held-out loss minus Muon's, for the same seed, at the recorded steps. One value per seed. */
const STEPS = [1, 16, 64, 256];
const GAP = {
  aurora: [
    [1.23978e-5, 7.39098e-6, 1.12057e-5],
    [0.133264, 0.105285, 0.0999212],
    [0.0145063, -0.0269984, 0.0150477],
    [-0.0809306, -0.0802801, -0.0648291],
  ],
  row_muon: [
    [1.23978e-5, 9.53674e-6, 5.96046e-6],
    [0.110506, 0.0888283, 0.0818],
    [-0.00413346, -0.0372318, -0.0155799],
    [-0.0758705, -0.0626589, -0.0505615],
  ],
};
const BAND = 16;
/** The steps worth reading out: the ones where the sign of the gap matters. */
const READ = [1, 2, 3];

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const logSteps = STEPS.map(Math.log10);
const behind = (arm: keyof typeof GAP) => READ.map((i) => GAP[arm][i].filter((g) => g > 0).length).join(", ");
const signed = (v: number) => `${v < 0 ? "−" : "+"}${Math.abs(v).toFixed(3)}`;

/** A still line chart: all four recorded steps at once. */
export function GapExhibit() {
  const figRef = useRef<HTMLElement>(null);
  const { width, line } = useBox(figRef);

  const height = snap(BAND + Math.max(240, Math.min(width * 0.4, 300)), line);
  const axesHeight = height - BAND;
  const x = scale([-0.15, 2.6], [MARGIN.left + 4, width - MARGIN.right - 8], logSteps);
  const y = scale([-0.12, 0.16], [axesHeight - MARGIN.bottom, MARGIN.top], [-0.1, 0, 0.1]);
  const path = (arm: keyof typeof GAP) => polyline(STEPS.map((_, i) => [logSteps[i], mean(GAP[arm][i])] as const), x, y);

  return (
    <section className="exhibit" aria-labelledby="gap-title">
      <div className="l c gap">
        <h2 id="gap-title">EXHIBIT C: BEHIND MUON, THEN AHEAD</h2>
      </div>
      <div className="l">
        <span>HELD-OUT LOSS MINUS MUON, SAME SEED</span>
        <span>NUMBERS FROM THE RUNS</span>
      </div>
      <figure
        className="plots"
        ref={figRef}
        aria-label="Loss relative to Muon over training. Aurora and row-normalized Muon start about 0.1 nats behind at step 16, are level at step 64, and finish 0.06 to 0.08 ahead at step 256."
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <text className="lbl" x={MARGIN.left} y={11}>
              LOSS MINUS MUON, LOWER IS BETTER
            </text>
            <g transform={`translate(0 ${BAND})`}>
              <Axes
                width={width}
                height={axesHeight}
                x={x}
                y={y}
                xLabel="STEP"
                yLabel=""
                xFormat={(t) => String(Math.round(10 ** t))}
              />
              <path className="id" d={`M${MARGIN.left} ${y(0)}H${width - MARGIN.right}`} />
              <path className="curve" d={path("aurora")} />
              <path className="curve dashed" d={path("row_muon")} />
              {STEPS.flatMap((step, i) =>
                GAP.aurora[i].map((g, j) => (
                  <circle key={`a${i}${j}`} className="seed" cx={x(logSteps[i])} cy={y(g)} r={2.8}>
                    <title>{`Aurora, step ${step}, seed ${j}: ${signed(g)}`}</title>
                  </circle>
                )),
              )}
              {STEPS.flatMap((step, i) =>
                GAP.row_muon[i].map((g, j) => (
                  <circle key={`r${i}${j}`} className="sim" cx={x(logSteps[i])} cy={y(g)} r={2.8}>
                    <title>{`Row-normalized Muon, step ${step}, seed ${j}: ${signed(g)}`}</title>
                  </circle>
                )),
              )}
              <text className="lbl" x={width - MARGIN.right - 8} y={y(0) - 6} textAnchor="end">
                MUON
              </text>
            </g>
          </svg>
        )}
      </figure>
      <div className="l ro">
        <span>SEEDS BEHIND MUON AT STEPS {READ.map((i) => STEPS[i]).join(", ")}</span>
        <span>
          AURORA {behind("aurora")} · ROW MUON {behind("row_muon")} (OF 3)
        </span>
      </div>
      <div className="l">
        <span className="legend">
          SOLID LINE AND FILLED DOTS: AURORA. DASHED LINE AND RINGS: ROW-NORMALIZED MUON. DOTS ARE SEEDS, LINES ARE
          MEANS. STEP AXIS IS LOG SCALE. ONLY THESE FOUR STEPS WERE EVALUATED.
        </span>
      </div>
    </section>
  );
}
