export interface PublicSummary {
  activeDocuments: number;
  indexedPages: number;
  departmentsCount: number;
  totalQueries: number;
  answeredQueries: number;
  supportedLanguages: string[];
}

export interface Department {
  id: number;
  code: string;
  name: string;
  head_name: string;
  building: string;
  contact_email: string;
  description: string;
  created_at: string;
}

export interface Announcement {
  id: number;
  title: string;
  body: string;
  category: string;
  department_id: number | null;
  department_name?: string | null;
  department_code?: string | null;
  published_by: string;
  pinned: number;
  created_at: string;
}

export interface Citation {
  documentId: number;
  documentName: string;
  pageNumber: number;
  supportingPassage: string;
  category: string;
  effectiveDate: string | null;
  version: string;
  relevanceScore: number;
}

export interface ChatResponse {
  queryId: number;
  answer: string;
  supported: boolean;
  language: 'en' | 'hi' | 'kn';
  category: string;
  confidenceScore: number;
  citations: Citation[];
  conflictDetected: boolean;
  conflictSummary: string | null;
  responseTimeMs: number;
}

export interface DocumentRecord {
  id: number;
  title: string;
  filename: string;
  category: string;
  department_id: number | null;
  department_name?: string | null;
  department_code?: string | null;
  version: string;
  effective_date: string | null;
  is_active_policy: number;
  status: 'processing' | 'indexed' | 'failed';
  error_message: string | null;
  page_count: number;
  chunk_count: number;
  file_size: number;
  uploaded_by: string;
  has_conflict?: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentPage {
  page_number: number;
  text_content: string;
}

export interface DocumentVersion {
  id: number;
  document_id: number;
  replaced_document_id: number | null;
  version_label: string;
  effective_date: string | null;
  change_summary: string;
  conflict_detected: number;
  conflict_details: string | null;
  confirmed_valid: number;
  created_at: string;
}

export interface AdminNotification {
  id: number;
  type: 'upload_error' | 'unanswered_spike' | 'version_conflict' | 'review_required';
  title: string;
  message: string;
  related_id: number | null;
  is_read: number;
  created_at: string;
}

export interface UnansweredQuestion {
  id: number;
  query_id: number | null;
  question: string;
  category: string;
  language: string;
  occurrence_count: number;
  status: 'open' | 'resolved';
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  department_filter?: string | null;
  semester_filter?: string | null;
  academic_year?: string | null;
  created_at: string;
}

export interface StudentQueryLog {
  id: number;
  question: string;
  language: string;
  department_filter: string | null;
  semester_filter: string | null;
  academic_year: string | null;
  answer: string;
  answered: number;
  confidence_score: number;
  citations_json: string;
  conflict_detected: number;
  conflict_summary: string | null;
  response_time_ms: number;
  category: string;
  feedback_rating?: 'up' | 'down' | null;
  created_at: string;
}

export interface RagSettings {
  id: number;
  chunk_size: number;
  chunk_overlap: number;
  top_k: number;
  relevance_threshold: number;
  conflict_detection_enabled: number;
  updated_at: string;
}
