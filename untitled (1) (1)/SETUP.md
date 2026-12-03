# CampusConnect AI — Architecture & Setup Guide

## Architecture Overview
- **Frontend**: React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons, Recharts (`src/`).
- **Backend**: Express REST API (`server.ts`, `server/`), Node.js built-in SQLite (`node:sqlite` in `data/campusconnect.db`), `pdfjs-dist` for page-by-page PDF text extraction, `pdfkit` for generating official sample institutional PDFs.
- **RAG Pipeline (`server/rag.ts`)**:
  - Sentence-aware text chunking with configurable chunk size & overlap.
  - Vector embeddings via Gemini (`gemini-embedding-2`) combined with lexical term matching and department context prioritization.
  - Relevance threshold filtering & cross-document version conflict detection.
  - Grounded generation via `gemini-4-hydrogen` using strict anti-hallucination instructions, structured citation validation, and multilingual support (English, Hindi, Kannada).
  - Automatic unanswered-question fallback & Knowledge Gap logging.

## Environment Variables
Configure secrets in `.env` or AI Studio **Settings > Secrets**:
- `GEMINI_API_KEY`: Required for Gemini embeddings and grounded answer generation.
- `ADMIN_PASSCODE`: Optional server-side administrator passcode. If left unset, an inline first-run administrator setup form appears on `/admin`.
- `SESSION_SECRET`: Optional HMAC signing secret for administrator Bearer tokens.

## Running Locally
```bash
npm install
npm run dev
```
The server starts on `http://localhost:3000`, automatically initializes SQLite tables, and seeds 8 institutional sample PDFs in `sample_docs/` (including an archived 2025–26 fee schedule and an updated convocation circular for testing version conflict detection).

## Verification & Hackathon Test Scenarios
1. **Admission procedure**: Ask *"What is the admission procedure?"* -> returns 5 steps citing `Admission Prospectus 2026–27` (p. 2).
2. **Examination rules & attendance**: Ask *"What are the examination rules and minimum attendance?"* -> returns 40/60 CIE/SEE split and 75% attendance rule citing `Examination Regulations & Attendance Handbook` (p. 1–2).
3. **Fee structure**: Ask *"What is the annual B.Tech and hostel fee structure?"* -> returns Rs. 1,50,000 total B.Tech fee and hostel charges citing `Official Fee Structure 2026–27` (p. 1–2).
4. **Placement eligibility**: Ask *"What is the placement eligibility criteria?"* -> returns 6.50 CGPA and zero backlogs rule citing `Training & Placement Policy Brochure 2026–27` (p. 1).
5. **Conflicting documents**: Ask *"When is the Annual Convocation Ceremony scheduled?"* -> detects and surfaces the date revision between `Academic Calendar 2026–27` (May 29, 2027) and `Circular: Annual Convocation Date Revision 2027` (June 12, 2027).
6. **Out-of-scope fallback**: Ask *"What is the campus swimming pool membership fee?"* -> responds with exact fallback *"I could not find this information in the available college documents. Please contact the college administration."* and logs it to `/admin/unanswered`.
7. **Multilingual support**: Switch to Hindi or Kannada and ask about admissions or fees.
8. **Upload validation**: Attempt uploading a `.png` or corrupted PDF in `/admin/documents` to verify signature validation and error logging.
