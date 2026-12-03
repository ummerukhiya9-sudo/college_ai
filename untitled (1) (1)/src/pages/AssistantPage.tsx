import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  FileText,
  Megaphone,
  RotateCcw,
  Send,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import type { Announcement, ChatResponse, Citation, Department } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  response?: ChatResponse;
  error?: string;
  feedbackSubmitted?: 'up' | 'down' | null;
}

const SUGGESTED_QUESTIONS: Record<'en' | 'hi' | 'kn', string[]> = {
  en: [
    'What is the admission procedure?',
    'What are the examination rules and minimum attendance?',
    'What is the placement eligibility criteria?',
    'What documents are required for admission?',
    'What is the annual B.Tech and hostel fee structure?',
    'When is the Annual Convocation Ceremony scheduled?',
  ],
  hi: [
    'प्रवेश प्रक्रिया (Admission procedure) क्या है?',
    'परीक्षा नियम और न्यूनतम उपस्थिति क्या है?',
    'प्लेसमेंट पात्रता मानदंड क्या हैं?',
    'बी.टेक और हॉस्टल की फीस संरचना क्या है?',
  ],
  kn: [
    'ಪ್ರವೇಶ ಪ್ರಕ್ರಿಯೆ (Admission procedure) ಹೇಗಿದೆ?',
    'ಪರೀಕ್ಷಾ ನಿಯಮಗಳು ಮತ್ತು ಕನಿಷ್ಠ ಹಾಜರಾತಿ ಎಷ್ಟು?',
    'ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಅರ್ಹತಾ ಮಾನದಂಡಗಳೇನು?',
    'ಬಿ.ಟೆಕ್ ಮತ್ತು ಹಾಸ್ಟೆಲ್ ಶುಲ್ಕ ವಿವರಗಳು ಏನು?',
  ],
};

