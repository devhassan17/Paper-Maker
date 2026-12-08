import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export default function LegalFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer
      className={
        compact
          ? "no-print border-t border-slate-200 bg-white/80 py-4 px-4 text-center text-[11px] text-slate-500"
          : "no-print border-t border-slate-200 bg-slate-50 py-6 px-4 text-xs text-slate-500"
      }
    >
      <div className="mx-auto max-w-6xl space-y-2 text-center">
        <p className="inline-flex items-center justify-center gap-1.5 text-[11px] text-slate-600">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
          <span>
            <strong>Independent Educational Software:</strong> BISE Paper Maker
            is an independent AI productivity tool and is{" "}
            <strong>not affiliated with, endorsed by, or officially connected to</strong>{" "}
            BISE Lahore, any Punjab Board, or PECTAA/PCTB.
          </span>
        </p>
        <div className="flex flex-wrap items-center justify-center gap-4 text-[11px] font-semibold text-slate-600">
          <Link href="/terms" className="hover:text-emerald-700 hover:underline">
            Terms of Service
          </Link>
          <span>•</span>
          <Link
            href="/terms#affiliate"
            className="hover:text-emerald-700 hover:underline"
          >
            Direct Affiliate Policy
          </Link>
          <span>•</span>
          <Link
            href="/privacy"
            className="hover:text-emerald-700 hover:underline"
          >
            Privacy Policy
          </Link>
        </div>
      </div>
    </footer>
  );
}

