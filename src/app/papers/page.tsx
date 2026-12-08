import React, { Suspense } from "react";
import { GeneratedPapersLibraryClient } from "@/components/GeneratedPapersLibraryClient";

export default function GeneratedPapersPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-600">
          Loading Generated Papers Archive...
        </div>
      }
    >
      <GeneratedPapersLibraryClient />
    </Suspense>
  );
}

