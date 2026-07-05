export type QAStatus = "draft" | "approved" | "archived";

export type QAEntry = {
  id: string;
  question: string;
  answer: string;
  keywords: string[];
  status: QAStatus;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
};

