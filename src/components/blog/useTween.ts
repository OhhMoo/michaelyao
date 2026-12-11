"use client";

import { useEffect, useRef, useState } from "react";

import { easeOutCubic } from "@/lib/tween";

import { usePrefersReducedMotion } from "./useExhibit";

/** Eases a list of numbers toward `target` each time it changes. With reduced motion it jumps. */
export function useTween(target: readonly number[], ms = 650): number[] {
  const reduce = usePrefersReducedMotion();
  const key = target.join(",");
  const latest = useRef(target);
  const shown = useRef<number[]>([...target]);
  const [value, setValue] = useState<number[]>(() => [...target]);

  useEffect(() => {
    latest.current = target;
  });

  useEffect(() => {
    if (reduce) return;
    const goal = latest.current;
    const from = shown.current;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = easeOutCubic((now - start) / ms);
      const next = goal.map((g, i) => (from[i] ?? g) + (g - (from[i] ?? g)) * k);
      shown.current = next;
      setValue(next);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, reduce, ms]);

  return reduce ? [...target] : value;
}
