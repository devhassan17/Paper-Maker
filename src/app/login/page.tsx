import React, { Suspense } from "react";
import { AuthPageClient } from "@/components/AuthPageClient";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm">
          Loading Sign In...
        </div>
      }
    >
      <AuthPageClient mode="login" />
    </Suspense>
  );
}

