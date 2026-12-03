import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  History,
  Search,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { DocumentPage, DocumentRecord, DocumentVersion } from '../types';

export function DocumentExplorerPage() {
  const { authFetch } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<{
    document: DocumentRecord;
    pages: DocumentPage[];
    versions: DocumentVersion[];
  } | null>(null);
  const [activePageNum, setActivePageNum] = useState(1);
  const [docSearch, setDocSearch] = useState('');
  const [textSearch, setTextSearch] = useState('');
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    authFetch('/api/documents')
      .then((r) => (r.ok ? r.json() : { documents: [] }))
      .then((data) => {
        const list = (data.documents || []) as DocumentRecord[];
        setDocuments(list);
        const paramId = Number(searchParams.get('doc'));
        if (paramId && list.some((d) => d.id === paramId)) {
          setSelectedId(paramId);
        } else if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setLoadingDetail(true);
    authFetch(`/api/documents/${selectedId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setDetail(data);
          setActivePageNum(1);
        }
      })
      .finally(() => setLoadingDetail(false));
  }, [selectedId]);

  const confirmActivePolicy = async (doc: DocumentRecord, active: boolean) => {
    const res = await authFetch(`/api/documents/${doc.id}/active`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActivePolicy: active }),
    });
    if (res.ok) {
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, is_active_policy: active ? 1 : 0 } : d))
      );
      if (detail && detail.document.id === doc.id) {
        setDetail({
          ...detail,
          document: { ...detail.document, is_active_policy: active ? 1 : 0 },
        });
      }
    }
  };

  const filteredDocs = documents.filter((d) => {
    const q = docSearch.trim().toLowerCase();
    return (
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q) ||
      d.filename.toLowerCase().includes(q)
    );
  });

  const currentPage =
    detail?.pages.find((p) => p.page_number === activePageNum) ?? detail?.pages[0] ?? null;

  const matchingPages =
    textSearch.trim().length >= 2 && detail
      ? detail.pages.filter((p) =>
          p.text_content.toLowerCase().includes(textSearch.trim().toLowerCase())
        )
      : [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Document List */}
      <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col max-h-[calc(100vh-140px)]">
        <h2 className="font-display text-base font-bold text-[#142B4A] mb-3">
          Knowledge Base Documents
        </h2>
        <div className="relative mb-4">
          <Search className="w-3.5 h-3.5 text-[#5A6B82] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={docSearch}
            onChange={(e) => setDocSearch(e.target.value)}
            placeholder="Filter documents..."
            className="w-full pl-8 pr-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
          />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredDocs.map((doc) => {
            const isSelected = doc.id === selectedId;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  setSelectedId(doc.id);
                  setSearchParams({ doc: String(doc.id) });
                }}
                className={`w-full text-left py-3 px-3 rounded-lg transition-colors ${
                  isSelected ? 'bg-[#2467C8]/10' : 'hover:bg-[#F3F6FA]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isSelected ? 'text-[#2467C8]' : 'text-[#142B4A]'
                    }`}
                  >
                    {doc.title}
                  </span>
                  {doc.has_conflict === 1 && (
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                </div>
                <div className="text-[11px] text-[#5A6B82] mt-1 flex flex-wrap items-center gap-1.5">
                  <span>{doc.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>v{doc.version}</span>
                  <span aria-hidden="true">·</span>
                  <span className={doc.is_active_policy === 1 ? 'text-[#16A34A]' : 'text-[#5A6B82]'}>
                    {doc.is_active_policy === 1 ? 'Active' : 'Archived'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Document Metadata, Version Conflicts & Extracted Page Text */}
      <div className="lg:col-span-8 space-y-6">
        {loadingDetail || !detail ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-[#5A6B82]">
            {loadingDetail ? 'Loading extracted document pages...' : 'Select a document to inspect.'}
          </div>
        ) : (
          <>
            {/* Metadata & Policy Validity Controls */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#2467C8] mb-1">
                    {detail.document.category} · {detail.document.department_name || 'Institute-Wide'}
                  </div>
                  <h2 className="font-display text-xl font-bold text-[#142B4A]">
                    {detail.document.title}
                  </h2>
                  <div className="text-xs text-[#5A6B82] mt-1.5 flex flex-wrap items-center gap-2 tabular-nums">
                    <span>File: {detail.document.filename}</span>
                    <span aria-hidden="true">·</span>
                    <span>Version {detail.document.version}</span>
                    <span aria-hidden="true">·</span>
                    <span>Effective: {detail.document.effective_date || 'N/A'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{detail.document.page_count} Pages</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      confirmActivePolicy(detail.document, detail.document.is_active_policy !== 1)
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                      detail.document.is_active_policy === 1
                        ? 'bg-[#16A34A]/10 border-[#16A34A]/30 text-[#16A34A]'
                        : 'bg-[#2467C8] border-[#2467C8] text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {detail.document.is_active_policy === 1
                      ? 'Confirmed Active Policy'
                      : 'Confirm as Valid Policy'}
                  </button>
                </div>
              </div>

              {/* Version History & Conflict Intelligence */}
              {detail.versions.length > 0 && (
                <div className="mt-5 pt-5 border-t border-slate-100 space-y-2.5">
                  <div className="text-xs font-semibold text-[#142B4A] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#2467C8]" />
                    Version &amp; Policy Conflict Analysis
                  </div>
                  {detail.versions.map((v) => (
                    <div
                      key={v.id}
                      className={`p-3.5 rounded-lg border text-xs ${
                        v.conflict_detected === 1
                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                          : 'bg-[#F3F6FA] border-slate-200 text-[#202B3C]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold mb-1">
                        <span>
                          Version {v.version_label} · Effective {v.effective_date || 'Unspecified'}
                        </span>
                        <span>
                          {v.conflict_detected === 1 ? 'Conflict / Policy Change Flagged' : 'Clean'}
                        </span>
                      </div>
                      <p className="text-[#5A6B82]">{v.change_summary}</p>
                      {v.conflict_details && (
                        <p className="mt-1.5 font-medium text-amber-900">
                          Conflict Details: {v.conflict_details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Extracted Text & Page Navigator */}
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#2467C8]" />
                  <h3 className="font-display text-sm font-bold text-[#142B4A]">
                    Extracted Page Content
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#5A6B82] absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={textSearch}
                      onChange={(e) => setTextSearch(e.target.value)}
                      placeholder="Find text inside document..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8] w-52"
                    />
                  </div>

                  <div className="inline-flex items-center gap-1 border border-slate-200 rounded-lg p-0.5 bg-[#F3F6FA]">
                    <button
                      type="button"
                      disabled={activePageNum <= 1}
                      onClick={() => setActivePageNum((p) => Math.max(1, p - 1))}
                      className="p-1 rounded hover:bg-white disabled:opacity-40"
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-2 text-xs font-mono-data text-[#142B4A]">
                      Page {activePageNum} / {detail.pages.length || 1}
                    </span>
                    <button
                      type="button"
                      disabled={activePageNum >= detail.pages.length}
                      onClick={() =>
                        setActivePageNum((p) => Math.min(detail.pages.length, p + 1))
                      }
                      className="p-1 rounded hover:bg-white disabled:opacity-40"
                      aria-label="Next page"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {matchingPages.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-[#5A6B82]">Matches on pages:</span>
                  {matchingPages.map((mp) => (
                    <button
                      key={mp.page_number}
                      type="button"
                      onClick={() => setActivePageNum(mp.page_number)}
                      className={`px-2 py-0.5 rounded border font-mono-data ${
                        mp.page_number === activePageNum
                          ? 'bg-[#2467C8] text-white border-[#2467C8]'
                          : 'bg-white text-[#2467C8] border-slate-200'
                      }`}
                    >
                      p.{mp.page_number}
                    </button>
                  ))}
                </div>
              )}

              <div className="p-5 rounded-lg bg-[#F3F6FA] border border-slate-200 text-xs sm:text-sm text-[#202B3C] leading-relaxed whitespace-pre-wrap min-h-[260px]">
                {currentPage
                  ? currentPage.text_content
                  : 'No extracted page text available for this document.'}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
