import type { Metadata } from 'next';
import { VerifyForm } from '@/components/verify-form';

export const metadata: Metadata = { title: 'Confirm your email' };

export default function Page() {
  return <VerifyForm />;
}
