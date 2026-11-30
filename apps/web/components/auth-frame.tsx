import Link from 'next/link';
import type { ReactNode } from 'react';
import { Mark } from './icon';
import { Scene } from './scene';

export function AuthFrame({ children, scene }: { children: ReactNode; scene?: ReactNode }) {
  return (
    <div className="auth">
      <div className="left">
        <Link className="brand" href="/"><Mark />CounterPay</Link>
        {children}
      </div>
      <Scene>{scene}</Scene>
    </div>
  );
}
