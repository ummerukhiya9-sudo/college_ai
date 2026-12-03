import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookCheck,
  CheckCircle2,
  FileSearch,
  Globe2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import type { PublicSummary } from '../types';

export function LandingPage() {
  const [summary, setSummary] = useState<PublicSummary | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [archiveImgFailed, setArchiveImgFailed] = useState(false);

  useEffect(() => {
    fetch('/api/public/summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setSummary(data as PublicSummary);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F3F6FA] text-[#202B3C] flex flex-col">
      {/* Zone 1 - 3 Top Navigation Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5A6B82]">
            <a
              href="#features"
              className="hover:text-[#142B4A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#how-it-works"
              className="hover:text-[#142B4A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#rag-architecture"
              className="hover:text-[#142B4A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              RAG Controls
            </a>
            <Link
              to="/admin"
              className="hover:text-[#142B4A] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Admin Console
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to="/assistant"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Ask CampusConnect AI
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-[1200px] mx-auto px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold tracking-wide text-[#2467C8] mb-3">
                  Institutional Knowledge &amp; Retrieval-Augmented Generation
                </p>
                <h1
                  className="font-display font-extrabold text-[#142B4A] tracking-tight leading-[1.12] mb-5"
                  style={{ fontSize: 'clamp(2.15rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
                >
                  Your College Information. One Intelligent Assistant.
                </h1>
                <p className="text-base sm:text-lg text-[#5A6B82] leading-relaxed max-w-xl mb-8">
                  Get accurate college information instantly, powered by AI and verified
                  institutional documents. Every response includes the exact source document, page
                  number, and supporting passage.
                </p>

                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    to="/assistant"
                    className="inline-flex items-center gap-2.5 px-6 py-3 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    Ask CampusConnect AI
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#142B4A] text-sm font-semibold transition-colors whitespace-nowrap"
                  >
                    Open Admin Console
                  </Link>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5A6B82]">
                  <span>Document &amp; Page Citations</span>
                  <span aria-hidden="true">·</span>
                  <span>English, Hindi &amp; Kannada</span>
                  <span aria-hidden="true">·</span>
                  <span>Strict Missing-Info Refusal</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-[#142B4A]">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_campus_commons_1796302468478.jpg"
                      alt="University academic library and student commons"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-white/90">
                      <BookCheck className="w-10 h-10 text-[#55B8AE] mb-3" />
                      <p className="text-sm font-medium">Verified University Knowledge Base</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Live Grounded Proof Strip */}
            <div className="mt-12 grid grid-cols-2 lg:grid-cols-4 gap-4 pt-8 border-t border-slate-200">
              <div className="bg-[#F3F6FA] rounded-lg p-5 border border-slate-200/80">
                <div className="text-xs font-medium text-[#5A6B82]">Active Policy Documents</div>
                <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                  {summary ? summary.activeDocuments : '—'}
                </div>
              </div>
              <div className="bg-[#F3F6FA] rounded-lg p-5 border border-slate-200/80">
                <div className="text-xs font-medium text-[#5A6B82]">Indexed PDF Pages</div>
                <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                  {summary ? summary.indexedPages : '—'}
                </div>
              </div>
              <div className="bg-[#F3F6FA] rounded-lg p-5 border border-slate-200/80">
                <div className="text-xs font-medium text-[#5A6B82]">Academic Departments</div>
                <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                  {summary ? summary.departmentsCount : '—'}
                </div>
              </div>
              <div className="bg-[#F3F6FA] rounded-lg p-5 border border-slate-200/80">
                <div className="text-xs font-medium text-[#5A6B82]">Supported Languages</div>
                <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
                  3 Languages
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights & How It Works */}
        <section id="features" className="max-w-[1200px] mx-auto px-6 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] tracking-tight mb-3">
                Built for Academic Precision and Policy Accountability
              </h2>
              <p className="text-sm sm:text-base text-[#5A6B82] leading-relaxed mb-6">
                Students and parents depend on exact dates, fee schedules, attendance rules, and
                placement thresholds. CampusConnect AI grounds every reply strictly in approved
                university PDFs.
              </p>
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                {!archiveImgFailed ? (
                  <img
                    src="/src/assets/images/about_university_archive_1796302468251.jpg"
                    alt="Official university prospectuses and examination handbooks"
                    referrerPolicy="no-referrer"
                    onError={() => setArchiveImgFailed(true)}
                    className="w-full aspect-[4/3] object-cover"
                  />
                ) : (
                  <div className="aspect-[4/3] flex items-center justify-center bg-slate-100 text-[#5A6B82] text-sm">
                    Official University Document Archive
                  </div>
                )}
              </div>
            </div>

            <div id="how-it-works" className="lg:col-span-7 space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <FileSearch className="w-5 h-5 text-[#2467C8] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#142B4A]">
                      01. Page-Level PDF Ingestion &amp; Metadata Indexing
                    </h3>
                    <p className="text-sm text-[#5A6B82] mt-1.5 leading-relaxed">
                      Administrators upload official admission prospectuses, fee schedules,
                      examination regulations, and circulars. Every page is extracted with its exact
                      document title, category, version, effective date, and page number preserved.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <BookCheck className="w-5 h-5 text-[#2467C8] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#142B4A]">
                      02. Semantic Vector Retrieval &amp; Relevance Thresholding
                    </h3>
                    <p className="text-sm text-[#5A6B82] mt-1.5 leading-relaxed">
                      Student queries are embedded using Gemini Embeddings and matched against
                      active policy chunks via cosine similarity and institutional term matching.
                      Low-relevance matches are rejected before generation.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <ShieldCheck className="w-5 h-5 text-[#55B8AE] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#142B4A]">
                      03. Grounded Generation with Verifiable Citations
                    </h3>
                    <p className="text-sm text-[#5A6B82] mt-1.5 leading-relaxed">
                      Gemini synthesizes answers exclusively from retrieved passages and attaches
                      clickable source citations pointing to the exact document, page number, and
                      verbatim supporting evidence.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="flex items-start gap-4">
                  <ShieldAlert className="w-5 h-5 text-[#142B4A] mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#142B4A]">
                      04. Safe Fallback &amp; Knowledge Gap Loop
                    </h3>
                    <p className="text-sm text-[#5A6B82] mt-1.5 leading-relaxed">
                      When official documents do not cover a question, the assistant refuses to
                      guess, logs the unanswered question to the Admin Knowledge Gap Monitor, and
                      directs the student to college administration.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RAG Architecture & Stakeholder Benefits */}
        <section id="rag-architecture" className="bg-white border-y border-slate-200">
          <div className="max-w-[1200px] mx-auto px-6 py-16">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#142B4A] tracking-tight mb-3">
                Designed for Students, Parents, and University Registrars
              </h2>
              <p className="text-sm sm:text-base text-[#5A6B82]">
                Multilingual access, version conflict detection, and real-time analytics reduce
                front-desk bottlenecks while preserving institutional accuracy.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-[#F3F6FA] border border-slate-200 rounded-xl p-6">
                <div className="flex items-center gap-2 text-sm font-bold text-[#142B4A] mb-3">
                  <Globe2 className="w-4 h-4 text-[#2467C8]" />
                  For Students &amp; Parents
                </div>
                <ul className="space-y-2.5 text-sm text-[#5A6B82]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Ask questions in English, Hindi, or Kannada at any hour.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Inspect exact page citations before paying fees or submitting forms.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Filter guidance by Department, Semester, and Academic Year.</span>
                  </li>
                </ul>
              </div>

              <div className="bg-[#F3F6FA] border border-slate-200 rounded-xl p-6">
                <div className="flex items-center gap-2 text-sm font-bold text-[#142B4A] mb-3">
                  <ShieldCheck className="w-4 h-4 text-[#2467C8]" />
                  For College Administration
                </div>
                <ul className="space-y-2.5 text-sm text-[#5A6B82]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Compare new circulars against older policies to spot version conflicts.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Track unanswered student queries to prioritize missing handbooks.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#55B8AE] mt-0.5 shrink-0" />
                    <span>Confirm valid policy versions explicitly before activating retrieval.</span>
                  </li>
                </ul>
              </div>

              <div className="bg-[#142B4A] text-white rounded-xl p-6 flex flex-col justify-between">
                <div>
                  <p className="text-sm leading-relaxed text-slate-200">
                    &ldquo;Every policy update we publish is traceable to an exact page number.
                    When documents conflict or omit a detail, CampusConnect AI alerts our registrar
                    team instead of improvising an answer.&rdquo;
                  </p>
                </div>
                <div className="mt-6 pt-4 border-t border-white/15 flex items-center gap-3">
                  <img
                    src="/src/assets/images/avatar_registrar_1796302467793.jpg"
                    alt="Dr. Sunita Krishnan"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border border-white/25 shrink-0"
                  />
                  <div>
                    <div className="text-xs font-semibold text-white">Dr. Sunita Krishnan</div>
                    <div className="text-[11px] text-slate-300">
                      Academic Registrar · Admissions &amp; Governance
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5A6B82]">
          <div className="flex items-center gap-3">
            <BrandMark />
            <span aria-hidden="true">·</span>
            <span>Verified Institutional RAG Platform</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/assistant" className="hover:text-[#142B4A] font-medium">
              Student AI Assistant
            </Link>
            <Link to="/admin" className="hover:text-[#142B4A] font-medium">
              Admin Dashboard
            </Link>
            <Link to="/admin/documents" className="hover:text-[#142B4A] font-medium">
              Document Registry
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
