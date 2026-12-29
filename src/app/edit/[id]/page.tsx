import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import SubmissionForm from "@/components/SubmissionForm";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Category, Submission } from "@/lib/types";

function FormSkeleton() {
  return (
    <div className="h-[520px] animate-pulse rounded-2xl border border-slate-200 bg-white" />
  );
}

async function EditSubmissionLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  if (!isSupabaseConfigured) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Supabase is not configured</p>
          <p className="mt-1">
            Add your Supabase credentials to <code>.env.local</code> to load and
            edit submissions.
          </p>
        </div>
      </div>
    );
  }

  const [categoriesResult, submissionResult] = await Promise.all([
    supabase.from("categories").select("*").order("name", { ascending: true }),
    supabase.from("submissions").select("*").eq("id", id).maybeSingle(),
  ]);

  if (submissionResult.error) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Failed to load submission</p>
          <p className="mt-1">{submissionResult.error.message}</p>
        </div>
      </div>
    );
  }

  if (!submissionResult.data) {
    notFound();
  }

  const categories = (categoriesResult.data ?? []) as Category[];
  const submission = submissionResult.data as Submission;

  return (
    <SubmissionForm
      mode="edit"
      categories={categories}
      initialSubmission={submission}
    />
  );
}

export default function EditSubmissionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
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
          Edit Submission
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Update submission details or upload revised evidence. Saving changes
          sets the submission status back to Pending for faculty re-approval.
        </p>
      </div>

      <Suspense fallback={<FormSkeleton />}>
        <EditSubmissionLoader params={params} />
      </Suspense>
    </div>
  );
}
