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

export type UnansweredQuestion = {
  id: string;
  question: string;
  normalized_question: string;
  occurrence_count: number;
  status: "open" | "resolved";
  first_asked_at: string;
  last_asked_at: string;
};

