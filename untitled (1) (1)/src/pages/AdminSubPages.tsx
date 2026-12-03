import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Announcement, Department, RagSettings, StudentQueryLog } from '../types';

export function StudentsPage() {
  const { authFetch } = useAuth();
  const [activity, setActivity] = useState<
    Array<{
      department: string;
      semester: string;
      academic_year: string;
      language: string;
      total_queries: number;
      answered_queries: number;
      last_active: string;
    }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/admin/students-activity')
      .then((r) => (r.ok ? r.json() : { activity: [] }))
      .then((d) => setActivity(d.activity || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="mb-5">
        <h2 className="font-display text-base font-bold text-[#142B4A]">
          Student Academic Context &amp; Cohort Activity
        </h2>
        <p className="text-xs text-[#5A6B82] mt-0.5">
          Aggregated inquiry distribution across departments, semesters, academic years, and
          languages. Personal student identifiers are never exposed.
        </p>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-[#5A6B82]">Loading cohort activity...</div>
      ) : activity.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#5A6B82]">
          No student activity logged yet. Submit questions in the AI Assistant to see department
          and semester engagement.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold text-[#5A6B82]">
                <th className="py-2.5 pr-4">Department</th>
                <th className="py-2.5 px-3">Semester</th>
                <th className="py-2.5 px-3">Academic Year</th>
                <th className="py-2.5 px-3">Language</th>
                <th className="py-2.5 px-3 text-right">Total Queries</th>
                <th className="py-2.5 pl-3 text-right">Answered</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activity.map((row, i) => (
                <tr key={i} className="hover:bg-[#F3F6FA]/60">
                  <td className="py-3 pr-4 font-semibold text-[#142B4A]">{row.department}</td>
                  <td className="py-3 px-3 text-[#202B3C]">{row.semester}</td>
                  <td className="py-3 px-3 text-[#5A6B82] tabular-nums">{row.academic_year}</td>
                  <td className="py-3 px-3 uppercase font-mono-data text-[#5A6B82]">
                    {row.language}
                  </td>
                  <td className="py-3 px-3 text-right font-mono-data font-semibold">
                    {row.total_queries}
                  </td>
                  <td className="py-3 pl-3 text-right font-mono-data text-[#16A34A]">
                    {row.answered_queries}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function DepartmentsPage() {
  const { authFetch } = useAuth();
  const [departments, setDepartments] = useState<Department[]>([]);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [headName, setHeadName] = useState('');
  const [building, setBuilding] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const loadDepts = () => {
    fetch('/api/departments')
      .then((r) => (r.ok ? r.json() : { departments: [] }))
      .then((d) => setDepartments(d.departments || []));
  };

  useEffect(() => {
    loadDepts();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await authFetch('/api/departments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, name, headName, building, contactEmail, description }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || 'Could not add department.');
      return;
    }
    setCode('');
    setName('');
    setHeadName('');
    setBuilding('');
    setContactEmail('');
    setDescription('');
    loadDepts();
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/departments/${id}`, { method: 'DELETE' });
    if (res.ok) loadDepts();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-[#142B4A] mb-4">
          Register Academic Department
        </h2>
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold mb-1">Code</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="CIVIL"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">Department Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Civil & Environmental Engineering"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold mb-1">Department Chair</label>
            <input
              type="text"
              value={headName}
              onChange={(e) => setHeadName(e.target.value)}
              placeholder="Dr. Rajeshwari Iyer"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold mb-1">Contact Email</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="civil@campusconnect.edu"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold mb-1">Building / Wing</label>
            <input
              type="text"
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              placeholder="Structures & Hydraulics Block"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-6">
            <label className="block text-xs font-semibold mb-1">Overview</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Programs, laboratories, and academic advising scope..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Dept
            </button>
          </div>
        </form>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {departments.map((d) => (
          <div key={d.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono-data text-xs font-bold text-[#2467C8] flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5" />
                  {d.code}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(d.id)}
                  className="p-1 rounded text-[#5A6B82] hover:text-red-600"
                  title="Remove department"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <h3 className="font-display text-sm font-bold text-[#142B4A]">{d.name}</h3>
              <p className="text-xs text-[#5A6B82] mt-1.5 leading-relaxed">{d.description}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-[#5A6B82] space-y-0.5">
              <div>Head: {d.head_name}</div>
              <div>{d.building} · {d.contact_email}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AnnouncementsPage() {
  const { authFetch } = useAuth();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('General');
  const [pinned, setPinned] = useState(false);

  const loadAnnouncements = () => {
    fetch('/api/announcements')
      .then((r) => (r.ok ? r.json() : { announcements: [] }))
      .then((d) => setAnnouncements(d.announcements || []));
  };

  useEffect(() => {
    loadAnnouncements();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/announcements', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, body, category, pinned }),
    });
    if (res.ok) {
      setTitle('');
      setBody('');
      setPinned(false);
      loadAnnouncements();
    }
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/announcements/${id}`, { method: 'DELETE' });
    if (res.ok) loadAnnouncements();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-[#142B4A] mb-4">
          Publish Official Announcement
        </h2>
        <form onSubmit={handlePublish} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">Announcement Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Even Semester Exam Registration Window"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
              >
                <option value="General">General</option>
                <option value="Admissions">Admissions</option>
                <option value="Examination Rules">Examination Rules</option>
                <option value="Fee Structure">Fee Structure</option>
                <option value="Placements">Placements</option>
                <option value="Scholarships">Scholarships</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Notice Details</label>
            <textarea
              required
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write official circular text..."
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
            />
          </div>

          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-[#202B3C] cursor-pointer">
              <input
                type="checkbox"
                checked={pinned}
                onChange={(e) => setPinned(e.target.checked)}
                className="rounded border-slate-300"
              />
              Pin announcement in Student Assistant notices
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold"
            >
              <Megaphone className="w-3.5 h-3.5" />
              Publish Notice
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {announcements.map((a) => (
          <div key={a.id} className="p-5 flex items-start justify-between gap-4">
            <div>
              <div className="text-xs text-[#2467C8] font-semibold">
                {a.category} · {a.published_by} {a.pinned === 1 ? '· Pinned' : ''}
              </div>
              <h3 className="font-display text-sm font-bold text-[#142B4A] mt-0.5">{a.title}</h3>
              <p className="text-xs text-[#5A6B82] mt-1 leading-relaxed">{a.body}</p>
            </div>
            <button
              type="button"
              onClick={() => handleDelete(a.id)}
              className="p-1.5 rounded text-[#5A6B82] hover:text-red-600 shrink-0"
              title="Delete announcement"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function QueryHistoryPage() {
  const { authFetch } = useAuth();
  const [queries, setQueries] = useState<StudentQueryLog[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'answered' | 'unanswered'>('all');

  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    params.set('status', status);
    authFetch(`/api/admin/queries?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : { queries: [] }))
      .then((d) => setQueries(d.queries || []));
  }, [search, status]);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#142B4A]">
            Complete Student Query Audit Log
          </h2>
          <p className="text-xs text-[#5A6B82] mt-0.5">
            Inspect every question, generated answer, verification outcome, and response latency.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5A6B82] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions or answers..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg w-56"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as 'all' | 'answered' | 'unanswered')}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="answered">Answered Only</option>
            <option value="unanswered">Unanswered Fallback</option>
          </select>
        </div>
      </div>

      {queries.length === 0 ? (
        <div className="py-12 text-center text-xs text-[#5A6B82]">
          No student queries match the current filters.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {queries.map((q) => (
            <div key={q.id} className="py-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#142B4A]">{q.question}</div>
                <div className="text-[11px] font-mono-data text-[#5A6B82] flex items-center gap-2">
                  <span className={q.answered ? 'text-[#16A34A]' : 'text-[#D97706]'}>
                    {q.answered ? 'Verified Answer' : 'Fallback Refusal'}
                  </span>
                  <span>·</span>
                  <span>{q.response_time_ms}ms</span>
                </div>
              </div>
              <p className="text-xs text-[#202B3C] leading-relaxed">{q.answer}</p>
              <div className="text-[11px] text-[#5A6B82] flex flex-wrap items-center gap-2">
                <span>{q.category}</span>
                <span>·</span>
                <span className="uppercase">{q.language}</span>
                {q.department_filter && (
                  <>
                    <span>·</span>
                    <span>Dept {q.department_filter}</span>
                  </>
                )}
                {q.feedback_rating && (
                  <>
                    <span>·</span>
                    <span>Feedback: {q.feedback_rating === 'up' ? 'Helpful' : 'Needs Review'}</span>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SettingsPage() {
  const { authFetch, usesEnvPasscode } = useAuth();
  const [settings, setSettings] = useState<RagSettings | null>(null);
  const [chunkSize, setChunkSize] = useState(750);
  const [chunkOverlap, setChunkOverlap] = useState(150);
  const [topK, setTopK] = useState(6);
  const [threshold, setThreshold] = useState(0.24);
  const [conflictEnabled, setConflictEnabled] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [reindexing, setReindexing] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);

  useEffect(() => {
    authFetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) {
          const s = d.settings as RagSettings;
          setSettings(s);
          setChunkSize(s.chunk_size);
          setChunkOverlap(s.chunk_overlap);
          setTopK(s.top_k);
          setThreshold(s.relevance_threshold);
          setConflictEnabled(s.conflict_detection_enabled === 1);
        }
      });
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await authFetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chunkSize,
        chunkOverlap,
        topK,
        relevanceThreshold: threshold,
        conflictDetectionEnabled: conflictEnabled,
      }),
    });
    if (res.ok) {
      setStatusMsg('RAG retrieval parameters saved.');
    }
  };

  const reindexAll = async () => {
    setReindexing(true);
    setStatusMsg(null);
    try {
      const res = await authFetch('/api/admin/reindex', { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setStatusMsg(
          `Re-indexed ${data.documentsReindexed} active documents into ${data.totalChunks} vector chunks.`
        );
      } else {
        setStatusMsg(data.error || 'Re-index failed.');
      }
    } finally {
      setReindexing(false);
    }
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage(null);
    const res = await authFetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewPassword('');
      setPwMessage('Administrator password updated cleanly.');
    } else {
      setPwMessage(data.error || 'Unable to update password.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-[#142B4A] mb-1">
          RAG Chunking &amp; Retrieval Configuration
        </h2>
        <p className="text-xs text-[#5A6B82] mb-5">
          Control sentence-boundary chunk sizes, retrieval top-K passages, and relevance
          thresholds used for strict hallucination control.
        </p>

        {statusMsg && (
          <div className="mb-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {settings && (
          <form onSubmit={saveSettings} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Chunk Size (chars)</label>
                <input
                  type="number"
                  min={300}
                  max={1800}
                  value={chunkSize}
                  onChange={(e) => setChunkSize(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Chunk Overlap (chars)</label>
                <input
                  type="number"
                  min={0}
                  max={400}
                  value={chunkOverlap}
                  onChange={(e) => setChunkOverlap(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Retrieved Passages (Top K)</label>
                <input
                  type="number"
                  min={2}
                  max={12}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-data"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Minimum Relevance Threshold (0.05 – 0.85)
                </label>
                <input
                  type="number"
                  step="0.02"
                  min={0.05}
                  max={0.85}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono-data"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#202B3C] cursor-pointer">
              <input
                type="checkbox"
                checked={conflictEnabled}
                onChange={(e) => setConflictEnabled(e.target.checked)}
                className="rounded border-slate-300"
              />
              Enable cross-document version conflict detection during upload and retrieval
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold"
              >
                Save Settings
              </button>
              <button
                type="button"
                disabled={reindexing}
                onClick={reindexAll}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-[#F3F6FA] text-xs font-semibold text-[#142B4A] disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${reindexing ? 'animate-spin' : ''}`} />
                {reindexing ? 'Re-indexing Embeddings...' : 'Re-index All Documents'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-[#142B4A] mb-1">
          Administrator Security
        </h2>
        <p className="text-xs text-[#5A6B82] mb-5">
          {usesEnvPasscode
            ? 'Authentication is currently governed by the server ADMIN_PASSCODE secret.'
            : 'Update your scrypt-hashed administrator account password.'}
        </p>

        {pwMessage && (
          <div className="mb-4 p-3 rounded-lg bg-[#F3F6FA] border border-slate-200 text-xs text-[#142B4A]">
            {pwMessage}
          </div>
        )}

        {!usesEnvPasscode && (
          <form onSubmit={updatePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">New Administrator Password</label>
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[#142B4A] hover:bg-[#202B3C] text-white text-xs font-semibold"
            >
              Update Password
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
