import Link from 'next/link';
import { Mark } from '@/components/icon';

export default function NotFound() {
  return (
    <div className="phone-full" style={{ minHeight: '100vh' }}>
      <span className="brand"><Mark />CounterPay</span>
      <h1>Nothing here.</h1>
      <p>The link may be wrong or incomplete.</p>
      <Link className="btn" href="/">Go to the start</Link>
    </div>
  );
}
