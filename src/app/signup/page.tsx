import React, { Suspense } from "react";
import { AuthPageClient } from "@/components/AuthPageClient";

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-900 flex items-center justify-center text-white text-sm">
          Loading Sign Up...
        </div>
      }
    >
      <AuthPageClient mode="signup" />
    </Suspense>
  );
}

