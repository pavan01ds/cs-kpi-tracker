"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  FolderPlus,
  Info,
  Loader2,
  Tag,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { Category, Submission } from "@/lib/types";
import {
  EVIDENCE_ACCEPT_ATTR,
  slugifyCategory,
  submissionSchema,
  validateEvidenceFile,
} from "@/lib/validation";

interface SubmissionFormProps {
  categories: Category[];
  initialSubmission?: Submission | null;
  mode: "create" | "edit";
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function SubmissionForm({
  categories,
  initialSubmission = null,
  mode,
}: SubmissionFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initialSubmission?.title ?? "");
  const [studentName, setStudentName] = useState(
    initialSubmission?.student_name ?? ""
  );
  const [description, setDescription] = useState(
    initialSubmission?.description ?? ""
  );
  const [categoryMode, setCategoryMode] = useState<"existing" | "new">(
    categories.length > 0 ? "existing" : "new"
  );
  const [categoryId, setCategoryId] = useState(
    initialSubmission?.category_id ?? ""
  );
  const [newCategory, setNewCategory] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [fileError, setFileError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const existingEvidenceUrl = initialSubmission?.evidence_url ?? "";
  const categorySlugPreview = slugifyCategory(newCategory);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setSubmitError(null);

    if (!selected) {
      setFileError(null);
      return;
    }

    const validation = validateEvidenceFile(selected);
    if (!validation.valid) {
      setFileError(validation.error ?? "Invalid file.");
    } else {
      setFileError(null);
    }
  }

  async function resolveCategoryId(
    parsedCategoryId: string,
    parsedNewCategory: string
  ): Promise<string> {
    if (categoryMode === "existing" && parsedCategoryId) {
      return parsedCategoryId;
    }

    const slug = slugifyCategory(parsedNewCategory);
    const { data: existingCategory, error: lookupError } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();

    if (lookupError) {
      throw new Error(`Failed to verify category: ${lookupError.message}`);
    }

    if (existingCategory?.id) {
      return existingCategory.id;
    }

    const { data: createdCategory, error: createError } = await supabase
      .from("categories")
      .insert({
        name: parsedNewCategory.trim(),
        slug,
      })
      .select("id")
      .single();

    if (createError || !createdCategory) {
      throw new Error(
        `Failed to create category: ${createError?.message ?? "Unknown error"}`
      );
    }

    return createdCategory.id;
  }

