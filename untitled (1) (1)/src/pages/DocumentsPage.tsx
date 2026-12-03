import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Search,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Department, DocumentRecord } from '../types';

const CATEGORIES = [
  'All',
  'Admission Prospectus',
  'Examination Rules',
  'Fee Structure',
  'Placement Brochure',
  'Academic Calendar',
  'College Circulars',
  'Scholarship Information',
];

const SAMPLE_FILES = [
  'Admission_Prospectus_2026_27.pdf',
  'Examination_Regulations_Handbook.pdf',
  'Fee_Structure_2026_27.pdf',
  'Placement_Cell_Policy_Brochure.pdf',
  'Academic_Calendar_2026_27.pdf',
  'Scholarship_Financial_Aid_Circular.pdf',
];

export function DocumentsPage() {
  const { authFetch } = useAuth();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');

  // Upload state
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Admission Prospectus');
  const [departmentId, setDepartmentId] = useState('');
  const [version, setVersion] = useState('1.0');
  const [effectiveDate, setEffectiveDate] = useState('2026-08-01');
  const [replaceDocId, setReplaceDocId] = useState('');
  const [activateImmediately, setActivateImmediately] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [docsRes, deptsRes] = await Promise.all([
        authFetch('/api/documents'),
        fetch('/api/departments'),
      ]);
      if (docsRes.ok) {
        const d = await docsRes.json();
        setDocuments(d.documents || []);
      }
      if (deptsRes.ok) {
        const dp = await deptsRes.json();
        setDepartments(dp.departments || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadStatus({ type: 'error', message: 'Select a PDF, TXT, or MD file first.' });
      return;
    }

    setUploading(true);
    setUploadStatus(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title.trim() || file.name.replace(/\.[^.]+$/, ''));
    formData.append('category', category);
    formData.append('version', version.trim() || '1.0');
    formData.append('effectiveDate', effectiveDate);
    formData.append('activateImmediately', String(activateImmediately));
    if (departmentId) formData.append('departmentId', departmentId);
    if (replaceDocId) formData.append('replaceDocumentId', replaceDocId);

    try {
      const res = await authFetch('/api/documents/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setUploadStatus({ type: 'error', message: data.error || 'Document upload failed.' });
        loadData();
      } else {
        setUploadStatus({
          type: data.conflictDetected ? 'warning' : 'success',
          message: data.conflictDetected
            ? `Uploaded and indexed (${data.chunkCount} chunks). Policy conflict flagged: ${data.conflictDetails}`
            : `Uploaded and indexed cleanly (${data.chunkCount} chunks). Ready for retrieval.`,
        });
        setFile(null);
        setTitle('');
        setReplaceDocId('');
        loadData();
      }
    } catch {
      setUploadStatus({ type: 'error', message: 'Network error while uploading document.' });
    } finally {
      setUploading(false);
    }
  };

  const toggleActivePolicy = async (doc: DocumentRecord) => {
    const nextState = doc.is_active_policy === 1 ? false : true;
    const res = await authFetch(`/api/documents/${doc.id}/active`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActivePolicy: nextState }),
    });
    if (res.ok) {
      setDocuments((prev) =>
        prev.map((d) => (d.id === doc.id ? { ...d, is_active_policy: nextState ? 1 : 0 } : d))
      );
    }
  };

  const deleteDocument = async (id: number, docTitle: string) => {
    const res = await authFetch(`/api/documents/${id}`, { method: 'DELETE' });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setUploadStatus({ type: 'success', message: `Deleted "${docTitle}" from knowledge base.` });
    }
  };

  const filteredDocs = documents.filter((d) => {
    const matchesCat = categoryFilter === 'All' || d.category === categoryFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      d.title.toLowerCase().includes(q) ||
      d.filename.toLowerCase().includes(q) ||
      d.category.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Upload Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Upload Institutional Document (PDF / TXT / MD)
            </h2>
            <p className="text-xs text-[#5A6B82] mt-0.5">
              Files are validated, parsed page-by-page, checked for duplicate SHA-256 hashes,
              chunked, embedded, and scanned for policy conflicts.
            </p>
          </div>
          <span className="text-xs font-mono-data text-[#5A6B82]">Max 15 MB per file</span>
        </div>

        {uploadStatus && (
          <div
            className={`mb-5 p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
              uploadStatus.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : uploadStatus.type === 'warning'
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {uploadStatus.type === 'error' ? (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : uploadStatus.type === 'warning' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>{uploadStatus.message}</span>
          </div>
        )}

        <form onSubmit={handleUpload} className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              Document File
            </label>
            <input
              type="file"
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              onChange={(e) => {
                const chosen = e.target.files?.[0] ?? null;
                setFile(chosen);
                if (chosen && !title) {
                  setTitle(chosen.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
                }
              }}
              className="w-full text-xs text-[#5A6B82] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border file:border-slate-200 file:text-xs file:font-semibold file:bg-[#F3F6FA] file:text-[#142B4A] hover:file:bg-slate-200"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              Document Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., B.Tech Examination Regulations 2026–27"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2467C8]"
            >
              {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              Department (Optional)
            </label>
            <select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2467C8]"
            >
              <option value="">Institute-Wide</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.code} — {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">Version</label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="2026.1"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              Effective Date
            </label>
            <input
              type="date"
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8]"
            />
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#202B3C] mb-1.5">
              Replace Outdated Document (Optional)
            </label>
            <select
              value={replaceDocId}
              onChange={(e) => setReplaceDocId(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2467C8]"
            >
              <option value="">New standalone document</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  Replace: {d.title} (v{d.version})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-[#202B3C] cursor-pointer">
              <input
                type="checkbox"
                checked={activateImmediately}
                onChange={(e) => setActivateImmediately(e.target.checked)}
                className="rounded border-slate-300 text-[#2467C8]"
              />
              <span>
                Confirm as currently valid active policy for AI retrieval (uncheck to stage for
                review first)
              </span>
            </label>

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2467C8] hover:bg-[#1d56a8] text-white text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <UploadCloud className="w-4 h-4" />
              {uploading ? 'Extracting & Embedding...' : 'Upload & Index Document'}
            </button>
          </div>
        </form>
      </div>

      {/* Document Registry Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-[#142B4A]">
              Indexed Document Registry
            </h2>
            <p className="text-xs text-[#5A6B82] mt-0.5 tabular-nums">
              {filteredDocs.length} of {documents.length} documents shown
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5A6B82] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or filename..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#2467C8] w-56"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#2467C8]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-[#5A6B82]">Loading documents...</div>
        ) : filteredDocs.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#5A6B82]">
            No documents match your filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-semibold text-[#5A6B82]">
                  <th className="py-2.5 pr-4">Document</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Version &amp; Effective</th>
                  <th className="py-2.5 px-3 text-right">Pages / Chunks</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Policy Validity</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDocs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-[#F3F6FA]/60">
                    <td className="py-3 pr-4">
                      <div className="flex items-start gap-2.5">
                        <FileText className="w-4 h-4 text-[#2467C8] mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-[#142B4A] truncate max-w-[260px]">
                            {doc.title}
                          </div>
                          <div className="text-[11px] text-[#5A6B82] truncate max-w-[260px]">
                            {doc.filename} · {Math.max(1, Math.round(doc.file_size / 1024))} KB
                          </div>
                          {doc.error_message && (
                            <div className="text-[11px] text-red-600 mt-0.5">
                              Error: {doc.error_message}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#202B3C] whitespace-nowrap">
                      {doc.category}
                    </td>
                    <td className="py-3 px-3 text-[#5A6B82] tabular-nums whitespace-nowrap">
                      <div>v{doc.version}</div>
                      <div className="text-[11px]">{doc.effective_date || 'Unspecified'}</div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-data text-[#202B3C] whitespace-nowrap">
                      {doc.page_count}p / {doc.chunk_count}c
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {doc.status === 'indexed' ? (
                        <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Indexed
                        </span>
                      ) : doc.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                          <XCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      ) : (
                        <span className="text-[#D97706] font-medium">Processing</span>
                      )}
                      {doc.has_conflict === 1 && (
                        <div className="text-[11px] text-amber-700 flex items-center gap-1 mt-0.5">
                          <AlertTriangle className="w-3 h-3" />
                          Conflict flagged
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={doc.status !== 'indexed'}
                        onClick={() => toggleActivePolicy(doc)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition-colors disabled:opacity-40 ${
                          doc.is_active_policy === 1
                            ? 'bg-[#2467C8]/10 border-[#2467C8]/40 text-[#2467C8]'
                            : 'bg-slate-100 border-slate-200 text-[#5A6B82] hover:text-[#142B4A]'
                        }`}
                      >
                        {doc.is_active_policy === 1 ? 'Active Policy' : 'Archived / Draft'}
                      </button>
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <Link
                          to={`/admin/explorer?doc=${doc.id}`}
                          className="p-1.5 rounded-md border border-slate-200 text-[#5A6B82] hover:text-[#2467C8] hover:border-[#2467C8]"
                          title="Inspect pages and versions"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteDocument(doc.id, doc.title)}
                          className="p-1.5 rounded-md border border-slate-200 text-[#5A6B82] hover:text-red-600 hover:border-red-300"
                          title="Delete document"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Downloadable Official Sample PDFs for Testing */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <h3 className="font-display text-sm font-bold text-[#142B4A] mb-1">
          Sample Institutional PDFs (Available for Inspection &amp; Demo Testing)
        </h3>
        <p className="text-xs text-[#5A6B82] mb-4">
          Download any of the seeded official university PDFs to verify page numbers and exact
          citations against the AI Assistant responses.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SAMPLE_FILES.map((fn) => (
            <a
              key={fn}
              href={`/api/sample-docs/${encodeURIComponent(fn)}`}
              className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-slate-200 hover:border-[#2467C8] hover:bg-[#F3F6FA] text-xs font-medium text-[#202B3C] transition-colors"
            >
              <span className="truncate">{fn}</span>
              <Download className="w-3.5 h-3.5 text-[#2467C8] shrink-0" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}
