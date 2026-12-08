import React, { Suspense } from "react";
import { TeacherDashboardClient } from "@/components/TeacherDashboardClient";

export default function TeacherDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-600">
          Loading Teacher Portal...
        </div>
      }
    >
      <TeacherDashboardClient />
    </Suspense>
  );
}

