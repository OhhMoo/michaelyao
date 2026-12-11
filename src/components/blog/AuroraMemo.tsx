import type { ReactNode } from "react";

import { aurora } from "@/data/blog";

import { AblationExhibit } from "./AblationExhibit";
import { GapExhibit } from "./GapExhibit";
import { Divider, Memo, Table } from "./Memo";
import { TradeoffExhibit } from "./TradeoffExhibit";

const PAPER = "https://arxiv.org/html/2606.27715v1";
const TRANSFORM =
  "https://github.com/tilde-research/aurora-release/blob/12e30810e1a2226fba77dcb7d6e23f3c4c79726b/src/aurora.py";

const GLANCE: [ReactNode, ReactNode][] = [
  ["Model", "GPT, 162,829,056 nonembedding parameters"],
  ["Training", "2.1M FineWeb tokens, 256 steps, three seeds per optimizer"],
  ["Optimizers", "Muon, row-normalized Muon, Aurora"],
  ["Scope", "Early training only"],
];

export function AuroraMemo() {
  return (
    <Memo labelledBy="aurora-title">
      <div className="l notice">
        <h1 className="hero-title" id="aurora-title">
          {aurora.title}
        </h1>
      </div>
      <div className="l notice dim">
        <span>{aurora.date} · Replicating Aurora</span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          An optimizer can fix the shape of a matrix update and still give some neurons almost nothing. Aurora adds a
          second goal: spread the update evenly across neurons and keep the column geometry.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          I pretrained one GPT three ways, with Muon, with Aurora, and with a simple row-normalized Muon. Then I
          removed the weakest neurons to see what they were worth.
        </span>
      </div>
      <div className="l" />
      <div className="l" />
      <div className="l c gap">
        <span>AT A GLANCE</span>
      </div>
      <Table rows={GLANCE} />
      <div className="l" />
      <div className="l c gap">
        <h2>01. TWO KINDS OF BALANCE</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Take a tall matrix M ∈ ℝ<sup>m×n</sup> with full column rank. Muon&apos;s ideal direction is its polar
          factor:
        </span>
      </div>
      <div className="l" />
      <div className="l eq">
        <span>
          U = M (M<sup>T</sup>M)<sup>−1/2</sup>, U<sup>T</sup>U = I
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Its columns are orthonormal. Its rows are not equally long. In an MLP expansion matrix each row is a
          neuron, so some neurons get tiny updates. The squared row lengths are the leverage scores.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          The easy fix is to normalize the rows afterward. That makes them equal and breaks U<sup>T</sup>U.{" "}
          <a href={PAPER} target="_blank" rel="noreferrer">
            Aurora
          </a>{" "}
          rescales the original matrix and recomputes the polar factor instead, aiming at both. I used the released
          two-iteration version.
        </span>
      </div>
      <div className="l" />
      <Divider />
      <div className="l" />
      <TradeoffExhibit />
      <div className="l" />
      <Divider />
      <div className="l" />
      <div className="l para">
        <span>
          Training showed the same split. Muon&apos;s row lengths varied a lot (CV 0.57). Row-normalized Muon made
          them equal and reached a column error of 0.33. Aurora got CV down to 0.065 and kept the column error at
          0.0004.
        </span>
      </div>
      <div className="l" />
      <div className="l c gap">
        <h2>02. THE WEAKEST NEURONS</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          A small update does not show on its own whether a neuron is useful. So I ranked neurons by gate/up leverage
          and zeroed the lowest 102 of 2,048 before the down projection. I picked the group seperately in each
          trained model. A random group of the same size is the control.
        </span>
      </div>
      <div className="l" />
      <Divider />
      <div className="l" />
      <AblationExhibit />
      <div className="l" />
      <Divider />
      <div className="l" />
      <div className="l para">
        <span>
          In layer 0, removing Muon&apos;s weakest group costs under 0.5% of what a random group costs, in every
          seed. For Aurora it costs 29 to 42%. Row-normalized Muon sits at 18 to 24%.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Layer 12 is a null result. Even the high-leverage group matters little this early. More even updates do not
          automatically mean useful computation everywhere.
        </span>
      </div>
      <div className="l" />
      <div className="l c gap">
        <h2>03. BEHIND MUON, THEN AHEAD</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Loss over time adds a twist. At step 16 both balanced runs trail Muon in every seed. At step 64 Aurora is
          level with it and row-normalized Muon is slightly ahead. At step 256 both lead in every seed. Only four
          steps were evaluated, so the crossover could have occured anywhere in between.
        </span>
      </div>
      <div className="l" />
      <Divider />
      <div className="l" />
      <GapExhibit />
      <div className="l" />
      <Divider />
      <div className="l" />
      <div className="l c gap">
        <h2>04. WHAT AURORA THROWS AWAY</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          The{" "}
          <a href={TRANSFORM} target="_blank" rel="noreferrer">
            released transform
          </a>{" "}
          starts by normalizing each row of the effective momentum. A positive constant on a row cancels:
        </span>
      </div>
      <div className="l" />
      <div className="l eq">
        <span>
          c<sub>i</sub>M<sub>i</sub> / ‖c<sub>i</sub>M<sub>i</sub>‖ = M<sub>i</sub> / ‖M<sub>i</sub>‖, c<sub>i</sub>{" "}
          &gt; 0
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          So it keeps the row directions and drops their relative sizes. A small row could be a real signal that keeps
          getting suppressed. It could also be noise. Equal budgets treat both the same way. What does the optimizer
          give up to get this balance?
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          My guess is that balancing helps most when weak rows point the same way accross independent minibatches. The
          next test measures that agreement and ties it to ablation cost. These runs do not show whether discarding
          sizes causes the benefit. The paper already reports better objective alignment for its Riemannian variant.
        </span>
      </div>
      <div className="l" />
      <div className="l c">
        <span>*** END OF NOTE ***</span>
      </div>
    </Memo>
  );
}
