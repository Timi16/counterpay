'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The market, alive. Decoration only. */
export function Scene({ children }: { children?: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stopped = false;
    let revert = () => {};
    void import('gsap').then(({ gsap }) => {
      if (stopped) return;
      const context = gsap.context(() => {
        gsap.from('[data-sun]', { yPercent: 130, duration: 2, ease: 'steps(18)' });
        gsap.utils.toArray<HTMLElement>('[data-sway]').forEach((canopy, i) => {
          gsap.to(canopy, { xPercent: 1.33, duration: 0.01, repeat: -1, yoyo: true, repeatDelay: 1.5 + i * 0.45, delay: 1 + i * 0.5 });
        });
        gsap.to('[data-legs]', { xPercent: -50, duration: 0.01, repeat: -1, yoyo: true, repeatDelay: 0.3 });
        gsap.fromTo('[data-walk=r]', { left: '-6%' }, { left: '103%', duration: 52, ease: 'steps(280)', repeat: -1 }).progress(0.3);
        gsap.fromTo('[data-walk=l]', { left: '103%' }, { left: '-6%', duration: 64, ease: 'steps(280)', repeat: -1 }).progress(0.42);
      }, element);
      revert = () => context.revert();
    });
    return () => {
      stopped = true;
      revert();
    };
  }, []);
  const walker = (way: 'r' | 'l', src: string, top: number, width: number, rest: number) => (
    <span data-walk={way} className="walker" style={{ top: `${top}%`, left: `${rest}%`, width: `${width}%` }}>
      <span style={way === 'l' ? { transform: 'scaleX(-1)' } : undefined}><img data-legs="" src={src} alt="" /></span>
    </span>
  );
  return (
    <div className="scene" ref={root}>
      <div className="scene-art" aria-hidden="true">
        <img src="/art/hero-base.png" alt="" style={{ inset: 0, width: '100%', height: '100%' }} />
        <span className="scene-sun">
          <svg data-sun="" viewBox="0 0 7 7" shapeRendering="crispEdges"><path fill="#F07834" d="M0 0h7v7h-7z" /><path fill="#FFF4DE" d="M1 1h5v5h-5z" /><path fill="#F07834" d="M2 2h3v3h-3z" /></svg>
        </span>
        <img data-sway="" src="/art/hero-left.png" alt="" style={{ left: 0, top: '38.667%', width: '19%' }} />
        <img data-sway="" src="/art/hero-mid.png" alt="" style={{ left: '67.25%', top: '46.667%', width: '18.5%' }} />
        <img data-sway="" src="/art/hero-right.png" alt="" style={{ left: '81%', top: '38.222%', width: '19%' }} />
        {walker('r', '/art/walker-a.png', 78.5, 4.4, 42)}
        {walker('l', '/art/walker-b.png', 80.5, 4.8, 56)}
      </div>
      {children}
    </div>
  );
}