  async function uploadEvidence(selectedFile: File): Promise<string> {
    const sanitizedName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const uniquePrefix = `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const storagePath = `${uniquePrefix}-${sanitizedName}`;

    const { error: uploadError } = await supabase.storage
      .from("evidence")
      .upload(storagePath, selectedFile, {
        upsert: false,
        contentType: selectedFile.type || undefined,
      });

    if (uploadError) {
      throw new Error(`Evidence upload failed: ${uploadError.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from("evidence")
      .getPublicUrl(storagePath);

    return publicUrlData.publicUrl;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFileError(null);
    setSubmitError(null);

    const parsed = submissionSchema.safeParse({
      title,
      student_name: studentName,
      description,
      category_id: categoryMode === "existing" ? categoryId : "",
      new_category: categoryMode === "new" ? newCategory : "",
      evidence_url: existingEvidenceUrl,
    });

    const nextFieldErrors: Record<string, string> = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextFieldErrors[key]) {
          nextFieldErrors[key] = issue.message;
        }
      }
    }

    let nextFileError: string | null = null;
    if (file) {
      const fileResult = validateEvidenceFile(file);
      if (!fileResult.valid) {
        nextFileError = fileResult.error ?? "Invalid file.";
      }
    } else if (mode === "create" || !existingEvidenceUrl) {
      nextFileError = "Please upload an evidence file.";
    }

    if (!parsed.success || nextFileError) {
      setFieldErrors(nextFieldErrors);
      setFileError(nextFileError);
      return;
    }

    setIsSubmitting(true);

    try {
      const resolvedCategoryId = await resolveCategoryId(
        parsed.data.category_id,
        parsed.data.new_category
      );

      let evidenceUrl = existingEvidenceUrl;
      if (file) {
        evidenceUrl = await uploadEvidence(file);
      }

      if (mode === "edit" && initialSubmission) {
        const { error: updateError } = await supabase
          .from("submissions")
          .update({
            title: parsed.data.title,
            student_name: parsed.data.student_name,
            description: parsed.data.description,
            category_id: resolvedCategoryId,
            evidence_url: evidenceUrl,
            status: "pending",
          })
          .eq("id", initialSubmission.id);

        if (updateError) {
          throw new Error(`Failed to update submission: ${updateError.message}`);
        }
      } else {
        const { error: insertError } = await supabase
          .from("submissions")
          .insert({
            title: parsed.data.title,
            student_name: parsed.data.student_name,
            description: parsed.data.description,
            category_id: resolvedCategoryId,
            evidence_url: evidenceUrl,
            status: "pending",
          });

        if (insertError) {
          throw new Error(`Failed to save submission: ${insertError.message}`);
        }
      }

      setIsSubmitted(true);
      router.refresh();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetFormForAnother() {
    setTitle("");
    setStudentName("");
    setDescription("");
    setCategoryId("");
    setNewCategory("");
    setFile(null);
    setFieldErrors({});
    setFileError(null);
    setSubmitError(null);
    setIsSubmitted(false);
  }

  if (isSubmitted) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">
          {mode === "edit"
            ? "Submission Updated & Queued for Review"
            : "Evidence Submitted Successfully"}
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Your entry has been saved with status{" "}
          <span className="font-semibold text-amber-700">Pending</span>. Once
          reviewed and approved by faculty, it will appear in the public
          repository.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700"
          >
            Back to Repository
          </Link>
          {mode === "create" && (
            <button
              type="button"
              onClick={resetFormForAnother}
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Submit Another Entry
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <p>
          {mode === "edit"
            ? "Editing a submission automatically resets its status to Pending so faculty can re-verify the updated evidence before it returns to the public gallery."
            : "All new submissions start in Pending status and will appear in the public repository after faculty approval."}
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <p>{submitError}</p>
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label
            htmlFor="title"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Submission Title <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            name="title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Automated Lab Grading Pipeline with GitHub Actions"
            className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-2 ${
              fieldErrors.title
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
            }`}
          />
          {fieldErrors.title && (
            <p className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.title}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="student_name"
            className="mb-1.5 block text-sm font-medium text-slate-800"
          >
            Student / Contributor Name <span className="text-red-500">*</span>
          </label>
          <input
            id="student_name"
            name="student_name"
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            placeholder="e.g., Priya Sharma"
            className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-2 ${
              fieldErrors.student_name
                ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
            }`}
          />
          {fieldErrors.student_name && (
            <p className="mt-1.5 text-xs font-medium text-red-600">
              {fieldErrors.student_name}
            </p>
          )}
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-800">
            KPI Category <span className="text-red-500">*</span>
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => {
                setCategoryMode("existing");
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  delete next.category_id;
                  delete next.new_category;
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                categoryMode === "existing"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              Select Existing
            </button>
            <button
              type="button"
              onClick={() => {
                setCategoryMode("new");
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  delete next.category_id;
                  delete next.new_category;
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition-colors ${
                categoryMode === "new"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              Create New
            </button>
          </div>
        </div>

        {categoryMode === "existing" ? (
          <div>
            <label htmlFor="category_id" className="sr-only">
              Select Category
            </label>
            <select
              id="category_id"
              name="category_id"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-2 ${
                fieldErrors.category_id
                  ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                  : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
              }`}
            >
              <option value="">-- Choose a category --</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {categories.length === 0 && (
              <p className="mt-1.5 text-xs text-slate-500">
                No categories exist yet. Switch to &ldquo;Create New&rdquo; to
                add the first category.
              </p>
            )}
            {fieldErrors.category_id && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.category_id}
              </p>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="new_category" className="sr-only">
              New Category Name
            </label>
            <input
              id="new_category"
              name="new_category"
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="e.g., Hackathon & Competition Wins"
              className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-2 ${
                fieldErrors.new_category || fieldErrors.category_id
                  ? "border-red-400 focus:border-red-500 focus:ring-red-200"
                  : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
              }`}
            />
            {newCategory.trim().length > 0 && (
              <p className="mt-1.5 text-xs text-slate-500">
                Category slug:{" "}
                <code className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-slate-700">
                  {categorySlugPreview || "(invalid)"}
                </code>
              </p>
            )}
            {(fieldErrors.new_category || fieldErrors.category_id) && (
              <p className="mt-1.5 text-xs font-medium text-red-600">
                {fieldErrors.new_category || fieldErrors.category_id}
              </p>
            )}
          </div>
        )}
      </div>

      <div>
        <label
          htmlFor="description"
          className="mb-1.5 block text-sm font-medium text-slate-800"
        >
          Description & Best Practice Outcomes{" "}
          <span className="text-red-500">*</span>
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe the KPI milestone, methodology, measurable outcomes, and reusable best practices for the department..."
          className={`w-full rounded-lg border px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:ring-2 ${
            fieldErrors.description
              ? "border-red-400 focus:border-red-500 focus:ring-red-200"
              : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-200"
          }`}
        />
        {fieldErrors.description && (
          <p className="mt-1.5 text-xs font-medium text-red-600">
            {fieldErrors.description}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="evidence_file"
          className="mb-1.5 block text-sm font-medium text-slate-800"
        >
          Supporting Evidence{" "}
          {mode === "create" && <span className="text-red-500">*</span>}
        </label>

        {mode === "edit" && existingEvidenceUrl && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            <span>
              Current evidence file is attached. Upload a new file below only if
              you want to replace it.
            </span>
            <a
              href={existingEvidenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700"
            >
              View Current File
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        <label
          htmlFor="evidence_file"
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-6 text-center transition-colors ${
            fileError
              ? "border-red-300 bg-red-50/50 hover:bg-red-50"
              : "border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30"
          }`}
        >
          <FileUp className="mb-2 h-7 w-7 text-indigo-600" />
          <span className="text-sm font-medium text-slate-800">
            {file
              ? file.name
              : mode === "edit"
              ? "Click to upload replacement evidence"
              : "Click to select an evidence file"}
          </span>
          <span className="mt-1 text-xs text-slate-500">
            {file
              ? `${formatFileSize(file.size)} — click to change`
              : "Allowed: JPG, PNG, WebP, PDF, PPT, PPTX (max 10 MB)"}
          </span>
          <input
            id="evidence_file"
            name="evidence_file"
            type="file"
            accept={EVIDENCE_ACCEPT_ATTR}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>

        {fileError && (
          <p className="mt-1.5 text-xs font-medium text-red-600">{fileError}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-5">
        <Link
          href="/"
          className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting
            ? mode === "edit"
              ? "Updating..."
              : "Submitting..."
            : mode === "edit"
            ? "Save Changes (Set Pending)"
            : "Submit Evidence"}
        </button>
      </div>
    </form>
  );
}
