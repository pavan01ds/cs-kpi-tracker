import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { AlertTriangle, Sparkles, Upload } from "lucide-react";
import PublicGallery from "@/components/PublicGallery";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { Category, Submission } from "@/lib/types";

function GallerySkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
          />
        ))}
      </div>
    </div>
  );
}

async function ApprovedRepositorySection() {
  await connection();

  if (!isSupabaseConfigured) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div>
          <p className="font-semibold">Supabase is not configured</p>
          <p className="mt-1 text-amber-800">
            Set <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in your environment to
            load categories and approved submissions.
          </p>
        </div>
      </div>
    );
  }

  const [categoriesResult, submissionsResult] = await Promise.all([
    supabase.from("categories").select("*").order("name", { ascending: true }),
    supabase
      .from("submissions")
      .select("*")
      .eq("status", "approved")
      .order("created_at", { ascending: false }),
  ]);

  const errorMessage =
    categoriesResult.error?.message || submissionsResult.error?.message;

  if (errorMessage) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
        <div>
          <p className="font-semibold">Unable to load repository data</p>
          <p className="mt-1">{errorMessage}</p>
        </div>
      </div>
    );
  }

  const categories = (categoriesResult.data ?? []) as Category[];
  const submissions = (submissionsResult.data ?? []) as Submission[];

  return <PublicGallery categories={categories} submissions={submissions} />;
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="mb-8 rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-600 via-indigo-600 to-slate-900 px-6 py-8 text-white shadow-sm sm:px-8 sm:py-10">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-indigo-100 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              Verified Department Showcase
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              CS Department KPI &amp; Best Practices Repository
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-indigo-100 sm:text-base">
              Browse faculty-approved academic achievements, project artifacts,
              and departmental best practices grouped by KPI category.
            </p>
          </div>
          <div className="shrink-0">
            <Link
              href="/submit"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition-colors hover:bg-indigo-50"
            >
              <Upload className="h-4 w-4" />
              Submit Evidence
            </Link>
          </div>
        </div>
      </section>

      <Suspense fallback={<GallerySkeleton />}>
        <ApprovedRepositorySection />
      </Suspense>
    </div>
  );
}
