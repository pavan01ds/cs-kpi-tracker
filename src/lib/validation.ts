import { z } from "zod";

export const MAX_EVIDENCE_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_EVIDENCE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export const ALLOWED_EVIDENCE_EXTENSIONS = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ".ppt",
  ".pptx",
] as const;

export const EVIDENCE_ACCEPT_ATTR = [
  ...ALLOWED_EVIDENCE_EXTENSIONS,
  ...ALLOWED_EVIDENCE_MIME_TYPES,
].join(",");

export function slugifyCategory(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const submissionSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Title must be at least 3 characters.")
      .max(150, "Title must be at most 150 characters."),
    student_name: z
      .string()
      .trim()
      .min(2, "Student name must be at least 2 characters.")
      .max(100, "Student name must be at most 100 characters."),
    description: z
      .string()
      .trim()
      .min(10, "Description must be at least 10 characters.")
      .max(2000, "Description must be at most 2000 characters."),
    category_id: z.string().trim().optional().default(""),
    new_category: z.string().trim().optional().default(""),
    evidence_url: z.string().trim().optional().default(""),
  })
  .superRefine((data, ctx) => {
    const hasExistingCategory = data.category_id.length > 0;
    const hasNewCategory = data.new_category.length > 0;

    if (!hasExistingCategory && !hasNewCategory) {
      ctx.addIssue({
        code: "custom",
        path: ["category_id"],
        message: "Please select an existing category or create a new one.",
      });
      return;
    }

    if (!hasExistingCategory && hasNewCategory) {
      if (data.new_category.length < 2) {
        ctx.addIssue({
          code: "custom",
          path: ["new_category"],
          message: "New category name must be at least 2 characters.",
        });
      } else if (data.new_category.length > 80) {
        ctx.addIssue({
          code: "custom",
          path: ["new_category"],
          message: "New category name must be at most 80 characters.",
        });
      } else if (slugifyCategory(data.new_category).length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["new_category"],
          message: "Category name must include letters or numbers.",
        });
      }
    }
  });

export type SubmissionFormValues = z.input<typeof submissionSchema>;
export type ParsedSubmissionValues = z.output<typeof submissionSchema>;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

function getFileExtension(filename: string): string {
  const lastDot = filename.lastIndexOf(".");
  if (lastDot === -1) return "";
  return filename.slice(lastDot).toLowerCase();
}

export function validateEvidenceFile(
  file: File | null | undefined
): FileValidationResult {
  if (!file) {
    return {
      valid: false,
      error: "Please upload an evidence file.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected file is empty.",
    };
  }

  if (file.size > MAX_EVIDENCE_FILE_SIZE) {
    return {
      valid: false,
      error: "File size must not exceed 10 MB.",
    };
  }

  const ext = getFileExtension(file.name);
  const hasAllowedExtension = (
    ALLOWED_EVIDENCE_EXTENSIONS as readonly string[]
  ).includes(ext);

  const mimeType = file.type.toLowerCase();
  const hasAllowedMime = (
    ALLOWED_EVIDENCE_MIME_TYPES as readonly string[]
  ).includes(mimeType);

  if (mimeType) {
    if (!hasAllowedMime || !hasAllowedExtension) {
      return {
        valid: false,
        error:
          "Unsupported file format. Allowed types: JPG, PNG, WebP, PDF, PPT, PPTX.",
      };
    }
  } else if (!hasAllowedExtension) {
    return {
      valid: false,
      error:
        "Unsupported file format. Allowed types: JPG, PNG, WebP, PDF, PPT, PPTX.",
    };
  }

  return { valid: true };
}
