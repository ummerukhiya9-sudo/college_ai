import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Check,
  FileText,
  HelpCircle,
  MessageSquare,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import type { AdminNotification, DocumentRecord, UnansweredQuestion } from '../types';

interface OverviewResponse {
  stats: {
    totalQueries: number;
    totalDocuments: number;
    activeDocuments: number;
    answeredQueries: number;
    unansweredQueries: number;
    avgResponseTimeMs: number;
  };
  recentQueries: Array<{
    id: number;
    question: string;
    language: string;
    department_filter: string | null;
    answered: number;
    category: string;
    confidence_score: number;
    conflict_detected: number;
    response_time_ms: number;
    created_at: string;
  }>;
  recentDocuments: DocumentRecord[];
  topFaqs: Array<{
    question: string;
    category: string;
    ask_count: number;
    answered: number;
  }>;
  openGaps: UnansweredQuestion[];
  notifications: AdminNotification[];
  dailyTrends: Array<{
    day: string;
    total: number;
    answered: number;
    unanswered: number;
  }>;
  studentActivity: Array<{
    department: string;
    semester: string;
    query_count: number;
  }>;
}

export function AdminDashboard() {
  const { authFetch } = useAuth();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/overview');
      if (!res.ok) throw new Error('Unable to load dashboard data.');
      const json = (await res.json()) as OverviewResponse;
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const markNotificationRead = async (id: number) => {
    const res = await authFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    if (res.ok && data) {
      setData({
        ...data,
        notifications: data.notifications.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)),
      });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
        {error || 'Dashboard data unavailable.'}
      </div>
    );
  }

  const { stats } = data;
  const unreadNotifs = data.notifications.filter((n) => n.is_read === 0).length;

  return (
    <div className="space-y-6">
      {/* KPI Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6B82]">
            <span>Total Student Queries</span>
            <MessageSquare className="w-4 h-4 text-[#2467C8]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#142B4A] tabular-nums">
            {stats.totalQueries}
          </div>
          <div className="mt-1 text-xs text-[#5A6B82] tabular-nums">
            Avg latency {stats.avgResponseTimeMs} ms
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6B82]">
            <span>Total Uploaded Documents</span>
            <FileText className="w-4 h-4 text-[#2467C8]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#142B4A] tabular-nums">
            {stats.totalDocuments}
          </div>
          <div className="mt-1 text-xs text-[#5A6B82] tabular-nums">
            {stats.activeDocuments} active policy versions
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6B82]">
            <span>Successfully Answered Queries</span>
            <ArrowUpRight className="w-4 h-4 text-[#55B8AE]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#16A34A] tabular-nums">
            {stats.answeredQueries}
          </div>
          <div className="mt-1 text-xs text-[#5A6B82] tabular-nums">
            {stats.totalQueries > 0
              ? `${Math.round((stats.answeredQueries / stats.totalQueries) * 100)}% grounded rate`
              : 'No queries recorded yet'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6B82]">
            <span>Unanswered Queries</span>
            <HelpCircle className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="mt-2 font-display text-3xl font-bold text-[#D97706] tabular-nums">
            {stats.unansweredQueries}
          </div>
          <div className="mt-1 text-xs text-[#5A6B82]">
            Open knowledge gaps pending review
          </div>
        </div>
      </div>

      {/* 1. AI Query Analytics + 7. Document Update Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#142B4A]">
                AI Query Analytics
              </h2>
              <p className="text-xs text-[#5A6B82] mt-0.5">
                Live answered vs. unanswered query volume recorded in SQLite
              </p>
            </div>
            <Link
              to="/admin/analytics"
              className="text-xs font-semibold text-[#2467C8] hover:underline whitespace-nowrap"
            >
              Full Analytics
            </Link>
          </div>

          {data.dailyTrends.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center bg-[#F3F6FA] rounded-lg border border-slate-200/70 p-6">
              <MessageSquare className="w-8 h-8 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-[#142B4A]">No Student Queries Recorded Yet</p>
              <p className="text-xs text-[#5A6B82] mt-1 max-w-sm">
                Real analytics appear here as students ask questions in the AI Assistant.
              </p>
              <Link
                to="/assistant"
                className="mt-4 px-4 py-2 rounded-lg bg-[#2467C8] text-white text-xs font-semibold hover:bg-[#1d56a8] transition-colors"
              >
                Ask Test Question in Assistant
              </Link>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailyTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5A6B82' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5A6B82' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="answered" name="Answered" fill="#2467C8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="unanswered" name="Unanswered" fill="#D97706" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Notifications Panel */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#2467C8]" />
              Document &amp; System Alerts
            </h2>
            <span className="text-xs font-mono-data text-[#5A6B82]">
              {unreadNotifs} unread
            </span>
          </div>

          {data.notifications.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-[#5A6B82] py-8">
              No active notifications.
            </div>
          ) : (
            <div className="space-y-3 overflow-y-auto max-h-64 pr-1">
              {data.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-3 rounded-lg border text-xs ${
                    n.is_read === 0
                      ? 'bg-[#F3F6FA] border-slate-300'
                      : 'bg-white border-slate-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-[#142B4A]">{n.title}</span>
                    {n.is_read === 0 && (
                      <button
                        type="button"
                        onClick={() => markNotificationRead(n.id)}
                        className="p-1 rounded hover:bg-white text-[#2467C8] shrink-0"
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[#5A6B82] mt-1 leading-relaxed">{n.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. Frequently Asked Questions & 6. Knowledge Gap Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Frequently Asked Questions
            </h2>
            <Link
              to="/admin/queries"
              className="text-xs font-semibold text-[#2467C8] hover:underline"
            >
              View Query Log
            </Link>
          </div>
          {data.topFaqs.length === 0 ? (
            <p className="text-xs text-[#5A6B82] py-6">
              Frequent student questions will populate once queries are submitted.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.topFaqs.map((faq, idx) => (
                <div key={idx} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#202B3C] truncate">
                      {faq.question}
                    </div>
                    <div className="text-xs text-[#5A6B82] mt-0.5">
                      {faq.category} · {faq.answered ? 'Verified Answer' : 'Unanswered'}
                    </div>
                  </div>
                  <span className="text-xs font-mono-data font-semibold text-[#142B4A] shrink-0">
                    {faq.ask_count} asks
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Knowledge Gap Monitor
            </h2>
            <Link
              to="/admin/unanswered"
              className="text-xs font-semibold text-[#2467C8] hover:underline"
            >
              Manage Gaps
            </Link>
          </div>
          {data.openGaps.length === 0 ? (
            <div className="py-6 text-xs text-[#5A6B82]">
              Zero unresolved knowledge gaps. Questions lacking document evidence appear here.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.openGaps.map((gap) => (
                <div key={gap.id} className="py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#202B3C] truncate">
                      {gap.question}
                    </div>
                    <div className="text-xs text-[#D97706] mt-0.5 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {gap.category} · Asked {gap.occurrence_count}x
                      </span>
                    </div>
                  </div>
                  <Link
                    to="/admin/unanswered"
                    className="text-xs font-semibold text-[#2467C8] hover:underline shrink-0"
                  >
                    Resolve
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Recent Student Questions, 4. Recently Uploaded Documents, 5. Student Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
          <h2 className="font-display text-base font-bold text-[#142B4A] mb-4">
            Recent Student Questions
          </h2>
          {data.recentQueries.length === 0 ? (
            <p className="text-xs text-[#5A6B82] py-4">No recent questions recorded.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentQueries.slice(0, 5).map((q) => (
                <div key={q.id} className="py-2.5">
                  <div className="text-sm text-[#202B3C] line-clamp-1 font-medium">
                    {q.question}
                  </div>
                  <div className="text-xs text-[#5A6B82] mt-0.5 flex items-center gap-2">
                    <span className={q.answered ? 'text-[#16A34A]' : 'text-[#D97706]'}>
                      {q.answered ? 'Answered' : 'Fallback'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{q.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="uppercase">{q.language}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Recently Uploaded Documents
            </h2>
            <Link
              to="/admin/documents"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2467C8] hover:underline"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {data.recentDocuments.slice(0, 5).map((doc) => (
              <div key={doc.id} className="py-2.5">
                <div className="text-sm font-medium text-[#202B3C] truncate">{doc.title}</div>
                <div className="text-xs text-[#5A6B82] mt-0.5 flex items-center gap-2 tabular-nums">
                  <span>{doc.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>v{doc.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>{doc.page_count} pages</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Student Activity
            </h2>
            <Link
              to="/admin/students"
              className="text-xs font-semibold text-[#2467C8] hover:underline"
            >
              Details
            </Link>
          </div>
          {data.studentActivity.length === 0 ? (
            <p className="text-xs text-[#5A6B82] py-4">
              Department and semester query breakdowns appear as students use context filters.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.studentActivity.map((act, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-[#202B3C] truncate">{act.department}</div>
                    <div className="text-[#5A6B82] truncate">{act.semester}</div>
                  </div>
                  <span className="font-mono-data font-semibold text-[#142B4A] shrink-0">
                    {act.query_count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
