import { HeroSection } from '../components/home/HeroSection';
import { WorkSection } from '../components/home/WorkSection';
import { ApproachSection } from '../components/home/ApproachSection';
import { ContactSection } from '../components/home/ContactSection';

export default function HomePage() {
  return (
    <main id="main">
      <HeroSection />
      <WorkSection />
      <ApproachSection />
      <ContactSection />
    </main>
  );
}
