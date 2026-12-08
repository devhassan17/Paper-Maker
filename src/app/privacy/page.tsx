import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-100 py-10 px-4">
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-700 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">
                Privacy Policy
              </h1>
              <p className="text-xs text-slate-500">
                BISE Paper Maker • Last updated December 2026
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Home
          </Link>
        </div>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            1. Information We Collect
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Account Information:</strong> Full name, username,
              optional email, phone/WhatsApp number, school/academy name, and
              encrypted (salted scrypt hash) password.
            </li>
            <li>
              <strong>Generated Papers Archive:</strong> Exam papers, syllabus
              selections, and answer sheets generated in Paper Studio are stored
              in your account archive so you can re-open or download them
              anytime.
            </li>
            <li>
              <strong>Billing &amp; Payout Verification:</strong> Transaction
              IDs, payment methods, optional receipt screenshots, and payout
              account details submitted for manual approval.
            </li>
            <li>
              <strong>Security Logs:</strong> Login timestamps, IP address, and
              browser user-agent to protect accounts against unauthorized
              access.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            2. AI Processing, Microphone &amp; Uploads
          </h2>
          <p>
            Prompts, uploaded question images, and optional recorded voice notes
            submitted in Paper Studio or AI Services are sent securely to the{" "}
            <strong>Google Gemini API</strong> solely to generate your requested
            exam paper, answer, image, or sticker. Microphone access is used{" "}
            <strong>only</strong> when you explicitly tap Record or Start Voice
            Call — never in the background. Please avoid submitting sensitive
            personal, financial, or confidential student identity data inside AI
            chat prompts.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            3. Local Browser Storage &amp; Cookies
          </h2>
          <p>
            We use a single secure, HTTP-only session cookie (
            <code>bise_saas_session</code>) to keep you signed in. AI Chat
            conversations and PWA install preferences are stored locally in your
            browser&apos;s <code>localStorage</code> and can be cleared by you
            at any time.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            4. Data Retention &amp; Deletion
          </h2>
          <p>
            We never sell your personal data to third parties. You may delete
            saved papers from your Papers Archive anytime, or contact official
            support to request complete deletion of your account and associated
            records.
          </p>
        </section>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <Link href="/terms" className="font-bold text-emerald-700 hover:underline">
            ← Read Terms of Service
          </Link>
          <Link href="/signup" className="font-bold text-slate-700 hover:underline">
            Back to Sign Up
          </Link>
        </div>
      </div>
    </main>
  );
}

