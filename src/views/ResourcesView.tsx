import React, { useEffect, useState } from 'react';
import { Download, FileText, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { api } from '../services/api';
import type { AppView, AuthUser, ResourceItem } from '../types';

interface ResourcesViewProps {
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
}

const CATEGORIES = ['PYQ', 'Notes', 'Lab Manual', 'Cheat Sheet', 'Slides', 'Project Report'] as const;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ResourcesView({ user, onNavigate }: ResourcesViewProps) {
  const [items, setItems] = useState<ResourceItem[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('');
  const [semester, setSemester] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [selectedResource, setSelectedResource] = useState<ResourceItem | null>(null);

  // Upload form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploadSubject, setUploadSubject] = useState('Operating Systems');
  const [uploadSemester, setUploadSemester] = useState(5);
  const [uploadCategory, setUploadCategory] = useState<string>('PYQ');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const loadResources = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getResources({ search, subject, category, semester, page });
      setItems(res.items);
      setTotal(res.total);
      setSubjects(res.subjects);
    } catch (err: any) {
      setError(err?.message || 'Failed to load resources.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadResources();
    }, 220);
    return () => clearTimeout(timer);
  }, [page, subject, category, semester, search]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadResources();
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setUploadError('Please select a file to upload.');
      return;
    }
    setUploading(true);
    setUploadError('');
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('description', description);
      fd.append('subject', uploadSubject);
      fd.append('semester', String(uploadSemester));
      fd.append('category', uploadCategory);
      fd.append('file', file);
      await api.uploadResource(fd);
      setUploadOpen(false);
      setTitle('');
      setDescription('');
      setFile(null);
      loadResources();
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDownload = (item: ResourceItem) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    window.location.href = `/api/resources/${item.id}/download`;
    setItems((prev) =>
      prev.map((r) => (r.id === item.id ? { ...r, downloadCount: r.downloadCount + 1 } : r))
    );
  };

  const handleArchive = async (id: number) => {
    try {
      await api.archiveResource(id);
      setSelectedResource(null);
      loadResources();
    } catch (err: any) {
      setError(err?.message || 'Could not archive resource.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Academic Archive</p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">
            Previous-Year Papers &amp; Study Repository
          </h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            Search verified course materials by subject, semester, or document type.
          </p>
        </div>

        {user ? (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D94E28] text-[#FAF8F4] text-sm font-semibold hover:bg-[#B83A18] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Resource</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Sign In to Download &amp; Upload</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#5E5C54] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject, topic..."
            className="w-full pl-10 pr-3.5 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm text-[#171916]"
          />
        </div>

        <select
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm text-[#171916]"
          aria-label="Filter by subject"
        >
          <option value="">All Subjects</option>
          {subjects.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={semester}
          onChange={(e) => {
            setSemester(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm text-[#171916]"
          aria-label="Filter by semester"
        >
          <option value="">All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2.5 bg-[#FAF8F4] border border-[#DDD6C8] text-sm text-[#171916]"
          aria-label="Filter by category"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </form>

      {(search || subject || category || semester) && (
        <div className="flex justify-end -mt-3">
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSubject('');
              setCategory('');
              setSemester('');
              setPage(1);
            }}
            className="text-xs font-semibold text-[#B83A18] hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        </div>
      )}

      {error && (
        <div className="p-4 border border-[#D94E28] bg-[#D94E28]/10 text-sm text-[#B83A18]">{error}</div>
      )}

      {/* Resource Table / List */}
      <div className="border border-[#DDD6C8] bg-[#FAF8F4] divide-y divide-[#DDD6C8]">
        {loading ? (
          <div className="p-8 text-sm text-[#5E5C54]">Loading academic repository...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="font-display text-lg font-semibold text-[#171916]">No matching resources found</p>
            <p className="text-sm text-[#5E5C54]">Try clearing a filter or upload a new study guide.</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[#F6F3EC]/70 transition-colors">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#5E5C54]">
                  <span className="text-[#B83A18] font-semibold">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.subject}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Sem {item.semester}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatBytes(item.fileSize)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedResource(item)}
                  className="text-left font-display text-lg font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                >
                  {item.title}
                </button>
                <p className="text-sm text-[#5E5C54] line-clamp-2">{item.description}</p>
                <p className="text-xs text-[#5E5C54]">
                  Uploaded by {item.uploaderName} · {item.createdAt.slice(0, 10)} ·{' '}
                  <span className="font-mono tabular-nums">{item.downloadCount} downloads</span>
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedResource(item)}
                  className="px-3.5 py-2 text-xs font-semibold border border-[#DDD6C8] bg-[#F6F3EC] text-[#171916] hover:border-[#171916] cursor-pointer whitespace-nowrap"
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(item)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#171916] text-[#F6F3EC] hover:bg-[#D94E28] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{user ? 'Download' : 'Sign In to Download'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      {total > 12 && (
        <div className="flex items-center justify-between text-xs text-[#5E5C54]">
          <span className="tabular-nums">
            Showing page {page} ({total} resources)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 py-1.5 border border-[#DDD6C8] bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page * 12 >= total}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 border border-[#DDD6C8] bg-[#FAF8F4] disabled:opacity-50 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Resource Detail Modal */}
      {selectedResource && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-xl w-full p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-[#B83A18]">
                  {selectedResource.category} · Semester {selectedResource.semester}
                </p>
                <h3 className="font-display text-xl font-bold text-[#171916] mt-1">
                  {selectedResource.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedResource(null)}
                className="p-1 text-[#5E5C54] hover:text-[#171916] cursor-pointer"
                aria-label="Close resource details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-[#5E5C54] leading-relaxed">{selectedResource.description}</p>

            <dl className="grid grid-cols-2 gap-3 text-xs border-y border-[#DDD6C8] py-4">
              <div>
                <dt className="text-[#5E5C54]">Subject</dt>
                <dd className="font-semibold text-[#171916] mt-0.5">{selectedResource.subject}</dd>
              </div>
              <div>
                <dt className="text-[#5E5C54]">Filename</dt>
                <dd className="font-mono text-[#171916] mt-0.5 truncate">{selectedResource.fileName}</dd>
              </div>
              <div>
                <dt className="text-[#5E5C54]">File Size</dt>
                <dd className="font-mono text-[#171916] mt-0.5 tabular-nums">{formatBytes(selectedResource.fileSize)}</dd>
              </div>
              <div>
                <dt className="text-[#5E5C54]">Uploaded By</dt>
                <dd className="font-semibold text-[#171916] mt-0.5">{selectedResource.uploaderName}</dd>
              </div>
            </dl>

            <div className="flex items-center justify-between gap-3">
              {user && (user.role === 'ADMIN' || user.id === selectedResource.uploadedBy) ? (
                <button
                  type="button"
                  onClick={() => handleArchive(selectedResource.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#B83A18] border border-[#D94E28] hover:bg-[#D94E28]/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Archive Resource</span>
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => handleDownload(selectedResource)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#171916] text-[#F6F3EC] text-xs font-semibold hover:bg-[#D94E28] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{user ? 'Download File' : 'Sign In to Download'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D94E28]" />
                <h3 className="font-display text-lg font-bold text-[#171916]">Upload Academic Resource</h3>
              </div>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {uploadError && (
              <div className="p-3 border border-[#D94E28] bg-[#D94E28]/10 text-xs text-[#B83A18]">{uploadError}</div>
            )}

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Computer Networks Mid-Sem PYQ 2025"
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={uploadSubject}
                    onChange={(e) => setUploadSubject(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                    Semester
                  </label>
                  <select
                    value={uploadSemester}
                    onChange={(e) => setUploadSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                      <option key={s} value={s}>
                        Sem {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                    Category
                  </label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Topics covered, exam year, or notes context..."
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                  Attachment (PDF, DOCX, PPTX, MD, TXT, ZIP, PNG/JPG up to 10MB)
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.zip,.png,.jpg,.jpeg"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-[#5E5C54] file:mr-3 file:py-2 file:px-3 file:border-0 file:bg-[#171916] file:text-[#F6F3EC] file:text-xs file:font-semibold"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD6C8] text-[#171916] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#D94E28] text-[#FAF8F4] text-xs font-semibold hover:bg-[#B83A18] disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Uploading...' : 'Publish Resource'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
