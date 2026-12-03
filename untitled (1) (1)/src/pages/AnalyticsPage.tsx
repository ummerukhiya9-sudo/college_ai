import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface AnalyticsPayload {
  totals: {
    total: number;
    answered: number;
    unanswered: number;
    avgResponseTimeMs: number;
  };
  dailyTrends: Array<{ day: string; total: number; answered: number; unanswered: number }>;
  topCategories: Array<{ category: string; count: number }>;
  topQuestions: Array<{ question: string; category: string; count: number; answered: number }>;
  languageBreakdown: Array<{ language: string; count: number }>;
  feedbackSummary: { positive: number | null; negative: number | null; total: number };
  recentFeedback: Array<{
    id: number;
    rating: 'up' | 'down';
    comment: string | null;
    question: string;
    category: string;
    created_at: string;
  }>;
  documentUsage: Array<{ documentId: number; documentName: string; citations: number }>;
}

export function AnalyticsPage() {
  const { authFetch } = useAuth();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    authFetch(`/api/analytics?days=${days}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => setData(json))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading || !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-[#5A6B82]">
        Loading real-time RAG analytics...
      </div>
    );
  }

  const ratioData = [
    { name: 'Answered with Citations', value: data.totals.answered, color: '#2467C8' },
    { name: 'Unanswered Fallback', value: data.totals.unanswered, color: '#D97706' },
  ];

  const posCount = data.feedbackSummary?.positive ?? 0;
  const negCount = data.feedbackSummary?.negative ?? 0;

  return (
    <div className="space-y-6">
      {/* Header Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#142B4A]">
            Query Trends, Citation Usage &amp; User Feedback
          </h2>
          <p className="text-xs text-[#5A6B82] mt-0.5">
            All metrics reflect live student queries and document citations logged in SQLite.
          </p>
        </div>

        <div className="inline-flex p-1 bg-[#F3F6FA] border border-slate-200 rounded-lg">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                days === d ? 'bg-[#2467C8] text-white' : 'text-[#5A6B82] hover:text-[#142B4A]'
              }`}
            >
              Last {d} Days
            </button>
          ))}
        </div>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-[#5A6B82]">Total Questions ({days}d)</div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
            {data.totals.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-[#5A6B82]">Grounded Answer Rate</div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#2467C8] tabular-nums">
            {data.totals.total > 0
              ? `${Math.round((data.totals.answered / data.totals.total) * 100)}%`
              : '0%'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-[#5A6B82]">Positive Feedback</div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#16A34A] tabular-nums">
            {posCount} / {posCount + negCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-[#5A6B82]">Avg Retrieval + Gen Time</div>
          <div className="mt-1.5 font-display text-2xl font-bold text-[#142B4A] tabular-nums">
            {data.totals.avgResponseTimeMs} ms
          </div>
        </div>
      </div>

      {/* Daily Trend & Answered vs Unanswered */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Daily Query Volume Trend
          </h3>
          {data.dailyTrends.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#5A6B82] bg-[#F3F6FA] rounded-lg">
              No queries recorded in this timeframe yet.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.dailyTrends} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#5A6B82' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#5A6B82' }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="answered"
                    name="Answered"
                    stroke="#2467C8"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="unanswered"
                    name="Unanswered"
                    stroke="#D97706"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Answered vs. Unanswered
          </h3>
          {data.totals.total === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[#5A6B82] bg-[#F3F6FA] rounded-lg">
              Waiting for student queries.
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center">
              <ResponsiveContainer width="100%" height="82%">
                <PieChart>
                  <Pie
                    data={ratioData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {ratioData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 text-xs text-[#5A6B82]">
                <span className="tabular-nums">Answered: {data.totals.answered}</span>
                <span>·</span>
                <span className="tabular-nums">Unanswered: {data.totals.unanswered}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Category Distribution & Document Citation Usage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Most Searched Categories
          </h3>
          {data.topCategories.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#5A6B82]">
              No category data yet.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topCategories} layout="vertical" margin={{ left: 20, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#5A6B82' }} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={130}
                    tick={{ fontSize: 11, fill: '#202B3C' }}
                  />
                  <Tooltip />
                  <Bar dataKey="count" name="Queries" fill="#55B8AE" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Document Citation Usage
          </h3>
          {data.documentUsage.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[#5A6B82]">
              Document citation counts appear once queries retrieve evidence.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.documentUsage.map((doc) => (
                <div key={doc.documentId} className="py-2.5 flex items-center justify-between gap-4 text-xs">
                  <span className="font-medium text-[#202B3C] truncate">{doc.documentName}</span>
                  <span className="font-mono-data font-semibold text-[#2467C8] shrink-0">
                    {doc.citations} citations
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Questions & Recent User Feedback */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Most Frequently Asked Questions
          </h3>
          {data.topQuestions.length === 0 ? (
            <p className="text-xs text-[#5A6B82]">No questions logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.topQuestions.map((q, i) => (
                <div key={i} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="font-medium text-[#202B3C]">{q.question}</div>
                    <div className="text-[#5A6B82] mt-0.5">{q.category}</div>
                  </div>
                  <span className="font-mono-data font-semibold text-[#142B4A] shrink-0">
                    {q.count}x
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-display text-sm font-bold text-[#142B4A] mb-4">
            Student Feedback Log
          </h3>
          {data.recentFeedback.length === 0 ? (
            <p className="text-xs text-[#5A6B82]">No student feedback submitted yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {data.recentFeedback.map((fb) => (
                <div key={fb.id} className="py-2.5 flex items-start gap-2.5">
                  {fb.rating === 'up' ? (
                    <ThumbsUp className="w-4 h-4 text-[#16A34A] mt-0.5 shrink-0" />
                  ) : (
                    <ThumbsDown className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="font-medium text-[#202B3C] truncate">{fb.question}</div>
                    {fb.comment && (
                      <div className="text-[#5A6B82] mt-0.5">&ldquo;{fb.comment}&rdquo;</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
