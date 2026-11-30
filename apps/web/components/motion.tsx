'use client';

import { useEffect, useRef, type ReactNode } from 'react';

type Kind = 'landing' | 'app' | 'paid';

/**
 * Runs a GSAP sequence on its children. The markup is complete without it, and
 * nothing runs when the viewer prefers reduced motion. GSAP loads on demand.
 */
function Motion({ kind, className, children }: { kind: Kind; className?: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stopped = false;
    let cleanup = () => {};
    void Promise.all([import('gsap'), import('@/lib/motion')]).then(([{ gsap }, motion]) => {
      if (stopped) return;
      let stop: (() => void) | void;
      const context = gsap.context(() => {
        stop = motion[kind](element);
      }, element);
      cleanup = () => {
        context.revert();
        stop?.();
      };
    });
    return () => {
      stopped = true;
      cleanup();
    };
  }, [kind]);
  return (
    <div ref={root} className={className}>
      {children}
    </div>
  );
}

export const LandingMotion = ({ children }: { children: ReactNode }) => <Motion kind="landing">{children}</Motion>;
export const PaidMotion = ({ className, children }: { className?: string; children: ReactNode }) => (
  <Motion kind="paid" className={className}>
    {children}
  </Motion>
);
