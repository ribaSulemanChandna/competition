import { HeroSection } from '../components/HeroSection.tsx';
import { StatsSection } from '../components/StatsSection.tsx';
import { HowItWorksSection } from '../components/HowItWorksSection.tsx';
import { CompatibilitySection } from '../components/CompatibilitySection.tsx';
import { DonorCtaSection } from '../components/DonorCtaSection.tsx';
import { EmergencyCtaSection } from '../components/EmergencyCtaSection.tsx';

export function LandingPage() {
  return (
    <>
      <HeroSection />
      <StatsSection />
      <HowItWorksSection />
      <CompatibilitySection />
      <DonorCtaSection />
      <EmergencyCtaSection />
    </>
  );
}
