import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import { createNotification, db, SAMPLE_DOCS_DIR } from './db.ts';
import { computeSha256, extractPagesFromBuffer } from './pdf.ts';
import { detectDocumentConflictsOnIngest, indexDocumentPages } from './rag.ts';

interface SampleDocSpec {
  filename: string;
  title: string;
  category: string;
  departmentCode: string;
  version: string;
  effectiveDate: string;
  isActivePolicy: boolean;
  pages: Array<{ heading: string; body: string }>;
}

const SAMPLE_DOCS: SampleDocSpec[] = [
  {
    filename: 'Admission_Prospectus_2026_27.pdf',
    title: 'Admission Prospectus 2026–27',
    category: 'Admission Prospectus',
    departmentCode: 'REG',
    version: '2026.1',
    effectiveDate: '2026-04-01',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Section 1: Eligibility Criteria & Entrance Pathways',
        body: `CampusConnect Institute of Technology & Management invites applications for Undergraduate (B.Tech, B.Sc Honors) and Postgraduate (M.Tech, MBA) programs for the 2026–27 academic session.

B.Tech Eligibility: Candidates must have passed 10+2 (or equivalent) with Physics and Mathematics as compulsory subjects alongside Chemistry, Biotechnology, or Computer Science, securing a minimum aggregate of 60% marks (55% for SC/ST/OBC-NCL candidates). Admission is granted through CET/JEE Main rank merit followed by centralized counseling.

MBA Eligibility: Candidates must hold a recognized three-year Bachelor's degree in any discipline with at least 55% aggregate marks and a valid CAT, MAT, CMAT, or PGCET score. Shortlisted candidates must attend a Personal Interview and Group Discussion round.`,
      },
      {
        heading: 'Section 2: Step-by-Step Admission Procedure',
        body: `The official admission procedure consists of five mandatory stages:
1. Online Registration: Applicants submit the centralized application form at admissions.campusconnect.edu with a non-refundable processing fee of Rs. 1,200.
2. Merit List & Rank Allotment: Provisional seat allotment lists are published in three counseling rounds based on entrance scores and reservation categories.
3. Original Document Verification: Candidates must report in person to the Admissions & Registrar Office (Administrative Block, Ground Floor) within 5 working days of seat allotment.
4. Tuition Fee Remittance: Upon verification approval, the first-year tuition installment must be paid via NEFT, RTGS, or the institutional payment gateway within 72 hours.
5. Enrollment ID & Hostel Allocation: Confirmed students receive their permanent University Seat Number (USN) and smart ID credentials.`,
      },
      {
        heading: 'Section 3: Required Original Documents for Admission',
        body: `Candidates reporting for admission verification must bring original certificates plus two self-attested photocopies of each:
- Class 10 (SSLC / CBSE / ICSE) Marks Card and Date of Birth Certificate.
- Class 12 (PUC / HSC) Marks Card and Passing Certificate.
- Entrance Examination Rank Card and Hall Ticket (JEE Main / KCET / COMEDK / CAT / PGCET).
- Transfer Certificate (TC) from the last attended institution.
- Conduct & Character Certificate issued within the last 6 months.
- Migration Certificate (mandatory for non-state board or out-of-state university applicants).
- Caste & Income Certificate issued by a competent Tahsildar (if claiming reservation or fee concession).
- Four recent passport-size color photographs and Aadhaar Card copy.
- Anti-Ragging Affidavit signed by both student and parent/guardian.`,
      },
    ],
  },
  {
    filename: 'Examination_Regulations_Handbook.pdf',
    title: 'Examination Regulations & Attendance Handbook',
    category: 'Examination Rules',
    departmentCode: 'EXAM',
    version: '3.2',
    effectiveDate: '2026-06-01',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Section 1: Assessment Structure & Passing Standards',
        body: `All undergraduate and postgraduate courses follow a Credit-Based Continuous Evaluation System. Each theory course carries 100 marks, divided into 40% Continuous Internal Evaluation (CIE) and 60% Semester End Examination (SEE).

Continuous Internal Evaluation (40 Marks): Comprises two Mid-Term Tests (25 marks average/best two of three), laboratory/assignment submissions (10 marks), and seminar/quiz participation (5 marks). Students must score at least 40% (16/40) in CIE to be eligible to sit for the Semester End Examination.

Semester End Examination (60 Marks): A 3-hour written examination conducted by the Controller of Examinations. To pass a course, a student must secure a minimum of 35% in SEE (21/60) and a combined aggregate of 40% (40/100).`,
      },
      {
        heading: 'Section 2: Mandatory Attendance Rules & Condonation',
        body: `Every student is required to maintain a minimum of 75% attendance in each individual course (theory and laboratory separately) calculated from the commencement of the semester until the last working day.

Medical or Co-Curricular Condonation: The Principal/Dean of Academics may condone an attendance shortage between 65% and 74.9% strictly on documented medical hospitalization grounds or official university sports/NCC/hackathon representation, subject to submission of verified certificates before hall ticket generation and a condonation processing fee of Rs. 1,000 per course.

Detention Policy: Students with less than 65% attendance in any course are strictly barred from appearing in the Semester End Examination for that course and must re-register when the course is next offered.`,
      },
      {
        heading: 'Section 3: Examination Conduct, Malpractice & Revaluation',
        body: `Hall Ticket & Identity: Candidates must carry their printed Hall Ticket and valid University ID card to every examination session. Entry is prohibited 30 minutes after the exam begins. Electronic gadgets, smartwatches, and programmable calculators are strictly banned inside exam halls unless explicitly permitted.

Malpractice Penalties: Possession of unauthorized written material, mobile devices, or impersonation leads to immediate confiscation of the answer script and referral to the Examination Disciplinary Committee, carrying penalties up to cancellation of all semester papers and a one-year debarment.

Revaluation & Photocopy: Students dissatisfied with SEE marks may apply for answer script photocopy within 5 working days of result declaration (Rs. 400 per paper) and formal revaluation within 10 working days (Rs. 800 per paper).`,
      },
    ],
  },
  {
    filename: 'Fee_Structure_2026_27.pdf',
    title: 'Official Fee Structure 2026–27',
    category: 'Fee Structure',
    departmentCode: 'REG',
    version: '2026.1',
    effectiveDate: '2026-04-15',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Annual Tuition & Statutory Academic Fees (2026–27)',
        body: `Approved Institutional Fee Schedule for the Academic Year 2026–27 (all figures in INR):
- B.Tech (CSE, ECE, Mechanical Engineering): Annual Tuition Fee Rs. 1,25,000; Laboratory & Computing Fee Rs. 15,000; University Registration & Library Fee Rs. 10,000. Total Annual Academic Fee: Rs. 1,50,000.
- MBA (School of Management Studies): Annual Tuition Fee Rs. 1,40,000; Case Study & Placement Readiness Fee Rs. 12,000; Library & Exam Fee Rs. 8,000. Total Annual Academic Fee: Rs. 1,60,000.
- B.Sc (Honors) Data Science: Annual Tuition Fee Rs. 85,000; Laboratory Fee Rs. 10,000. Total Annual Academic Fee: Rs. 95,000.

One-Time Caution Deposit (Refundable upon graduation): Rs. 10,000 across all programs.
Semester Examination Fee: Rs. 2,200 per regular semester; Rs. 750 per supplementary/backlog paper.`,
      },
      {
        heading: 'Hostel Fees, Installments & Refund Rules',
        body: `Hostel & Mess Charges (Optional Residential Facility):
- Twin-Sharing Non-AC Room + Vegetarian Mess: Rs. 82,000 per academic year.
- Single-Occupancy AC Room + Mess: Rs. 1,18,000 per academic year.
- Hostel Caution Deposit (Refundable): Rs. 10,000.

Payment Deadlines & Late Fine: Odd Semester fees are due by August 10, 2026; Even Semester fees are due by January 15, 2027. A late payment fine of Rs. 200 per day applies for up to 15 days after the deadline.

UGC-Compliant Fee Refund Policy: Full refund (minus Rs. 1,000 processing charge) if admission is withdrawn 15 days or more before the formally notified last date of admission; 80% refund if withdrawn within 15 days after commencement; no tuition refund after 30 days of classes.`,
      },
    ],
  },
  {
    filename: 'Placement_Cell_Policy_Brochure.pdf',
    title: 'Training & Placement Policy Brochure 2026–27',
    category: 'Placement Brochure',
    departmentCode: 'CSE',
    version: '4.0',
    effectiveDate: '2026-07-01',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Placement Eligibility Criteria & Registration Rules',
        body: `The Training & Placement Cell coordinates campus recruitment drives for final-year undergraduate and postgraduate students.

Eligibility Criteria:
1. Minimum Cumulative Grade Point Average (CGPA) of 6.50 out of 10.00 up to the 6th semester (for B.Tech) or 2nd semester (for MBA).
2. Zero active/pending backlogs at the time of company registration.
3. Minimum 80% attendance in mandatory pre-placement soft skills, aptitude, and coding bootcamps.
4. Valid University Registration and completed verified resume on the Campus Placement Portal.

Note: Individual recruiting organizations may stipulate higher CGPA thresholds (e.g., 7.50 or 8.00 CGPA for core R&D roles).`,
      },
      {
        heading: 'One-Student-One-Offer & Dream Upgrade Policy',
        body: `Core Offer Policy: Once a student receives and accepts a full-time job offer in Tier-2 (package between Rs. 4.5 LPA and Rs. 7.99 LPA), they are marked as placed to ensure equitable opportunity across the graduating cohort.

Dream Company Upgrade: Placed students holding a Tier-2 offer are permitted ONE opportunity to sit for a Dream Tier-1 company offering a CTC of at least Rs. 10.0 LPA or 1.75x their existing offer, whichever is higher.

Internship-to-PPO Conversion: Students securing a Pre-Placement Offer (PPO) through a summer internship are bound by the same tier rules. Backing out after signing an offer letter incurs disqualification from subsequent placement drives.`,
      },
    ],
  },
  {
    filename: 'Academic_Calendar_2026_27.pdf',
    title: 'Academic Calendar 2026–27',
    category: 'Academic Calendar',
    departmentCode: 'REG',
    version: '2026.1',
    effectiveDate: '2026-05-15',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Odd Semester Schedule (August 2026 – December 2026)',
        body: `Key Academic Dates for Odd Semester 2026–27:
- Orientation & Induction Week (First-Year Students): August 3 – August 7, 2026.
- Commencement of Regular Classes (All Semesters): August 10, 2026.
- Mid-Term Examination I: September 21 – September 25, 2026.
- Mid-Term Examination II: November 2 – November 6, 2026.
- Last Working Day & Attendance Finalization: November 27, 2026.
- Practical / Laboratory Examinations: November 30 – December 5, 2026.
- Semester End Theory Examinations: December 9 – December 23, 2026.
- Winter Vacation: December 24, 2026 – January 10, 2027.`,
      },
      {
        heading: 'Even Semester & Graduation Schedule (January 2027 – May 2027)',
        body: `Key Academic Dates for Even Semester 2026–27:
- Commencement of Even Semester Classes: January 11, 2027.
- Annual Tech & Innovation Symposium: February 19 – February 20, 2027.
- Mid-Term Examination I: March 1 – March 5, 2027.
- Mid-Term Examination II: April 12 – April 16, 2027.
- Last Working Day: April 30, 2027.
- Semester End Examinations: May 6 – May 20, 2027.
- Tentative Annual Convocation Ceremony: May 29, 2027 (subject to confirmation circular from the Registrar's Office).`,
      },
    ],
  },
  {
    filename: 'College_Circular_Convocation_Update.pdf',
    title: 'Circular: Annual Convocation Date Revision 2027',
    category: 'Academic Calendar',
    departmentCode: 'REG',
    version: '2026.2',
    effectiveDate: '2026-11-10',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Official Amendment to Annual Convocation Date',
        body: `Circular Ref: REG/CONV/2026-114 | Dated: November 10, 2026.
In partial modification of the Academic Calendar 2026–27 (Page 2), the Annual Convocation Ceremony originally scheduled tentatively for May 29, 2027 has been rescheduled to June 12, 2027 at 10:00 AM in the Centenary Auditorium. Graduating students must complete degree clearance and gown registration on the Registrar portal by May 25, 2027.`,
      },
    ],
  },
  {
    filename: 'Scholarship_Financial_Aid_Circular.pdf',
    title: 'Scholarships & Financial Aid Circular 2026–27',
    category: 'Scholarship Information',
    departmentCode: 'REG',
    version: '2026.1',
    effectiveDate: '2026-06-20',
    isActivePolicy: true,
    pages: [
      {
        heading: 'Institutional Merit & Need-Based Scholarships',
        body: `CampusConnect Institute offers three major institutional financial aid tracks for eligible students:
1. Chancellor's Merit Scholarship: 50% tuition waiver for students ranked in the top 5% of incoming entrance ranks (JEE Main percentile >= 95 or KCET rank <= 2,500), renewable annually upon maintaining a minimum SGPA/CGPA of 8.50 with zero backlogs.
2. Need-Cum-Merit Tuition Grant: 25% to 40% tuition fee assistance for students whose annual family income does not exceed Rs. 4,50,000, provided they maintain >= 7.50 CGPA and 80% attendance.
3. Sports & Cultural Excellence Waiver: Up to 30% tuition concession for national-level medalists certified by AIU or recognized sports federations.`,
      },
      {
        heading: 'Government Scholarships & Application Deadlines',
        body: `State & National Portal Facilitation:
Students eligible under SC, ST, OBC, Minority, or Economically Weaker Section (EWS) schemes must apply through the National Scholarship Portal (NSP) or State SSP Portal before October 31, 2026.

Required Documents for Scholarship Verification at the Accounts Cell:
- Valid Income & Caste Certificate.
- Previous Year Marks Cards and Bonafide Student Certificate from the Registrar.
- Bank Passbook copy seeded with Aadhaar (NPCI mapped).
- Fee Payment Receipt for the current academic year.`,
      },
    ],
  },
  {
    filename: 'Fee_Structure_2025_26_Archive.pdf',
    title: 'Fee Structure 2025–26 (Archived Previous Cycle)',
    category: 'Fee Structure',
    departmentCode: 'REG',
    version: '2025.1',
    effectiveDate: '2025-04-10',
    isActivePolicy: false,
    pages: [
      {
        heading: 'Previous Academic Cycle Tuition Fees (2025–26)',
        body: `Historical Fee Schedule for Academic Year 2025–26 (Superseded by 2026–27 schedule):
- B.Tech Annual Tuition Fee: Rs. 1,10,000 (Total Annual Fee Rs. 1,32,000).
- MBA Annual Tuition Fee: Rs. 1,25,000 (Total Annual Fee Rs. 1,45,000).
- Twin-Sharing Non-AC Hostel Fee: Rs. 75,000 per academic year.`,
      },
    ],
  },
];

