import Link from "next/link";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-slate-100 py-10 px-4">
      <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-900">
                Terms of Service &amp; Affiliate Policy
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
            1. Independent Educational Software (Non-Affiliation Disclaimer)
          </h2>
          <p>
            BISE Paper Maker is an independent software-as-a-service (SaaS)
            platform built to help teachers, schools, and academies generate
            original practice assessments and classroom test papers. We are{" "}
            <strong>
              not affiliated with, authorized by, endorsed by, or officially
              connected to
            </strong>{" "}
            BISE Lahore, any Board of Intermediate &amp; Secondary Education in
            Punjab, or PECTAA / PCTB. All exam questions are freshly generated
            original assessment items aligned with publicly available curriculum
            topics and Student Learning Outcomes (SLOs).
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            2. Subscriptions, Verification &amp; Refunds
          </h2>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              Every new account receives free trial paper generations so users
              can evaluate the software before paying.
            </li>
            <li>
              Paid plans (Individual Teacher, Teacher Pro, Academy, Academy Pro)
              grant daily AI paper quotas for the stated billing period (30
              days) upon Admin verification of JazzCash, EasyPaisa, or Bank
              Transfer receipts.
            </li>
            <li>
              Because AI compute resources are consumed immediately upon
              generation, activated subscriptions are generally non-refundable
              once used; duplicate or erroneous transfers are refunded in full
              upon verification.
            </li>
          </ul>
        </section>

        <section
          id="affiliate"
          className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-2 text-sm text-slate-700 leading-relaxed"
        >
          <div className="flex items-center gap-2 text-emerald-900">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <h2 className="text-base font-extrabold">
              3. Single-Tier Direct Affiliate &amp; Sales Partner Policy
            </h2>
          </div>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>
              <strong>Strict Single-Tier (Direct Only):</strong> Commissions are
              paid <strong>exclusively on direct, first-hand software sales</strong>{" "}
              (Level 1). BISE Paper Maker does{" "}
              <strong>not</strong> operate multi-level marketing (MLM), nested
              downline payouts, or pyramid/recruitment schemes.
            </li>
            <li>
              <strong>Zero Fee / No Purchase Required:</strong> Teachers and
              Admin-appointed Sales Partners do not need to pay any joining fee
              or maintain an active paid subscription to share their referral
              link and earn direct sales commissions.
            </li>
            <li>
              <strong>Honest Marketing Only:</strong> Affiliates and Sales
              Partners must market the actual educational software and its
              classroom value. False income claims, misleading promises of
              &ldquo;passive recruitment earnings,&rdquo; or spam are strictly
              prohibited and result in immediate account termination.
            </li>
            <li>
              <strong>Payouts:</strong> Verified direct commissions may be
              withdrawn to JazzCash, EasyPaisa, or a local Bank Account upon
              request and verification by Admin.
            </li>
          </ul>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            4. Acceptable Use of AI Services
          </h2>
          <p>
            Users must not use the Paper Maker Studio or optional AI Services
            (AI Chat, Voice Call, Image Generator, Stickers/GIFs) to generate
            illegal, defamatory, sexually explicit, hateful, fraudulent, or
            copyright-infringing content, or to impersonate real individuals.
            Teachers are responsible for reviewing AI-generated exam papers and
            answer keys before printing or distributing them to students.
          </p>
        </section>

        <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
          <h2 className="text-base font-extrabold text-slate-900">
            5. Account Suspension &amp; Contact
          </h2>
          <p>
            Main Admin reserves the right to suspend accounts that abuse AI
            quotas, submit fraudulent payment receipts, or violate these Terms.
            For support, disputes, or account deletion requests, please contact
            the official WhatsApp support number listed in your Portal.
          </p>
        </section>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
          <Link href="/privacy" className="font-bold text-emerald-700 hover:underline">
            Read Privacy Policy →
          </Link>
          <Link href="/signup" className="font-bold text-slate-700 hover:underline">
            Back to Sign Up
          </Link>
        </div>
      </div>
    </main>
  );
}

