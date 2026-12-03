import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const SAMPLE_DOCS_DIR = path.resolve(process.cwd(), 'sample_docs');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
if (!fs.existsSync(SAMPLE_DOCS_DIR)) fs.mkdirSync(SAMPLE_DOCS_DIR, { recursive: true });

export const DB_PATH = path.join(DATA_DIR, 'campusconnect.db');
export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS departments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    head_name TEXT NOT NULL,
    building TEXT NOT NULL,
    contact_email TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    filename TEXT NOT NULL,
    stored_path TEXT NOT NULL,
    file_hash TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
    version TEXT NOT NULL DEFAULT '1.0',
    effective_date TEXT,
    is_active_policy INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'indexed',
    error_message TEXT,
    page_count INTEGER NOT NULL DEFAULT 0,
    chunk_count INTEGER NOT NULL DEFAULT 0,
    file_size INTEGER NOT NULL DEFAULT 0,
    uploaded_by TEXT NOT NULL DEFAULT 'Registrar Office',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS document_versions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    replaced_document_id INTEGER REFERENCES documents(id) ON DELETE SET NULL,
    version_label TEXT NOT NULL,
    effective_date TEXT,
    change_summary TEXT NOT NULL,
    conflict_detected INTEGER NOT NULL DEFAULT 0,
    conflict_details TEXT,
    confirmed_valid INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS document_pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL,
    text_content TEXT NOT NULL,
    UNIQUE(document_id, page_number)
  );

  CREATE TABLE IF NOT EXISTS document_chunks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    page_number INTEGER NOT NULL,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding_json TEXT,
    token_estimate INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS student_queries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'en',
    department_filter TEXT,
    semester_filter TEXT,
    academic_year TEXT,
    answer TEXT NOT NULL,
    answered INTEGER NOT NULL DEFAULT 1,
    confidence_score REAL NOT NULL DEFAULT 0,
    citations_json TEXT NOT NULL DEFAULT '[]',
    conflict_detected INTEGER NOT NULL DEFAULT 0,
    conflict_summary TEXT,
    response_time_ms INTEGER NOT NULL DEFAULT 0,
    category TEXT NOT NULL DEFAULT 'General',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS unanswered_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_id INTEGER REFERENCES student_queries(id) ON DELETE SET NULL,
    question TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    language TEXT NOT NULL DEFAULT 'en',
    occurrence_count INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'open',
    resolution_note TEXT,
    resolved_by TEXT,
    resolved_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    query_id INTEGER NOT NULL REFERENCES student_queries(id) ON DELETE CASCADE,
    rating TEXT NOT NULL CHECK(rating IN ('up', 'down')),
    comment TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    department_id INTEGER REFERENCES departments(id) ON DELETE SET NULL,
    published_by TEXT NOT NULL DEFAULT 'Office of Academic Affairs',
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK(type IN ('upload_error', 'unanswered_spike', 'version_conflict', 'review_required')),
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    related_id INTEGER,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS rag_settings (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    chunk_size INTEGER NOT NULL DEFAULT 750,
    chunk_overlap INTEGER NOT NULL DEFAULT 150,
    top_k INTEGER NOT NULL DEFAULT 6,
    relevance_threshold REAL NOT NULL DEFAULT 0.24,
    conflict_detection_enabled INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export function getRagSettings() {
  const existing = db.prepare('SELECT * FROM rag_settings WHERE id = 1').get() as
    | {
        id: number;
        chunk_size: number;
        chunk_overlap: number;
        top_k: number;
        relevance_threshold: number;
        conflict_detection_enabled: number;
        updated_at: string;
      }
    | undefined;
  if (!existing) {
    db.prepare(
      'INSERT INTO rag_settings (id, chunk_size, chunk_overlap, top_k, relevance_threshold, conflict_detection_enabled) VALUES (1, 750, 150, 6, 0.24, 1)'
    ).run();
    return db.prepare('SELECT * FROM rag_settings WHERE id = 1').get() as {
      id: number;
      chunk_size: number;
      chunk_overlap: number;
      top_k: number;
      relevance_threshold: number;
      conflict_detection_enabled: number;
      updated_at: string;
    };
  }
  return existing;
}

export function seedInstitutionalMetadata() {
  getRagSettings();

  const deptCount = (db.prepare('SELECT COUNT(*) as c FROM departments').get() as { c: number }).c;
  if (deptCount === 0) {
    const insertDept = db.prepare(
      'INSERT INTO departments (code, name, head_name, building, contact_email, description) VALUES (?, ?, ?, ?, ?, ?)'
    );
    const seedDepts = [
      ['CSE', 'Computer Science & Engineering', 'Dr. Arvind Narayanan', 'Alan Turing Block, Floor 2', 'cse.office@campusconnect.edu', 'Undergraduate and postgraduate programs in computing, AI systems, and software engineering.'],
      ['ECE', 'Electronics & Communication', 'Dr. Meera Deshmukh', 'Faraday Engineering Wing, Floor 1', 'ece.office@campusconnect.edu', 'VLSI design, embedded systems, signal processing, and telecommunications.'],
      ['ME', 'Mechanical Engineering', 'Dr. Raghavendra Rao', 'Visvesvaraya Workshop Complex', 'mech.office@campusconnect.edu', 'Thermal sciences, robotics, manufacturing automation, and CAD/CAM laboratories.'],
      ['MBA', 'School of Management Studies', 'Prof. Kavita Menon', 'Centenary Management Tower', 'mba.office@campusconnect.edu', 'Postgraduate business administration, finance, analytics, and executive leadership.'],
      ['REG', 'Admissions & Registrar Office', 'Dr. Sunita Krishnan', 'Administrative Block, Ground Floor', 'registrar@campusconnect.edu', 'Central admissions, enrollment verification, fee schedules, and academic transcripts.'],
      ['EXAM', 'Controller of Examinations', 'Prof. Harish Kulkarni', 'Evaluation & Assessment Annex', 'coe@campusconnect.edu', 'Semester examinations, grading regulations, hall tickets, and revaluation workflows.'],
    ];
    for (const d of seedDepts) {
      insertDept.run(...d);
    }
  }

  const annCount = (db.prepare('SELECT COUNT(*) as c FROM announcements').get() as { c: number }).c;
  if (annCount === 0) {
    const insertAnn = db.prepare(
      'INSERT INTO announcements (title, body, category, published_by, pinned) VALUES (?, ?, ?, ?, ?)'
    );
    insertAnn.run(
      '2026–27 Academic Prospectus & Fee Schedule Indexed',
      'Official admission guidelines, fee installment dates, and examination handbooks for 2026–27 are active in the CampusConnect AI knowledge base.',
      'Admissions',
      'Office of the Registrar',
      1
    );
    insertAnn.run(
      '75% Minimum Attendance Requirement Reminder',
      'Students are reminded that 75% course-wise attendance is mandatory to appear for End-Semester Examinations as per Section 3 of the Examination Regulations Handbook.',
      'Examination Rules',
      'Controller of Examinations',
      1
    );
    insertAnn.run(
      'Campus Placement Registration Open for Final-Year Cohorts',
      'Eligible students meeting the 6.50 CGPA threshold with zero active backlogs may complete placement portal registration before August 25, 2026.',
      'Placements',
      'Training & Placement Cell',
      0
    );
  }
}

export function createNotification(
  type: 'upload_error' | 'unanswered_spike' | 'version_conflict' | 'review_required',
  title: string,
  message: string,
  relatedId?: number
) {
  db.prepare(
    'INSERT INTO notifications (type, title, message, related_id) VALUES (?, ?, ?, ?)'
  ).run(type, title, message, relatedId ?? null);
}

export { DATA_DIR, UPLOADS_DIR, SAMPLE_DOCS_DIR };
