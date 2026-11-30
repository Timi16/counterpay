import { LandingMotion } from '@/components/motion';
import { Landing } from './landing';
import './landing.css';

export default function HomePage() {
  return (
    <LandingMotion>
      <Landing />
    </LandingMotion>
  );
}
