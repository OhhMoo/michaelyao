"use client";

import { useRef, useState } from "react";

import { Choice } from "./ExhibitControls";
import { Axes, MARGIN, scale, snap } from "./plot";
import { useTween } from "./useTween";
import { useAnimationLoop, useBox, usePrefersReducedMotion } from "./useExhibit";

/**
 * The same-momentum check: one final Muon momentum (seed 0, six matrices), pushed through each
 * transform. cv is the spread of row lengths and err is how far U^T U is from the identity.
 */
const MUON = { cv: 0.571752, err: 0.00858291 };
const ROW = { cv: 1.58247e-7, err: 0.669292 };
const AURORA = [
  { iterations: 1, cv: 0.16987, err: 0.000436222 },
  { iterations: 2, cv: 0.0620559, err: 0.000427017 },
  { iterations: 4, cv: 0.00986166, err: 0.000426718 },
];
const ITERATIONS = AURORA.map((a) => a.iterations);

const X_DOMAIN: [number, number] = [-7.5, 0.3];
const Y_DOMAIN: [number, number] = [-4.2, 0.3];
const BAND = 16;
const TOUR_MS = 2400;

const log = Math.log10;
const power = (t: number) => (t === 0 ? "1" : `1e${t}`);
const short = (v: number) => (v < 0.001 ? v.toExponential(1) : v.toPrecision(2));

export function TradeoffExhibit() {
  const figRef = useRef<HTMLElement>(null);
  const clock = useRef(0);
  const reduce = usePrefersReducedMotion();
  const [picked, setPicked] = useState(false);
  const [iterations, setIterations] = useState(2);
  const { width, line } = useBox(figRef);

  const current = AURORA.find((a) => a.iterations === iterations) ?? AURORA[1];
  const [ax, ay] = useTween([log(current.cv), log(current.err)], 700);

  useAnimationLoop(figRef, !picked && !reduce, (dt) => {
    clock.current += dt;
    if (clock.current < TOUR_MS) return;
    clock.current = 0;
    setIterations((it) => ITERATIONS[(ITERATIONS.indexOf(it) + 1) % ITERATIONS.length]);
  });

  const height = snap(BAND + Math.max(260, Math.min(width * 0.5, 340)), line);
  const axesHeight = height - BAND;
  const x = scale(X_DOMAIN, [MARGIN.left + 6, width - MARGIN.right - 6], [-6, -4, -2, 0]);
  const y = scale(Y_DOMAIN, [axesHeight - MARGIN.bottom, MARGIN.top], [-4, -3, -2, -1, 0]);
  const mu = [x(log(MUON.cv)), y(log(MUON.err))];
  const row = [x(log(ROW.cv)), y(log(ROW.err))];
  const now = [x(ax), y(ay)];
  const ghosts = AURORA.map((a) => [x(log(a.cv)), y(log(a.err))]);

  return (
    <section className="exhibit" aria-labelledby="tradeoff-title">
      <div className="l c gap">
        <h2 id="tradeoff-title">EXHIBIT A: TWO WAYS TO EQUALIZE THE ROWS</h2>
      </div>
      <div className="l">
        <span>ONE MUON MOMENTUM, THREE TRANSFORMS</span>
        <span>NUMBERS FROM THE RUNS</span>
      </div>
      <Choice label="AURORA ITERATIONS" options={ITERATIONS} value={iterations} format={String} onChange={(next) => {
        setPicked(true);
        setIterations(next);
      }} />
      <figure
        className="plots"
        ref={figRef}
        aria-label="Row-length spread across, column error up, both on log scales. Muon sits in the middle. Row-normalizing jumps to equal rows but a column error near 0.67. Aurora moves toward equal rows as its iterations grow while its column error stays near 0.0004."
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <text className="lbl" x={MARGIN.left} y={11}>
              COLUMN ERROR, LOWER IS BETTER
            </text>
            <g transform={`translate(0 ${BAND})`}>
              <Axes
                width={width}
                height={axesHeight}
                x={x}
                y={y}
                xLabel="ROW SPREAD (CV)"
                yLabel=""
                xFormat={power}
                yFormat={power}
              />
              <path className="id" d={`M${mu[0]} ${mu[1]}L${row[0]} ${row[1]}`} />
              <path className="web" d={`M${mu[0]} ${mu[1]}L${now[0]} ${now[1]}`} />
              <path
                className="id"
                d={ghosts.map(([gx, gy], i) => `${i ? "L" : "M"}${gx.toFixed(1)} ${gy.toFixed(1)}`).join("")}
              />
              {ghosts.map(([gx, gy], i) => (
                <circle key={i} className="sim" cx={gx} cy={gy} r={3} />
              ))}
              <circle className="dot" cx={mu[0]} cy={mu[1]} r={6} />
              <text className="lbl" x={mu[0] + 11} y={mu[1] - 8}>
                MUON
              </text>
              <rect className="pt-ode" x={row[0] - 6} y={row[1] - 6} width={12} height={12} transform={`rotate(45 ${row[0]} ${row[1]})`} />
              <text className="lbl" x={row[0] + 17} y={row[1] + 4}>
                ROW-NORMALIZED MUON
              </text>
              <rect className="dot" x={now[0] - 6} y={now[1] - 6} width={12} height={12} />
              <text className="lbl" x={now[0] - 12} y={now[1] - 11} textAnchor="end">
                AURORA, {iterations} {iterations === 1 ? "ITERATION" : "ITERATIONS"}
              </text>
            </g>
          </svg>
        )}
      </figure>
      <div className="l ro">
        <span>AURORA{iterations === 2 ? " (RELEASED)" : ""}</span>
        <span>
          ROW CV {short(current.cv)} · COLUMN ERROR {short(current.err)}
        </span>
      </div>
      <div className="l ro">
        <span>
          MUON: CV {short(MUON.cv)} · ERROR {short(MUON.err)}
        </span>
        <span>
          ROW-NORMALIZED: CV {short(ROW.cv)} · ERROR {short(ROW.err)}
        </span>
      </div>
      <div className="l">
        <span className="legend">
          BOTH AXES ARE LOG SCALES AND LOWER IS BETTER, SO THE BOTTOM LEFT IS BEST. THE FINAL MUON MOMENTUM OF SEED 0, SIX MATRICES, GOES THROUGH EACH TRANSFORM.
          HOLLOW DOTS MARK AURORA AT 1, 2 AND 4 ITERATIONS. THE RELEASED VERSION USES 2.
        </span>
      </div>
    </section>
  );
}
