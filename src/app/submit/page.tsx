import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import SubmissionForm from "@/components/SubmissionForm";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Category } from "@/lib/types";

function FormSkeleton() {
  return (
    <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
  );
}

async function SubmitFormLoader() {
  await connection();

  if (!isSupabaseConfigured) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Supabase is not configured</p>
          <p className="mt-1">
            Add your Supabase credentials to <code>.env.local</code> before
            submitting evidence.
          </p>
        </div>
      </div>
    );
  }

  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .order("name", { ascending: true });

  const categories = (data ?? []) as Category[];

  return (
    <div className="space-y-4">
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            Could not load existing categories ({error.message}). You can still
            create a new category below.
          </p>
        </div>
      )}
      <SubmissionForm mode="create" categories={categories} />
    </div>
  );
}

export default function SubmitPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Repository
      </Link>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Submit KPI Evidence
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Share a departmental KPI milestone or best practice along with
          supporting documentation for faculty review.
        </p>
      </div>

      <Suspense fallback={<FormSkeleton />}>
        <SubmitFormLoader />
      </Suspense>
    </div>
  );
}
