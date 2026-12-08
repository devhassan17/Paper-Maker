import React, { Suspense } from "react";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white text-sm">
          Loading Main Admin Panel...
        </div>
      }
    >
      <AdminDashboardClient />
    </Suspense>
  );
}

