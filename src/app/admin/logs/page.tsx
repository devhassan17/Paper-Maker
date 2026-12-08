import React, { Suspense } from "react";
import { AdminLogsClient } from "@/components/AdminLogsClient";

export default function AdminLogsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white text-sm">
          Loading Admin Logs...
        </div>
      }
    >
      <AdminLogsClient />
    </Suspense>
  );
}

