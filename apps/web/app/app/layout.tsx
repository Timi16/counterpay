import type { ReactNode } from 'react';
import { Shell, SignedIn } from '@/components/shell';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SignedIn>
      <Shell>{children}</Shell>
    </SignedIn>
  );
}
