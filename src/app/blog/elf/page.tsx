import type { Metadata } from "next";

import { ElfMemo } from "@/components/blog/ElfMemo";
import { SiteNav } from "@/components/SiteNav";
import { elf } from "@/data/blog";
import "@/components/blog/memo.css";

export const metadata: Metadata = {
  title: `${elf.title} — Michael Yao`,
  description:
    "A replication note on the ELF sampler: removing the fresh noise keeps the likelihood gain over ODE sampling and changes the text. With live exhibits.",
};

export default function ElfPostPage() {
  return (
    <>
      <SiteNav />
      {/* The shared nav is position: fixed — this keeps the memo clear of it. */}
      <div className="gl-nav-offset">
        <ElfMemo />
      </div>
    </>
  );
}
