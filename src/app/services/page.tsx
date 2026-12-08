import { Suspense } from "react";
import AiServicesHubClient from "@/components/AiServicesHubClient";

export default function ServicesPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm font-semibold text-slate-600">
          Loading AI Services Portal...
        </div>
      }
    >
      <AiServicesHubClient />
    </Suspense>
  );
}