export function AssistantPage() {
  const [language, setLanguage] = useState<'en' | 'hi' | 'kn'>('en');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [semesterFilter, setSemesterFilter] = useState('');
  const [academicYear, setAcademicYear] = useState('2026-27');

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const [selectedCitation, setSelectedCitation] = useState<{
    citation: Citation;
    supported: boolean;
    conflictDetected: boolean;
    conflictSummary: string | null;
  } | null>(null);

  const [showNotices, setShowNotices] = useState(false);
  const [commentTargetId, setCommentTargetId] = useState<string | null>(null);
  const [feedbackComment, setFeedbackComment] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/departments')
      .then((r) => (r.ok ? r.json() : { departments: [] }))
      .then((d) => setDepartments(d.departments || []))
      .catch(() => {});

    fetch('/api/announcements')
      .then((r) => (r.ok ? r.json() : { announcements: [] }))
      .then((d) => setAnnouncements(d.announcements || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          language,
          departmentFilter: departmentFilter || undefined,
          semesterFilter: semesterFilter || undefined,
          academicYear: academicYear || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: data.error || 'Unable to process your question right now.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            error: data.error || 'Request failed',
          },
        ]);
      } else {
        const chatRes = data as ChatResponse;
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${chatRes.queryId}`,
            role: 'assistant',
            text: chatRes.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            response: chatRes,
            feedbackSubmitted: null,
          },
        ]);

        if (chatRes.citations.length > 0) {
          setSelectedCitation({
            citation: chatRes.citations[0],
            supported: chatRes.supported,
            conflictDetected: chatRes.conflictDetected,
            conflictSummary: chatRes.conflictSummary,
          });
        } else {
          setSelectedCitation(null);
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: 'Network error while contacting CampusConnect AI server.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          error: 'Network error',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  const submitFeedback = async (msg: ChatMessage, rating: 'up' | 'down', comment?: string) => {
    if (!msg.response) return;
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryId: msg.response.queryId,
          rating,
          comment: comment?.trim() || undefined,
        }),
      });
      if (res.ok) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, feedbackSubmitted: rating } : m))
        );
        setCommentTargetId(null);
        setFeedbackComment('');
      }
    } catch {
      // ignore transient feedback error
    }
  };

  const clearConversation = () => {
    setMessages([]);
    setSelectedCitation(null);
    setCommentTargetId(null);
  };

  return (
    <div className="min-h-screen bg-[#F3F6FA] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-4 min-w-0">
          <Link to="/" className="whitespace-nowrap shrink-0">
            <BrandMark />
          </Link>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <span className="text-sm font-medium text-[#5A6B82] hidden sm:inline truncate">
            Verified Student &amp; Parent Information Assistant
          </span>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowNotices(!showNotices)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#142B4A] transition-colors whitespace-nowrap"
          >
            <Megaphone className="w-3.5 h-3.5 text-[#2467C8]" />
            Notices ({announcements.length})
          </button>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#142B4A] hover:bg-[#202B3C] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            Admin Console
          </Link>
          <Link
            to="/"
            className="hidden md:inline-flex items-center gap-1 text-xs font-medium text-[#5A6B82] hover:text-[#142B4A] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </Link>
        </div>
      </header>

      {/* Collapsible Announcements Strip */}
      {showNotices && (
        <div className="bg-[#142B4A] text-white border-b border-white/10">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-bold">Official College Circulars &amp; Notices</h2>
              <button
                type="button"
                onClick={() => setShowNotices(false)}
                className="p-1 rounded hover:bg-white/10"
                aria-label="Close notices"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {announcements.slice(0, 6).map((a) => (
                <div key={a.id} className="bg-white/8 border border-white/10 rounded-lg p-3.5">
                  <div className="text-[11px] text-[#55B8AE] font-medium mb-1">
                    {a.category} · {a.published_by}
                  </div>
                  <div className="text-xs font-semibold text-white mb-1">{a.title}</div>
                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">{a.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Academic Context & Language Toolbar */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
        <div className="max-w-[1380px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Language Selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#5A6B82]">Language:</span>
            <div className="inline-flex p-0.5 bg-[#F3F6FA] border border-slate-200 rounded-lg">
              {(
                [
                  { code: 'en', label: 'English' },
                  { code: 'hi', label: 'हिन्दी' },
                  { code: 'kn', label: 'ಕನ್ನಡ' },
                ] as const
              ).map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setLanguage(lang.code)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    language === lang.code
                      ? 'bg-[#2467C8] text-white'
                      : 'text-[#5A6B82] hover:text-[#142B4A]'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Personalized Student Context */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Department Context"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-[#202B3C] focus:outline-none focus:border-[#2467C8]"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Semester Context"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-[#202B3C] focus:outline-none focus:border-[#2467C8]"
            >
              <option value="">All Semesters</option>
              <option value="Semester 1-2">Semester 1–2 (First Year)</option>
              <option value="Semester 3-4">Semester 3–4 (Second Year)</option>
              <option value="Semester 5-6">Semester 5–6 (Third Year)</option>
              <option value="Semester 7-8">Semester 7–8 (Final Year)</option>
            </select>

            <select
              aria-label="Academic Year"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-[#202B3C] focus:outline-none focus:border-[#2467C8]"
            >
              <option value="2026-27">AY 2026–27</option>
              <option value="2025-26">AY 2025–26</option>
            </select>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearConversation}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#5A6B82] hover:text-[#142B4A] border border-slate-200 rounded-lg bg-white hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear Chat
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Split Chat + Source Evidence Workspace */}
      <div className="flex-1 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-0">
        {/* Conversation Column */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl flex flex-col min-h-[560px] max-h-[calc(100vh-190px)]">
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col justify-center items-center text-center max-w-xl mx-auto py-8">
                <div className="w-12 h-12 rounded-xl bg-[#2467C8]/10 text-[#2467C8] flex items-center justify-center mb-4">
                  <BookOpen className="w-6 h-6" />
                </div>
                <h2 className="font-display text-xl font-bold text-[#142B4A] mb-2">
                  Ask Any Institutional Question
                </h2>
                <p className="text-sm text-[#5A6B82] mb-6 leading-relaxed">
                  Answers are generated strictly from verified college handbooks, fee schedules,
                  prospectuses, and circulars—with exact document and page citations.
                </p>

                <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                  {SUGGESTED_QUESTIONS[language].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendQuestion(q)}
                      className="p-3 rounded-lg border border-slate-200 bg-[#F3F6FA]/70 hover:bg-[#2467C8]/5 hover:border-[#2467C8]/40 text-xs font-medium text-[#202B3C] transition-colors text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3.5 ${
                      msg.role === 'user'
                        ? 'bg-[#2467C8] text-white'
                        : msg.error
                          ? 'bg-red-50 border border-red-200 text-red-800'
                          : 'bg-[#F3F6FA] border border-slate-200 text-[#202B3C]'
                    }`}
                  >
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>

                    {/* Citations & Verification Metadata */}
                    {msg.role === 'assistant' && msg.response && (
                      <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-1.5 font-semibold">
                            {msg.response.supported ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                                <span className="text-[#142B4A]">
                                  Verified Institutional Evidence
                                </span>
                              </>
                            ) : (
                              <>
                                <ShieldAlert className="w-3.5 h-3.5 text-[#D97706]" />
                                <span className="text-[#B45309]">
                                  Unverified / Missing in Documents (Logged for Admin)
                                </span>
                              </>
                            )}
                          </div>
                          <span className="text-[11px] text-[#5A6B82] font-mono-data">
                            {msg.response.category} · {msg.response.responseTimeMs}ms
                          </span>
                        </div>

                        {msg.response.conflictDetected && msg.response.conflictSummary && (
                          <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                            <span>
                              <strong>Policy Version Note:</strong> {msg.response.conflictSummary}
                            </span>
                          </div>
                        )}

                        {msg.response.citations.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {msg.response.citations.map((cit, idx) => {
                              const isSelected =
                                selectedCitation?.citation.documentId === cit.documentId &&
                                selectedCitation?.citation.pageNumber === cit.pageNumber;
                              return (
                                <button
                                  key={`${cit.documentId}-${cit.pageNumber}-${idx}`}
                                  type="button"
                                  onClick={() =>
                                    setSelectedCitation({
                                      citation: cit,
                                      supported: msg.response!.supported,
                                      conflictDetected: msg.response!.conflictDetected,
                                      conflictSummary: msg.response!.conflictSummary,
                                    })
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                                    isSelected
                                      ? 'bg-[#142B4A] text-white border-[#142B4A]'
                                      : 'bg-white text-[#2467C8] border-slate-200 hover:border-[#2467C8]'
                                  }`}
                                >
                                  <FileText className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate max-w-[200px]">
                                    {cit.documentName}
                                  </span>
                                  <span className="font-mono-data opacity-80">
                                    p.{cit.pageNumber}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* Feedback Controls */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[#5A6B82]">Was this helpful?</span>
                            <button
                              type="button"
                              aria-label="Helpful answer"
                              onClick={() => submitFeedback(msg, 'up')}
                              className={`p-1.5 rounded-md border transition-colors ${
                                msg.feedbackSubmitted === 'up'
                                  ? 'bg-[#16A34A]/10 border-[#16A34A] text-[#16A34A]'
                                  : 'bg-white border-slate-200 text-[#5A6B82] hover:text-[#142B4A]'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Unhelpful answer"
                              onClick={() => {
                                submitFeedback(msg, 'down');
                                setCommentTargetId(msg.id);
                              }}
                              className={`p-1.5 rounded-md border transition-colors ${
                                msg.feedbackSubmitted === 'down'
                                  ? 'bg-red-50 border-red-400 text-red-600'
                                  : 'bg-white border-slate-200 text-[#5A6B82] hover:text-[#142B4A]'
                              }`}
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {msg.feedbackSubmitted && (
                            <span className="text-[11px] text-[#16A34A] font-medium">
                              Feedback recorded
                            </span>
                          )}
                        </div>

                        {commentTargetId === msg.id && (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={feedbackComment}
                              onChange={(e) => setFeedbackComment(e.target.value)}
                              placeholder="Optional note on what was missing or unclear..."
                              className="flex-1 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#2467C8]"
                            />
                            <button
                              type="button"
                              onClick={() => submitFeedback(msg, 'down', feedbackComment)}
                              className="px-3 py-1.5 text-xs font-semibold bg-[#142B4A] text-white rounded-md whitespace-nowrap"
                            >
                              Send Note
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <span className="text-[11px] text-[#5A6B82] mt-1 px-1">{msg.timestamp}</span>
                </div>
              ))
            )}

            {sending && (
              <div className="flex items-start">
                <div className="bg-[#F3F6FA] border border-slate-200 rounded-xl px-4 py-3 text-sm text-[#5A6B82] flex items-center gap-2.5">
                  <span className="inline-flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#2467C8] animate-bounce" />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#2467C8] animate-bounce"
                      style={{ animationDelay: '120ms' }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#2467C8] animate-bounce"
                      style={{ animationDelay: '240ms' }}
                    />
                  </span>
                  <span>Searching official college documents &amp; verifying citations...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Quick Suggested Pills Strip when chat active */}
          {messages.length > 0 && (
            <div className="px-5 py-2 border-t border-slate-100 flex items-center gap-2 overflow-x-auto">
              <span className="text-[11px] font-semibold text-[#5A6B82] whitespace-nowrap">
                Try:
              </span>
              {SUGGESTED_QUESTIONS[language].slice(0, 4).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-[#F3F6FA] text-[11px] text-[#202B3C] whitespace-nowrap shrink-0 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Chat Input Bar */}
          <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-white rounded-b-xl">
            <div className="flex items-center gap-2.5">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  language === 'hi'
                    ? 'प्रवेश, परीक्षा, शुल्क या प्लेसमेंट के बारे में पूछें...'
                    : language === 'kn'
                      ? 'ಪ್ರವೇಶ, ಪರೀಕ್ಷೆ, ಶುಲ್ಕ ಅಥವಾ ಪ್ಲೇಸ್‌ಮೆಂಟ್ ಬಗ್ಗೆ ಕೇಳಿ...'
                      : 'Ask about admissions, exam rules, fees, scholarships, or placements...'
                }
                className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#2467C8]/25 focus:border-[#2467C8]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-sm font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                Send
              </button>
            </div>
          </form>
        </div>

        {/* Source Details & Evidence Inspector Panel */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col min-h-[340px] max-h-[calc(100vh-190px)] overflow-y-auto">
          <div className="pb-4 border-b border-slate-200 mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Source Evidence Inspector
            </h2>
            <p className="text-xs text-[#5A6B82] mt-0.5">
              Click any citation in a response to inspect the exact institutional passage.
            </p>
          </div>

          {selectedCitation ? (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-[#F3F6FA] border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#2467C8]">
                    {selectedCitation.citation.category}
                  </span>
                  <span className="text-xs font-mono-data text-[#5A6B82]">
                    Page {selectedCitation.citation.pageNumber}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold text-[#142B4A]">
                  {selectedCitation.citation.documentName}
                </h3>
                <div className="text-xs text-[#5A6B82] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span>Version {selectedCitation.citation.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Effective {selectedCitation.citation.effectiveDate || 'Current Cycle'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-data">
                    Relevance {(selectedCitation.citation.relevanceScore * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#142B4A] mb-1.5">
                  Source Verification Status
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#16A34A]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Grounded in active institutional PDF</span>
                </div>
              </div>

              {selectedCitation.conflictDetected && selectedCitation.conflictSummary && (
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  <div className="font-semibold mb-1 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    Cross-Document Conflict Notice
                  </div>
                  <p className="leading-relaxed">{selectedCitation.conflictSummary}</p>
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-[#142B4A] mb-2">
                  Supporting Text Passage
                </div>
                <blockquote className="p-4 rounded-lg bg-white border border-slate-200 text-xs text-[#202B3C] leading-relaxed whitespace-pre-wrap">
                  &ldquo;{selectedCitation.citation.supportingPassage}&rdquo;
                </blockquote>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4">
              <FileText className="w-9 h-9 text-slate-300 mb-3" />
              <p className="text-sm font-medium text-[#142B4A]">No Citation Selected</p>
              <p className="text-xs text-[#5A6B82] mt-1 leading-relaxed">
                Ask a question in the assistant to inspect the document title, page reference,
                effective date, and verbatim evidence passage here.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
