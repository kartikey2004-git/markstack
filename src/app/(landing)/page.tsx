import { HeroSection } from "@/modules/landing/components/hero-section";
import { MechanismPipeline } from "@/modules/landing/components/mechanism-pipeline";
import ReplyRateSection from "@/modules/landing/components/real-message-proof";
import  FaqSection  from "@/modules/landing/components/faq-section";
import CaseStudySection from "@/modules/landing/components/case-study-section";

export default function Home() {
  return (
    <>
      <main>
        <HeroSection />
        <MechanismPipeline />
        <ReplyRateSection />
        <CaseStudySection />
        <FaqSection />
      </main>
    </>
  );
}
