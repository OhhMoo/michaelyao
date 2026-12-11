import type { ReactNode } from "react";

import { elf } from "@/data/blog";

import { Divider, Memo, Table } from "./Memo";
import { SamplerScatterExhibit } from "./SamplerScatterExhibit";
import { ToySamplerExhibit } from "./ToySamplerExhibit";

const SAMPLER_CODE =
  "https://github.com/lillian039/ELF/blob/b29d8833609e9ab7f67cd9da39435ac5cea04837/src/utils/sampling_utils.py";
const ELF_PAPER = "https://arxiv.org/html/2605.10938v3";
const DU_MA = "https://arxiv.org/html/2606.08810v3";

const GLANCE: [ReactNode, ReactNode][] = [
  ["Model", "Released ELF-B, no retraining"],
  ["Samplers", "SDE, zero fresh noise, reused noise, ODE"],
  ["Scored by", "GPT-2-small likelihood, 128 paired starts each"],
  ["Result", "Zero fresh noise keeps the likelihood gain and changes the text"],
];

export function ElfMemo() {
  return (
    <Memo labelledBy="elf-title">
      <div className="l notice">
        <h1 className="hero-title" id="elf-title">
          {elf.title}
        </h1>
      </div>
      <div className="l notice dim">
        <span>{elf.date} · Replication note</span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          ELF writes text by moving noise through embedding space. It starts with a random vector for each token,
          predicts a cleaner version again and again, then decodes the end state.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          I ran the released model and took out the fresh noise its sampler adds. The likelihood gain over plain ODE
          sampling stayed. The text changed a lot.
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
        <h2>01. WHAT THE SAMPLER DOES</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          The{" "}
          <a href={SAMPLER_CODE} target="_blank" rel="noreferrer">
            released SDE sampler
          </a>{" "}
          does three things before the model moves the state. It contracts the state. It moves the model&apos;s clock
          backward. It mixes in fresh noise ε. For a step from t to t + Δt:
        </span>
      </div>
      <div className="l" />
      <div className="l eq">
        <span>α = clip(1 − γΔt, 0, 1)</span>
      </div>
      <div className="l eq">
        <span>
          z<sub>b</sub> = αz + (1 − α)ε
        </span>
      </div>
      <div className="l eq">
        <span>
          t<sub>b</sub> = αt
        </span>
      </div>
      <div className="l eq">
        <span>
          z<sub>next</sub> = z<sub>b</sub> + (t + Δt − t<sub>b</sub>) v(z<sub>b</sub>, t<sub>b</sub>)
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          To pull the three apart, I ran four samplers from the same starts. Zero fresh noise swaps ε for a zero
          vector. Reused noise swaps it for the starting draw. ODE skips the contraction.
        </span>
      </div>
      <div className="l" />
      <Divider />
      <div className="l" />
      <ToySamplerExhibit />
      <div className="l" />
      <Divider />
      <div className="l" />
      <div className="l para">
        <span>
          In this toy, fresh noise re-rolls where a point ends up. The other three samplers send each start to the
          same place. My guess is that fresh noise does the same job in ELF.
        </span>
      </div>
      <div className="l" />
      <div className="l c gap">
        <h2>02. THE GAIN SURVIVES</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>The useful number is the share of the SDE gain over ODE that remains:</span>
      </div>
      <div className="l" />
      <div className="l eq">
        <span>
          retained gain = (NLL<sub>ODE</sub> − NLL<sub>zero</sub>) / (NLL<sub>ODE</sub> − NLL<sub>SDE</sub>)
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          At 32 steps it was 101.2%, with a 95% interval of 97.4 to 105.7%. At 64 steps it was 102.9%, with an
          interval of 96.9 to 108.8%. Both clear the preregistered 75% bar. A value above 100% does not show a real
          improvement.
        </span>
      </div>
      <div className="l" />
      <Divider />
      <div className="l" />
      <SamplerScatterExhibit />
      <div className="l" />
      <Divider />
      <div className="l" />
      <div className="l para">
        <span>
          Reused noise lands near ODE. Zero noise and reused noise are both deterministic, yet they take very differnt
          paths through embedding space.
        </span>
      </div>
      <div className="l" />
      <div className="l c gap">
        <h2>03. SIMILAR SCORES, DIFFERENT TEXT</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Zero noise matches SDE on the the entropy and repeated 4-grams. Only 35.4% of its tokens match the SDE text
          at 32 steps, and 37.2% at 64. The fresh draws still decide which sequence comes out.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          Watch the repeats too. The SDE sampler&apos;s repeated 4-grams rose from 6.8% at 32 steps to 15.2% at 64,
          while likelihood improved. A likelihood score and a diversity check measure different things. I scored with
          GPT-2-small. The paper&apos;s headline numbers use GPT-2-Large.
        </span>
      </div>
      <div className="l" />
      <div className="l c gap">
        <h2>04. WHAT&apos;S NEXT</h2>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          My guess is that contraction and the backward clock supply the useful correction, and fresh noise picks the
          sequence. The next experiment will seperate contraction from the clock change. After that, fewer-step and
          conditional generation can test where fresh noise helps again.
        </span>
      </div>
      <div className="l" />
      <div className="l para">
        <span>
          The{" "}
          <a href={ELF_PAPER} target="_blank" rel="noreferrer">
            ELF paper
          </a>{" "}
          compares sampling methods.{" "}
          <a href={DU_MA} target="_blank" rel="noreferrer">
            Du and Ma
          </a>{" "}
          study other noise coefficients, decoder basins and self-conditioning. This note asks which part of the
          released sampler produces the likelihood gain.
        </span>
      </div>
      <div className="l" />
      <div className="l c">
        <span>*** END OF NOTE ***</span>
      </div>
    </Memo>
  );
}
