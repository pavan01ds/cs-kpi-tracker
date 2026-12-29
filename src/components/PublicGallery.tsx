"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  FileText,
  Filter,
  FolderOpen,
  Pencil,
  Search,
  Upload,
  User,
  X,
} from "lucide-react";
import type { Category, Submission } from "@/lib/types";

interface PublicGalleryProps {
  categories: Category[];
  submissions: Submission[];
}

function formatDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export default function PublicGallery({
  categories,
  submissions,
}: PublicGalleryProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    for (const cat of categories) {
      map.set(cat.id, cat);
    }
    return map;
  }, [categories]);

  const filteredSubmissions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return submissions.filter((item) => {
      if (
        selectedCategoryId !== "all" &&
        item.category_id !== selectedCategoryId
      ) {
        return false;
      }

      if (!query) return true;

      const categoryName =
        categoryMap.get(item.category_id)?.name ??
        item.category?.name ??
        "Uncategorized";

      return (
        item.title.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.student_name.toLowerCase().includes(query) ||
        categoryName.toLowerCase().includes(query)
      );
    });
  }, [submissions, searchQuery, selectedCategoryId, categoryMap]);

  const groupedSubmissions = useMemo(() => {
    const groups = new Map<
      string,
      { id: string; name: string; items: Submission[] }
    >();

    for (const cat of categories) {
      groups.set(cat.id, { id: cat.id, name: cat.name, items: [] });
    }

    for (const submission of filteredSubmissions) {
      const existing = groups.get(submission.category_id);
      if (existing) {
        existing.items.push(submission);
      } else {
        const fallbackId = submission.category_id || "uncategorized";
        const fallbackName = submission.category?.name ?? "Uncategorized";
        const fallbackGroup = groups.get(fallbackId) ?? {
          id: fallbackId,
          name: fallbackName,
          items: [],
        };
        fallbackGroup.items.push(submission);
        groups.set(fallbackId, fallbackGroup);
      }
    }

    return Array.from(groups.values()).filter((group) => group.items.length > 0);
  }, [categories, filteredSubmissions]);

  const activeCategoryCount = useMemo(() => {
    const uniqueIds = new Set(submissions.map((s) => s.category_id));
    return uniqueIds.size;
  }, [submissions]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedCategoryId !== "all";

  return (
    <div className="space-y-8">
      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Approved Submissions
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {submissions.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Active Categories
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {activeCategoryCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            Showing Results
          </p>
          <p className="mt-1 text-2xl font-bold text-indigo-600">
            {filteredSubmissions.length}
          </p>
        </div>
      </div>

      {/* Search & Category Filter Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, student name, description, or category..."
            aria-label="Search approved submissions"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-9 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="relative sm:w-64">
          <Filter className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <select
            value={selectedCategoryId}
            onChange={(e) => setSelectedCategoryId(e.target.value)}
            aria-label="Filter by category"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
          >
            <option value="all">All Categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategoryId("all");
            }}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            Reset
          </button>
        )}
      </div>

      {/* Grouped Gallery */}
      {submissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FolderOpen className="mx-auto h-10 w-10 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No approved submissions yet
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
            Be the first to share a Computer Science KPI milestone or best
            practice with the department.
          </p>
          <Link
            href="/submit"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            <Upload className="h-4 w-4" />
            Submit Evidence
          </Link>
        </div>
      ) : groupedSubmissions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <Search className="mx-auto h-9 w-9 text-slate-400" />
          <h3 className="mt-3 text-base font-semibold text-slate-900">
            No matching submissions
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search query or selecting a different category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setSelectedCategoryId("all");
            }}
            className="mt-4 inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {groupedSubmissions.map((group) => (
            <section key={group.id} className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-lg font-bold tracking-tight text-slate-900">
                    {group.name}
                  </h2>
                  <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
                    {group.items.length}{" "}
                    {group.items.length === 1 ? "entry" : "entries"}
                  </span>
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {group.items.map((submission) => (
                  <article
                    key={submission.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-200 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-semibold leading-snug text-slate-900">
                          {submission.title}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-inset ring-emerald-200">
                          <CheckCircle2 className="h-3 w-3" />
                          Approved
                        </span>
                      </div>

                      <p className="mt-2.5 line-clamp-4 text-sm leading-relaxed text-slate-600">
                        {submission.description}
                      </p>
                    </div>

                    <div className="mt-5 space-y-4">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-slate-400" />
                          {submission.student_name}
                        </span>
                        {submission.created_at && (
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {formatDate(submission.created_at)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                        {submission.evidence_url ? (
                          <a
                            href={submission.evidence_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            View Evidence
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                            <FileText className="h-3.5 w-3.5" />
                            No attachment
                          </span>
                        )}

                        <Link
                          href={`/edit/${submission.id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
