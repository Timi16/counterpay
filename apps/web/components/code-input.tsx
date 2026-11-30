'use client';

import { useEffect, useRef, useState } from 'react';
import { digits } from '@/lib/codes';

export type CodeState = 'idle' | 'busy' | 'wrong' | 'right';

/**
 * Six cells drawn over one real input, so paste, autofill from a message, screen
 * readers and deleting all work as they do in any text field.
 */
export function CodeInput({ value, state, onChange, onDone }: { value: string; state: CodeState; onChange: (value: string) => void; onDone: (value: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const cells = useRef<HTMLDivElement>(null);
  const [focused, setFocused] = useState(false);
  const length = useRef(0);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (state === 'wrong') input.current?.focus();
  }, [state]);

  // Motion only. Every state is also shown without it.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const all = [...(cells.current?.children ?? [])];
    const added = value.length > length.current;
    const at = value.length - 1;
    length.current = value.length;
    let stopped = false;
    void import('gsap').then(({ gsap }) => {
      if (stopped) return;
      if (state === 'wrong') gsap.fromTo(cells.current, { x: 0 }, { keyframes: { x: [0, -12, 10, -7, 5, 0] }, duration: 0.45, ease: 'power2.out' });
      else if (state === 'right') {
        gsap.timeline()
          .to(all, { y: -14, duration: 0.18, stagger: 0.045, ease: 'power2.out' })
          .to(all, { y: 0, duration: 0.5, stagger: 0.045, ease: 'bounce.out' }, 0.14);
      } else if (added && all[at]) gsap.fromTo(all[at], { scale: 0.82 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
    });
    return () => {
      stopped = true;
    };
  }, [value, state]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let stopped = false;
    void import('gsap').then(({ gsap }) => {
      if (!stopped && cells.current) gsap.from(cells.current.children, { y: 26, scale: 0.6, duration: 0.6, stagger: 0.06, ease: 'back.out(2)' });
    });
    return () => {
      stopped = true;
    };
  }, []);

  return (
    <div className="code" data-state={state}>
      <div className="cells" ref={cells} aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} data-on={value[i] ? '' : undefined} data-next={focused && i === Math.min(value.length, 5) ? '' : undefined}>{value[i] ?? ''}</span>
        ))}
      </div>
      <input
        ref={input}
        name="code"
        aria-label="Six-digit code"
        aria-invalid={state === 'wrong'}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        disabled={state === 'busy' || state === 'right'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onSelect={(event) => {
          // One caret at the end. The cells have no caret of their own.
          const end = event.currentTarget.value.length;
          if (event.currentTarget.selectionStart !== end || event.currentTarget.selectionEnd !== end) event.currentTarget.setSelectionRange(end, end);
        }}
        onChange={(event) => {
          const next = digits(event.target.value);
          onChange(next);
          if (next.length === 6 && next !== value) onDone(next);
        }}
        onPaste={(event) => {
          event.preventDefault();
          const next = digits(event.clipboardData.getData('text'));
          if (!next) return;
          onChange(next);
          if (next.length === 6) onDone(next);
        }}
      />
    </div>
  );
}
