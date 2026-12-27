import React, { useEffect, useState } from 'react';
import { Archive, Pin, Plus, Search, X } from 'lucide-react';
import { api } from '../services/api';
import type { AuthUser, NoticeItem } from '../types';

const NOTICE_CATEGORIES = ['Announcement', 'Exam & Academic', 'Hackathon', 'Workshop', 'Club Operations'] as const;

export function NoticesView({ user }: { user: AuthUser | null }) {
  const [items, setItems] = useState<NoticeItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Admin modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [formCategory, setFormCategory] = useState<string>('Announcement');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'MEMBERS'>('PUBLIC');
  const [isPinned, setIsPinned] = useState(false);

  const loadNotices = async () => {
    setLoading(true);
    try {
      const res = await api.getNotices({ search, category });
      setItems(res.items);
    } catch (err: any) {
      setError(err?.message || 'Failed to load notices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadNotices();
    }, 220);
    return () => clearTimeout(timer);
  }, [category, search]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.updateNotice(editingId, {
          title,
          content,
          category: formCategory,
          visibility,
          isPinned,
          status: 'PUBLISHED',
        });
      } else {
        await api.createNotice({
          title,
          content,
          category: formCategory,
          visibility,
          isPinned,
        });
      }
      setModalOpen(false);
      setEditingId(null);
      setTitle('');
      setContent('');
      loadNotices();
    } catch (err: any) {
      setError(err?.message || 'Could not save notice.');
    }
  };

  const handleArchive = async (id: number) => {
    await api.archiveNotice(id);
    loadNotices();
  };

  const openEdit = (n: NoticeItem) => {
    setEditingId(n.id);
    setTitle(n.title);
    setContent(n.content);
    setFormCategory(n.category);
    setVisibility(n.visibility);
    setIsPinned(n.isPinned);
    setModalOpen(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#DDD6C8] pb-5">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-[#B83A18]">Official Bulletins</p>
          <h2 className="font-display text-2xl md:text-3xl font-bold text-[#171916]">Notice Board</h2>
          <p className="text-sm text-[#5E5C54] mt-1">
            Club operational updates, exam archive additions, and hackathon dispatches.
          </p>
        </div>

        {user?.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setTitle('');
              setContent('');
              setIsPinned(false);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#171916] text-[#F6F3EC] text-sm font-semibold hover:bg-[#D94E28] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Publish Notice</span>
          </button>
        )}
      </div>

      {/* Search & Category Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              category === ''
                ? 'bg-[#171916] text-[#F6F3EC]'
                : 'bg-[#EFEAE0] text-[#5E5C54] hover:text-[#171916]'
            }`}
          >
            All Notices
          </button>
          {NOTICE_CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                category === c
                  ? 'bg-[#171916] text-[#F6F3EC]'
                  : 'bg-[#EFEAE0] text-[#5E5C54] hover:text-[#171916]'
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadNotices();
          }}
          className="relative w-full md:w-72"
        >
          <Search className="w-4 h-4 text-[#5E5C54] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notices..."
            className="w-full pl-9 pr-3 py-2 bg-[#FAF8F4] border border-[#DDD6C8] text-sm"
          />
        </form>
      </div>

      {error && <div className="p-3 border border-[#D94E28] text-sm text-[#B83A18]">{error}</div>}

      <div className="space-y-4">
        {loading ? (
          <div className="p-8 border border-[#DDD6C8] bg-[#FAF8F4] text-sm text-[#5E5C54]">Loading notices...</div>
        ) : items.length === 0 ? (
          <div className="p-10 border border-[#DDD6C8] bg-[#FAF8F4] text-center text-sm text-[#5E5C54]">
            No notices match your current filter.
          </div>
        ) : (
          items.map((n) => (
            <article
              key={n.id}
              className={`p-6 border editorial-card-hover space-y-3 ${
                n.isPinned
                  ? 'border-[#171916] bg-[#FAF8F4] shadow-sm'
                  : 'border-[#DDD6C8] bg-[#FAF8F4]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5E5C54]">
                <div className="flex items-center gap-2">
                  {n.isPinned && (
                    <span className="inline-flex items-center gap-1 text-[#B83A18] font-semibold">
                      <Pin className="w-3.5 h-3.5" />
                      Pinned
                    </span>
                  )}
                  {n.isPinned && <span aria-hidden="true">·</span>}
                  <span>{n.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{n.visibility === 'MEMBERS' ? 'Members Only' : 'Public'}</span>
                </div>
                <span className="tabular-nums">{n.publishedAt.slice(0, 10)}</span>
              </div>

              <h3 className="font-display text-xl font-bold text-[#171916]">{n.title}</h3>
              <p className="text-sm text-[#5E5C54] leading-relaxed whitespace-pre-line">{n.content}</p>

              <div className="pt-3 border-t border-[#DDD6C8] flex items-center justify-between text-xs text-[#5E5C54]">
                <span>Posted by {n.authorName}</span>
                {user?.role === 'ADMIN' && (
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openEdit(n)}
                      className="font-semibold text-[#171916] hover:text-[#D94E28] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchive(n.id)}
                      className="inline-flex items-center gap-1 font-semibold text-[#B83A18] hover:underline cursor-pointer"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Archive</span>
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#171916]/50 flex items-center justify-center p-4">
          <div className="bg-[#FAF8F4] border border-[#171916] max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#DDD6C8] pb-3">
              <h3 className="font-display text-lg font-bold text-[#171916]">
                {editingId ? 'Edit Notice' : 'Publish Official Notice'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-[#5E5C54] cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    {NOTICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                    Visibility
                  </label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as 'PUBLIC' | 'MEMBERS')}
                    className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="MEMBERS">Members Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#5E5C54] mb-1">
                  Announcement Content
                </label>
                <textarea
                  rows={5}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 bg-[#F6F3EC] border border-[#DDD6C8] text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-[#171916] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPinned}
                  onChange={(e) => setIsPinned(e.target.checked)}
                  className="accent-[#D94E28]"
                />
                <span>Pin notice to top of board</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold border border-[#DDD6C8] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#171916] text-[#F6F3EC] text-xs font-semibold hover:bg-[#D94E28] cursor-pointer"
                >
                  {editingId ? 'Save Changes' : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