function buildPdfBuffer(title: string, pages: Array<{ heading: string; body: string }>): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 54, size: 'A4' });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    pages.forEach((p, idx) => {
      if (idx > 0) doc.addPage();
      doc
        .fontSize(10)
        .fillColor('#2467C8')
        .text('CAMPUSCONNECT INSTITUTE OF TECHNOLOGY & MANAGEMENT', { align: 'left' });
      doc.moveDown(0.3);
      doc
        .fontSize(16)
        .fillColor('#142B4A')
        .text(title, { align: 'left' });
      doc
        .fontSize(9)
        .fillColor('#5A6B82')
        .text(`Page ${idx + 1} of ${pages.length}`, { align: 'right' });
      doc.moveDown(0.8);
      doc
        .fontSize(12)
        .fillColor('#202B3C')
        .text(p.heading, { underline: true });
      doc.moveDown(0.5);
      doc
        .fontSize(10.5)
        .fillColor('#202B3C')
        .text(p.body, { lineGap: 4 });
    });

    doc.end();
  });
}

export async function ensureSampleDocumentsSeeded() {
  const existingDocCount = (db.prepare('SELECT COUNT(*) as c FROM documents').get() as { c: number }).c;

  // Always ensure sample PDF files exist on disk so admins/judges can download or inspect them
  for (const spec of SAMPLE_DOCS) {
    const pdfPath = path.join(SAMPLE_DOCS_DIR, spec.filename);
    if (!fs.existsSync(pdfPath)) {
      const buf = await buildPdfBuffer(spec.title, spec.pages);
      fs.writeFileSync(pdfPath, buf);
    }
  }

  if (existingDocCount > 0) {
    return;
  }

  console.log('Seeding official sample institutional PDFs into CampusConnect AI knowledge base...');
  const deptRows = db.prepare('SELECT id, code FROM departments').all() as Array<{
    id: number;
    code: string;
  }>;
  const deptByCode = new Map(deptRows.map((d) => [d.code, d.id]));

  for (const spec of SAMPLE_DOCS) {
    const pdfPath = path.join(SAMPLE_DOCS_DIR, spec.filename);
    const buffer = fs.readFileSync(pdfPath);
    const hash = computeSha256(buffer);
    const extracted = await extractPagesFromBuffer(buffer, '.pdf');
    const deptId = deptByCode.get(spec.departmentCode) ?? null;

    const insertDoc = db
      .prepare(
        `INSERT INTO documents
          (title, filename, stored_path, file_hash, category, department_id, version, effective_date, is_active_policy, status, page_count, file_size, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'processing', ?, ?, 'Institutional Registrar')`
      )
      .run(
        spec.title,
        spec.filename,
        pdfPath,
        hash,
        spec.category,
        deptId,
        spec.version,
        spec.effectiveDate,
        spec.isActivePolicy ? 1 : 0,
        extracted.pageCount,
        buffer.length
      );

    const docId = Number(insertDoc.lastInsertRowid);
    await indexDocumentPages(docId, extracted.pages);

    const fullText = extracted.pages.map((p) => p.text).join('\n');
    const conflict = await detectDocumentConflictsOnIngest(
      docId,
      spec.title,
      spec.category,
      spec.effectiveDate,
      fullText,
      null,
      false
    );

    db.prepare(
      `INSERT INTO document_versions
        (document_id, version_label, effective_date, change_summary, conflict_detected, conflict_details, confirmed_valid)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      docId,
      spec.version,
      spec.effectiveDate,
      conflict.changeSummary,
      conflict.conflictDetected ? 1 : 0,
      conflict.conflictDetails,
      spec.isActivePolicy ? 1 : 0
    );

    if (conflict.conflictDetected && spec.isActivePolicy) {
      createNotification(
        'version_conflict',
        `Policy Update / Conflict Detected: ${spec.title}`,
        conflict.conflictDetails ?? `Differences detected within ${spec.category}.`,
        docId
      );
    }
  }

  console.log(`Seeded ${SAMPLE_DOCS.length} institutional PDF documents cleanly.`);
}
