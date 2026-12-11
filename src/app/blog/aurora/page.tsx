import type { Metadata } from "next";

import { AuroraMemo } from "@/components/blog/AuroraMemo";
import { SiteNav } from "@/components/SiteNav";
import { aurora } from "@/data/blog";
import "@/components/blog/memo.css";

export const metadata: Metadata = {
  title: `${aurora.title} — Michael Yao`,
  description:
    "Replicating Aurora: balanced updates, weak-neuron ablations and early-training loss against Muon, with live exhibits.",
};

export default function AuroraPostPage() {
  return (
    <>
      <SiteNav />
      {/* The shared nav is position: fixed — this keeps the memo clear of it. */}
      <div className="gl-nav-offset">
        <AuroraMemo />
      </div>
    </>
  );
}
