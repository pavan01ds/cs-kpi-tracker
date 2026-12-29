import { describe, expect, it } from "vitest";
import {
  MAX_EVIDENCE_FILE_SIZE,
  slugifyCategory,
  submissionSchema,
  validateEvidenceFile,
} from "@/lib/validation";

function createMockFile(name: string, type: string, sizeInBytes: number): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", {
    value: sizeInBytes,
    configurable: true,
  });
  return file;
}

describe("submissionSchema", () => {
  it("accepts valid inputs with an existing category_id", () => {
    const result = submissionSchema.safeParse({
      title: "Automated CI/CD Lab Grading Workflow",
      student_name: "Aarav Mehta",
      description:
        "Built a reusable GitHub Actions grading pipeline that reduced TA grading time by 45%.",
      category_id: "cat-123",
      new_category: "",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Automated CI/CD Lab Grading Workflow");
      expect(result.data.category_id).toBe("cat-123");
    }
  });

  it("accepts valid inputs with a new_category instead of category_id", () => {
    const result = submissionSchema.safeParse({
      title: "  Open Source Capstone Toolkit  ",
      student_name: "  Sneha Rao ",
      description:
        "  Published a department starter template with documentation and automated tests.  ",
      category_id: "",
      new_category: "Open Source & Tooling",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.title).toBe("Open Source Capstone Toolkit");
      expect(result.data.student_name).toBe("Sneha Rao");
      expect(result.data.new_category).toBe("Open Source & Tooling");
    }
  });

  it("rejects completely empty inputs", () => {
    const result = submissionSchema.safeParse({
      title: "",
      student_name: "",
      description: "",
      category_id: "",
      new_category: "",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("title");
      expect(paths).toContain("student_name");
      expect(paths).toContain("description");
      expect(paths).toContain("category_id");
    }
  });

  it("rejects missing category when both category_id and new_category are empty", () => {
    const result = submissionSchema.safeParse({
      title: "ACM ICPC Regional Qualification",
      student_name: "Rohan Verma",
      description:
        "Qualified for regional finals and documented team preparation drills for juniors.",
      category_id: "   ",
      new_category: "   ",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const categoryIssue = result.error.issues.find(
        (issue) => issue.path[0] === "category_id"
      );
      expect(categoryIssue?.message).toMatch(/category/i);
    }
  });

  it("rejects short title, student_name, description, and new_category fields", () => {
    const result = submissionSchema.safeParse({
      title: "Hi",
      student_name: "A",
      description: "Too short",
      category_id: "",
      new_category: "X",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path[0]);
      expect(paths).toContain("title");
      expect(paths).toContain("student_name");
      expect(paths).toContain("description");
      expect(paths).toContain("new_category");
    }
  });

  it("rejects new_category containing only special symbols", () => {
    const result = submissionSchema.safeParse({
      title: "Valid Submission Title",
      student_name: "Maya Nair",
      description: "Detailed description of the CS department KPI achievement.",
      category_id: "",
      new_category: "!!!---",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find(
        (i) => i.path[0] === "new_category"
      );
      expect(issue).toBeDefined();
    }
  });
});

describe("slugifyCategory", () => {
  it("converts category names into clean URL-safe slugs", () => {
    expect(slugifyCategory("Research & Publications")).toBe(
      "research-publications"
    );
    expect(slugifyCategory("  AI / ML   Projects! ")).toBe("ai-ml-projects");
    expect(slugifyCategory("Hackathon Wins (2026)")).toBe(
      "hackathon-wins-2026"
    );
    expect(slugifyCategory("Café & Systems")).toBe("cafe-systems");
  });

  it("returns an empty string when no alphanumeric characters exist", () => {
    expect(slugifyCategory("   ---!!!   ")).toBe("");
  });
});

describe("validateEvidenceFile", () => {
  it("accepts JPG, JPEG, PNG, WebP, PDF, PPT, and PPTX files within 10 MB", () => {
    const validFiles = [
      createMockFile("certificate.jpg", "image/jpeg", 512 * 1024),
      createMockFile("award.jpeg", "image/jpeg", 1024 * 1024),
      createMockFile("screenshot.png", "image/png", 2 * 1024 * 1024),
      createMockFile("poster.webp", "image/webp", 3 * 1024 * 1024),
      createMockFile("paper.pdf", "application/pdf", 5 * 1024 * 1024),
      createMockFile(
        "slides.ppt",
        "application/vnd.ms-powerpoint",
        4 * 1024 * 1024
      ),
      createMockFile(
        "deck.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        MAX_EVIDENCE_FILE_SIZE
      ),
    ];

    for (const file of validFiles) {
      expect(validateEvidenceFile(file)).toEqual({ valid: true });
    }
  });

  it("accepts allowed extension when browser provides an empty MIME type", () => {
    const pptxWithoutMime = createMockFile("presentation.pptx", "", 1024 * 500);
    expect(validateEvidenceFile(pptxWithoutMime)).toEqual({ valid: true });
  });

  it("rejects disallowed file types and mismatched extensions", () => {
    const invalidFiles = [
      createMockFile("script.exe", "application/x-msdownload", 1024),
      createMockFile("notes.txt", "text/plain", 1024),
      createMockFile("archive.zip", "application/zip", 1024),
      createMockFile(
        "report.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        1024
      ),
      createMockFile("spoofed.exe", "application/pdf", 1024),
    ];

    for (const file of invalidFiles) {
      const result = validateEvidenceFile(file);
      expect(result.valid).toBe(false);
      expect(result.error).toMatch(/unsupported file format/i);
    }
  });

  it("rejects files larger than 10 MB", () => {
    const oversizedPdf = createMockFile(
      "huge-thesis.pdf",
      "application/pdf",
      MAX_EVIDENCE_FILE_SIZE + 1
    );

    const result = validateEvidenceFile(oversizedPdf);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/10 mb/i);
  });

  it("rejects null, undefined, or empty 0-byte files", () => {
    expect(validateEvidenceFile(null).valid).toBe(false);
    expect(validateEvidenceFile(undefined).valid).toBe(false);

    const emptyFile = createMockFile("empty.pdf", "application/pdf", 0);
    const result = validateEvidenceFile(emptyFile);
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/empty/i);
  });
});
