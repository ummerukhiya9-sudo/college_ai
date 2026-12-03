import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, FileUp, Lightbulb } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UnansweredQuestion } from '../types';

export function UnansweredPage() {
  const { authFetch } = useAuth();
  const [questions, setQuestions] = useState<UnansweredQuestion[]>([]);
  const [recommendations, setRecommendations] = useState<
    Array<{ category: string; open_count: number; total_asks: number }>
  >([]);
  const [filter, setFilter] = useState<'open' | 'resolved' | 'all'>('open');
  const [resolvingId, setResolvingId] = useState<number | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolutionCategory, setResolutionCategory] = useState('General');
  const [loading, setLoading] = useState(true);

  const loadGaps = async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/questions/unanswered');
      if (res.ok) {
        const data = await res.json();
        setQuestions(data.questions || []);
        setRecommendations(data.gapRecommendations || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadGaps();
  }, []);

  const handleResolve = async (id: number) => {
    const res = await authFetch(`/api/questions/${id}/resolve`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resolutionNote:
          resolutionNote.trim() || 'Added corresponding policy document to knowledge base.',
        category: resolutionCategory,
      }),
    });
    if (res.ok) {
      setResolvingId(null);
      setResolutionNote('');
      loadGaps();
    }
  };

  const filtered = questions.filter((q) => filter === 'all' || q.status === filter);

  return (
    <div className="space-y-6">
      {/* Knowledge Gap Intelligence Recommendations */}
      {recommendations.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Lightbulb className="w-4 h-4 text-[#2467C8]" />
            <h2 className="font-display text-sm font-bold text-[#142B4A]">
              Knowledge Gap Intelligence Recommendations
            </h2>
          </div>
          <p className="text-xs text-[#5A6B82] mb-4">
            Categories below contain recurring student questions where official documents lacked
            sufficient coverage.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {recommendations.map((rec) => (
              <div
                key={rec.category}
                className="p-4 rounded-lg bg-[#F3F6FA] border border-slate-200 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-bold text-[#142B4A]">{rec.category}</div>
                  <div className="text-[11px] text-[#5A6B82] mt-0.5 tabular-nums">
                    {rec.open_count} open topics · {rec.total_asks} total asks
                  </div>
                </div>
                <Link
                  to="/admin/documents"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-[#2467C8] hover:border-[#2467C8] whitespace-nowrap"
                >
                  <FileUp className="w-3 h-3" />
                  Add Doc
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unanswered Questions Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Unanswered Questions Queue
            </h2>
            <p className="text-xs text-[#5A6B82] mt-0.5">
              Every question where CampusConnect AI refused to guess is logged here for registrar
              follow-up.
            </p>
          </div>

          <div className="inline-flex p-1 bg-[#F3F6FA] border border-slate-200 rounded-lg">
            {(['open', 'resolved', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilter(status)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors ${
                  filter === status
                    ? 'bg-[#2467C8] text-white'
                    : 'text-[#5A6B82] hover:text-[#142B4A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-[#5A6B82]">Loading queue...</div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#5A6B82]">
            No {filter === 'all' ? '' : filter} unanswered questions recorded.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <div key={item.id} className="py-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-[#142B4A]">{item.question}</div>
                    <div className="text-xs text-[#5A6B82] flex flex-wrap items-center gap-2 tabular-nums">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="uppercase">{item.language}</span>
                      <span aria-hidden="true">·</span>
                      <span>Asked {item.occurrence_count}x</span>
                      {item.department_filter && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Dept: {item.department_filter}</span>
                        </>
                      )}
                    </div>
                    {item.status === 'resolved' && item.resolution_note && (
                      <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                        <strong>Resolved by {item.resolved_by || 'Admin'}:</strong>{' '}
                        {item.resolution_note}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {item.status === 'open' ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#D97706]">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Open
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setResolvingId(item.id);
                            setResolutionCategory(item.category);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                        >
                          Mark Resolved
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Resolved
                      </span>
                    )}
                  </div>
                </div>

                {resolvingId === item.id && (
                  <div className="mt-3 p-4 rounded-lg bg-[#F3F6FA] border border-slate-200 space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-[#202B3C] mb-1">
                          Resolution Note
                        </label>
                        <input
                          type="text"
                          value={resolutionNote}
                          onChange={(e) => setResolutionNote(e.target.value)}
                          placeholder="e.g., Uploaded updated Hostel & Transport Circular 2026–27"
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#202B3C] mb-1">
                          Category
                        </label>
                        <input
                          type="text"
                          value={resolutionCategory}
                          onChange={(e) => setResolutionCategory(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolve(item.id)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#16A34A] text-white text-xs font-semibold"
                      >
                        Confirm Resolution
                      </button>
                      <button
                        type="button"
                        onClick={() => setResolvingId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-[#5A6B82]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
