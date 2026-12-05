import { PaperMakerApp } from "@/components/PaperMakerApp";
import { VerificationGate } from "@/components/VerificationGate";

export default function Home() {
  return (
    <VerificationGate>
      <PaperMakerApp />
    </VerificationGate>
  );
}
