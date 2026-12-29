export type SubmissionStatus = "pending" | "approved" | "rejected";

export interface Category {
  id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Submission {
  id: string;
  title: string;
  description: string;
  student_name: string;
  category_id: string;
  evidence_url: string | null;
  status: SubmissionStatus;
  reviewer_notes?: string | null;
  created_at: string;
  updated_at?: string | null;
  category?: Category | null;
}
