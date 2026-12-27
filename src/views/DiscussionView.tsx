import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  FolderGit2,
  Hash,
  Lock,
  Menu,
  Pencil,
  Pin,
  Plus,
  Reply,
  Search,
  SendHorizontal,
  Shield,
  SmilePlus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { wsClient } from '../services/wsClient';
import type {
  AppView,
  AuthUser,
  DiscussionChannel,
  DiscussionMember,
  DiscussionMessage,
} from '../types';

const QUICK_EMOJIS = ['🔥', '👍', '🚀', '❤️', '😂', '👀', '🎉', '💡'];
const CATEGORY_ORDER = ['INFO', 'CLUB LOUNGE', 'TECHNICAL', 'COLLABORATION'];

interface DiscussionViewProps {
  user: AuthUser | null;
  onNavigate: (view: AppView) => void;
  embeddedInWorkspace?: boolean;
}

function getInitials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function formatMessageTime(iso: string) {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay) return `Today at ${time}`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) return `Yesterday at ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${time}`;
}

function formatShortTime(iso: string) {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return iso.slice(11, 16);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function parseTimestamp(iso: string) {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const t = Date.parse(normalized);
  return Number.isNaN(t) ? 0 : t;
}

export function DiscussionView({
  user,
  onNavigate,
  embeddedInWorkspace = false,
}: DiscussionViewProps) {
  const [channels, setChannels] = useState<DiscussionChannel[]>([]);
  const [members, setMembers] = useState<DiscussionMember[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<number>>(new Set());
  const [activeSlug, setActiveSlug] = useState<string>('general');
  const [messages, setMessages] = useState<DiscussionMessage[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [error, setError] = useState('');

  // Composer & interactive states
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<DiscussionMessage | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [pickerForMsgId, setPickerForMsgId] = useState<number | null>(null);
  const [composerEmojiOpen, setComposerEmojiOpen] = useState(false);
  const [highlightedId, setHighlightedId] = useState<number | null>(null);

  // Sidebars & filters
  const [collapsedCats, setCollapsedCats] = useState<Set<string>>(new Set());
  const [showMembers, setShowMembers] = useState(true);
  const [mobileChannelsOpen, setMobileChannelsOpen] = useState(false);
  const [mobileMembersOpen, setMobileMembersOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pinsOpen, setPinsOpen] = useState(false);
  const [pinnedMessages, setPinnedMessages] = useState<DiscussionMessage[]>([]);
  const [activeMemberCard, setActiveMemberCard] = useState<DiscussionMember | null>(null);

  // Typing users (userId -> { fullName, timer })
  const [typingUsers, setTypingUsers] = useState<Array<{ userId: number; fullName: string }>>([]);
  const typingTimersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const lastTypingSentRef = useRef<number>(0);
  const stopTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Admin create channel modal
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelCategory, setNewChannelCategory] = useState('TECHNICAL');
  const [newChannelTopic, setNewChannelTopic] = useState('');
  const [newChannelReadonly, setNewChannelReadonly] = useState(false);

  const [wsConnected, setWsConnected] = useState(wsClient.getConnected());

  const feedRef = useRef<HTMLDivElement | null>(null);
  const activeSlugRef = useRef(activeSlug);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    activeSlugRef.current = activeSlug;
  }, [activeSlug]);

  const scrollToBottom = (smooth = false) => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  };

  const isNearBottom = () => {
    const el = feedRef.current;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };

  const loadChannelsAndMembers = async () => {
    try {
      const [chRes, memRes] = await Promise.all([
        api.getDiscussionChannels(),
        api.getDiscussionMembers(),
      ]);
      setChannels(chRes.items);
      setOnlineIds(new Set(chRes.onlineIds || []));
      setMembers(memRes.items);
      if (chRes.items.length > 0 && !chRes.items.some((c) => c.slug === activeSlugRef.current)) {
        const preferred = chRes.items.find((c) => c.slug === 'general') || chRes.items[0];
        setActiveSlug(preferred.slug);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load discussion channels.');
    } finally {
      setLoadingChannels(false);
    }
  };

  const loadMessages = async (slug: string, query = '') => {
    setLoadingMessages(true);
    setError('');
    try {
      const res = await api.getDiscussionMessages(slug, query ? { search: query } : {});
      setMessages(res.items);
      requestAnimationFrame(() => scrollToBottom(false));
    } catch (err: any) {
      setError(err?.message || 'Failed to load messages.');
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    loadChannelsAndMembers();
  }, []);

  useEffect(() => {
    if (!activeSlug) return;
    wsClient.subscribeChannel(activeSlug);
    setTypingUsers([]);
    setReplyTarget(null);
    setEditingId(null);
    setPickerForMsgId(null);
    loadMessages(activeSlug, searchQuery);
  }, [activeSlug]);

  useEffect(() => {
    if (!searchOpen) {
      if (searchQuery) {
        setSearchQuery('');
        loadMessages(activeSlug, '');
      }
      return;
    }
    const timer = setTimeout(() => {
      loadMessages(activeSlug, searchQuery);
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQuery, searchOpen]);

  useEffect(() => {
    if (!pinsOpen) return;
    api
      .getDiscussionMessages(activeSlug, { pinned: true })
      .then((res) => setPinnedMessages(res.items))
      .catch(() => {});
  }, [pinsOpen, activeSlug]);

  // Real-time WebSocket subscription
  useEffect(() => {
    wsClient.connect();
    wsClient.subscribeChannel(activeSlugRef.current);

    const unsubs = [
      wsClient.on('ws:connected', () => {
        setWsConnected(true);
        wsClient.subscribeChannel(activeSlugRef.current);
      }),
      wsClient.on('ws:disconnected', () => setWsConnected(false)),
      wsClient.on('connected', (data: { onlineIds?: number[] }) => {
        setWsConnected(true);
        if (Array.isArray(data?.onlineIds)) {
          setOnlineIds(new Set(data.onlineIds));
        }
      }),
      wsClient.on('presence:update', (data: { onlineIds?: number[] }) => {
        if (Array.isArray(data?.onlineIds)) {
          setOnlineIds(new Set(data.onlineIds));
        }
      }),
      wsClient.on('channel:created', (channel: DiscussionChannel) => {
        setChannels((prev) =>
          prev.some((c) => c.id === channel.id) ? prev : [...prev, channel]
        );
      }),
      wsClient.on(
        'message:created',
        (data: { channelSlug: string; message: DiscussionMessage }) => {
          if (data?.channelSlug !== activeSlugRef.current || !data?.message) return;
          const shouldScroll = isNearBottom() || data.message.authorId === user?.id;
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.message.id)) return prev;
            return [...prev, data.message];
          });
          setTypingUsers((prev) => prev.filter((u) => u.userId !== data.message.authorId));
          if (shouldScroll) {
            requestAnimationFrame(() => scrollToBottom(true));
          }
        }
      ),
      wsClient.on(
        'message:updated',
        (data: { channelSlug: string; message: DiscussionMessage }) => {
          if (data?.channelSlug !== activeSlugRef.current || !data?.message) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === data.message.id
                ? {
                    ...data.message,
                    // Preserve viewer's reactedByMe state
                    reactions: data.message.reactions.map((r) => ({
                      ...r,
                      reactedByMe: prev
                        .find((old) => old.id === m.id)
                        ?.reactions.find((or) => or.emoji === r.emoji)?.reactedByMe,
                    })),
                  }
                : m
            )
          );
        }
      ),
      wsClient.on('message:deleted', (data: { channelSlug: string; messageId: number }) => {
        if (data?.channelSlug !== activeSlugRef.current) return;
        setMessages((prev) => prev.filter((m) => m.id !== data.messageId));
        setPinnedMessages((prev) => prev.filter((m) => m.id !== data.messageId));
      }),
      wsClient.on(
        'message:reacted',
        (data: {
          channelSlug: string;
          messageId: number;
          reactions: Array<{ emoji: string; count: number }>;
        }) => {
          if (data?.channelSlug !== activeSlugRef.current) return;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== data.messageId) return m;
              const prevMine = new Map(m.reactions.map((r) => [r.emoji, Boolean(r.reactedByMe)]));
              return {
                ...m,
                reactions: data.reactions.map((r) => ({
                  emoji: r.emoji,
                  count: r.count,
                  reactedByMe: prevMine.get(r.emoji) || false,
                })),
              };
            })
          );
        }
      ),
      wsClient.on(
        'message:pinned',
        (data: { channelSlug: string; messageId: number; isPinned: boolean }) => {
          if (data?.channelSlug !== activeSlugRef.current) return;
          setMessages((prev) =>
            prev.map((m) => (m.id === data.messageId ? { ...m, isPinned: data.isPinned } : m))
          );
        }
      ),
      wsClient.on(
        'typing:update',
        (data: { channelSlug: string; userId: number; fullName: string; isTyping: boolean }) => {
          if (data?.channelSlug !== activeSlugRef.current) return;
          const timers = typingTimersRef.current;
          const existing = timers.get(data.userId);
          if (existing) clearTimeout(existing);

          if (!data.isTyping) {
            timers.delete(data.userId);
            setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
            return;
          }

          setTypingUsers((prev) =>
            prev.some((u) => u.userId === data.userId)
              ? prev
              : [...prev, { userId: data.userId, fullName: data.fullName }]
          );
          const timeout = setTimeout(() => {
            timers.delete(data.userId);
            setTypingUsers((prev) => prev.filter((u) => u.userId !== data.userId));
          }, 4200);
          timers.set(data.userId, timeout);
        }
      ),
    ];

    return () => {
      unsubs.forEach((fn) => fn());
      for (const t of typingTimersRef.current.values()) clearTimeout(t);
      typingTimersRef.current.clear();
      if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
      wsClient.sendTyping(false);
    };
  }, [user?.id]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.slug === activeSlug) || null,
    [channels, activeSlug]
  );

  const groupedChannels = useMemo(() => {
    const groups = new Map<string, DiscussionChannel[]>();
    for (const c of channels) {
      const cat = c.category || 'GENERAL';
      const arr = groups.get(cat) || [];
      arr.push(c);
      groups.set(cat, arr);
    }
    const keys = Array.from(groups.keys()).sort((a, b) => {
      const ia = CATEGORY_ORDER.indexOf(a);
      const ib = CATEGORY_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    return keys.map((cat) => ({ category: cat, items: groups.get(cat) || [] }));
  }, [channels]);

  const onlineMembers = useMemo(
    () => members.filter((m) => onlineIds.has(m.id) || (user && m.id === user.id && wsConnected)),
    [members, onlineIds, user, wsConnected]
  );
  const offlineMembers = useMemo(
    () => members.filter((m) => !onlineIds.has(m.id) && !(user && m.id === user.id && wsConnected)),
    [members, onlineIds, user, wsConnected]
  );

  const canPost = Boolean(user) && (!activeChannel?.isReadonly || user?.role === 'ADMIN');

  const handleComposerChange = (value: string) => {
    setComposerText(value);
    if (!canPost) return;
    const now = Date.now();
    if (value.trim() && now - lastTypingSentRef.current > 2400) {
      lastTypingSentRef.current = now;
      wsClient.sendTyping(true);
    }
    if (stopTypingTimerRef.current) clearTimeout(stopTypingTimerRef.current);
    stopTypingTimerRef.current = setTimeout(() => {
      wsClient.sendTyping(false);
    }, 2600);
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const content = composerText.trim();
    if (!content || !canPost || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await api.sendDiscussionMessage(activeSlug, {
        content,
        replyToId: replyTarget?.id || null,
      });
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setComposerText('');
      setReplyTarget(null);
      setComposerEmojiOpen(false);
      wsClient.sendTyping(false);
      requestAnimationFrame(() => scrollToBottom(true));
    } catch (err: any) {
      setError(err?.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  const handleSaveEdit = async (msgId: number) => {
    const content = editDraft.trim();
    if (!content) return;
    try {
      const res = await api.editDiscussionMessage(msgId, content);
      setMessages((prev) => prev.map((m) => (m.id === msgId ? res.message : m)));
      setEditingId(null);
      setEditDraft('');
    } catch (err: any) {
      setError(err?.message || 'Failed to update message.');
    }
  };

  const handleDelete = async (msgId: number) => {
    try {
      await api.deleteDiscussionMessage(msgId);
      setMessages((prev) => prev.filter((m) => m.id !== msgId));
      setPinnedMessages((prev) => prev.filter((m) => m.id !== msgId));
    } catch (err: any) {
      setError(err?.message || 'Failed to delete message.');
    }
  };

  const handleReaction = async (msgId: number, emoji: string) => {
    if (!user) {
      onNavigate('login');
      return;
    }
    setPickerForMsgId(null);
    try {
      const res = await api.toggleDiscussionReaction(msgId, emoji);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, reactions: res.reactions } : m))
      );
    } catch (err: any) {
      setError(err?.message || 'Could not update reaction.');
    }
  };

  const handleTogglePin = async (msgId: number) => {
    try {
      const res = await api.togglePinDiscussionMessage(msgId);
      setMessages((prev) =>
        prev.map((m) => (m.id === msgId ? { ...m, isPinned: res.isPinned } : m))
      );
      if (pinsOpen) {
        const pinsRes = await api.getDiscussionMessages(activeSlug, { pinned: true });
        setPinnedMessages(pinsRes.items);
      }
    } catch (err: any) {
      setError(err?.message || 'Could not toggle pin.');
    }
  };

  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.createDiscussionChannel({
        name: newChannelName,
        category: newChannelCategory,
        topic: newChannelTopic,
        isReadonly: newChannelReadonly,
      });
      setChannels((prev) =>
        prev.some((c) => c.id === res.channel.id) ? prev : [...prev, res.channel]
      );
      setActiveSlug(res.channel.slug);
      setCreateChannelOpen(false);
      setNewChannelName('');
      setNewChannelTopic('');
      setNewChannelReadonly(false);
    } catch (err: any) {
      setError(err?.message || 'Could not create channel.');
    }
  };

  const jumpToMessage = (id: number) => {
    const node = document.getElementById(`disc-msg-${id}`);
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedId(id);
      setTimeout(() => setHighlightedId((prev) => (prev === id ? null : prev)), 1600);
    }
  };

  const toggleCategory = (cat: string) => {
    setCollapsedCats((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  };

  const heightClass = embeddedInWorkspace
    ? 'h-[calc(100vh-4rem)]'
    : 'h-[calc(100vh-4rem)]';

  const renderChannelList = () => (
    <div className="h-full flex flex-col bg-[#2B2D31] text-[#949BA4] select-none">
      {/* Server Header */}
      <div className="h-12 px-4 flex items-center justify-between border-b border-[#1E1F22] shadow-sm shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-display font-bold text-[15px] text-[#F2F3F5] truncate tracking-tight">
            L33TL3G10N
          </span>
          <span className="text-[10px] font-mono text-[#A7B477] shrink-0">CLUB</span>
        </div>
        {user?.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => setCreateChannelOpen(true)}
            title="Create channel"
            className="p-1 rounded hover:bg-[#35373C] text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Channels */}
      <div className="flex-1 overflow-y-auto discord-scroll px-2 py-3 space-y-4">
        {loadingChannels ? (
          <div className="px-2 space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-7 rounded bg-[#35373C]/60 animate-pulse" />
            ))}
          </div>
        ) : (
          groupedChannels.map((group) => {
            const collapsed = collapsedCats.has(group.category);
            return (
              <div key={group.category} className="space-y-0.5">
                <button
                  type="button"
                  onClick={() => toggleCategory(group.category)}
                  className="w-full flex items-center gap-1 px-1.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#949BA4] hover:text-[#DBDEE1] cursor-pointer"
                >
                  {collapsed ? (
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3 h-3 shrink-0" />
                  )}
                  <span className="truncate">{group.category}</span>
                </button>
                {!collapsed &&
                  group.items.map((ch) => {
                    const active = ch.slug === activeSlug;
                    return (
                      <button
                        key={ch.slug}
                        type="button"
                        onClick={() => {
                          setActiveSlug(ch.slug);
                          setMobileChannelsOpen(false);
                        }}
                        className={`group w-full flex items-center gap-2 px-2 py-1.5 rounded-[4px] text-[14px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#404249] text-[#F2F3F5]'
                            : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                        }`}
                      >
                        {ch.isReadonly ? (
                          <Lock
                            className={`w-4 h-4 shrink-0 ${active ? 'text-[#EA4D24]' : 'text-[#80848E]'}`}
                          />
                        ) : (
                          <Hash
                            className={`w-4 h-4 shrink-0 ${active ? 'text-[#EA4D24]' : 'text-[#80848E]'}`}
                          />
                        )}
                        <span className="truncate">{ch.name}</span>
                      </button>
                    );
                  })}
              </div>
            );
          })
        )}
      </div>

      {/* Bottom User Panel (Discord-style) */}
      <div className="h-[54px] px-2.5 bg-[#232428] flex items-center gap-2.5 shrink-0 border-t border-[#1E1F22]/70">
        {user ? (
          <>
            <div className="relative shrink-0">
              <div className="w-8 h-8 rounded-full bg-[#EA4D24] flex items-center justify-center text-xs font-bold text-[#FAF8F4]">
                {getInitials(user.fullName)}
              </div>
              <span
                className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[#232428] ${
                  wsConnected ? 'bg-[#23A55A]' : 'bg-[#80848E]'
                }`}
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold text-[#F2F3F5] truncate leading-tight">
                {user.fullName}
              </p>
              <p className="text-[11px] text-[#949BA4] truncate leading-tight">
                {wsConnected ? 'Online' : 'Reconnecting'} · {user.role === 'ADMIN' ? 'Admin' : 'Member'}
              </p>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('login')}
            className="w-full py-1.5 px-3 rounded-[4px] bg-[#EA4D24] text-[#FAF8F4] text-xs font-semibold hover:bg-[#D03F19] transition-colors cursor-pointer"
          >
            Sign in to chat live
          </button>
        )}
      </div>
    </div>
  );

  const renderMemberList = () => (
    <div className="h-full bg-[#2B2D31] border-l border-[#1E1F22]/70 overflow-y-auto discord-scroll px-3 py-4 space-y-5">
      <div>
        <p className="px-1.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#949BA4]">
          Online — {onlineMembers.length}
        </p>
        {onlineMembers.length === 0 ? (
          <p className="px-1.5 text-xs text-[#80848E]">No members active right now.</p>
        ) : (
          <div className="space-y-0.5">
            {onlineMembers.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveMemberCard(activeMemberCard?.id === m.id ? null : m)}
                className="w-full flex items-center gap-2.5 px-1.5 py-1.5 rounded-[4px] hover:bg-[#35373C] text-left cursor-pointer"
              >
                <div className="relative shrink-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-[#FAF8F4]"
                    style={{ backgroundColor: m.avatarTone || '#EA4D24' }}
                  >
                    {getInitials(m.fullName)}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#23A55A] border-2 border-[#2B2D31]" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-medium text-[#F2F3F5] truncate">
                      {m.fullName}
                    </span>
                    {m.role === 'ADMIN' && (
                      <Shield className="w-3 h-3 text-[#EA4D24] shrink-0" aria-label="Club Admin" />
                    )}
                  </div>
                  <p className="text-[11px] text-[#949BA4] truncate">
                    {m.branch} · Sem {m.semester}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <p className="px-1.5 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#949BA4]">
          Offline — {offlineMembers.length}
        </p>
        <div className="space-y-0.5">
          {offlineMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setActiveMemberCard(activeMemberCard?.id === m.id ? null : m)}
              className="w-full flex items-center gap-2.5 px-1.5 py-1.5 rounded-[4px] hover:bg-[#35373C] opacity-65 hover:opacity-100 text-left cursor-pointer transition-opacity"
            >
              <div className="relative shrink-0">
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-[#FAF8F4]"
                  style={{ backgroundColor: m.avatarTone || '#5D6939' }}
                >
                  {getInitials(m.fullName)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#80848E] border-2 border-[#2B2D31]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[13.5px] font-medium text-[#DBDEE1] truncate">
                    {m.fullName}
                  </span>
                  {m.role === 'ADMIN' && (
                    <Shield className="w-3 h-3 text-[#EA4D24] shrink-0" aria-label="Club Admin" />
                  )}
                </div>
                <p className="text-[11px] text-[#80848E] truncate">
                  {m.branch} · Sem {m.semester}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activeMemberCard && (
        <div className="mt-3 p-3 rounded-md bg-[#1E1F22] border border-[#3F4147] space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-[#F2F3F5]">{activeMemberCard.fullName}</p>
            <button
              type="button"
              onClick={() => setActiveMemberCard(null)}
              className="text-[#80848E] hover:text-[#F2F3F5] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] font-mono text-[#EA4D24]">
            {activeMemberCard.role === 'ADMIN' ? 'CLUB ADMIN' : 'MEMBER'} · {activeMemberCard.branch} Sem{' '}
            {activeMemberCard.semester}
          </p>
          {activeMemberCard.bio && (
            <p className="text-[11.5px] text-[#B5BAC1] leading-relaxed">{activeMemberCard.bio}</p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`${heightClass} w-full flex bg-[#313338] text-[#DBDEE1] overflow-hidden relative font-sans`}
    >
      {/* Column 1: Discord Server Rail (#1E1F22) */}
      <aside
        className="hidden sm:flex w-[68px] bg-[#1E1F22] flex-col items-center py-3 gap-2.5 shrink-0 select-none"
        aria-label="Club server rail"
      >
        <div className="relative flex items-center justify-center w-full">
          <span
            className="absolute left-0 w-1 h-9 rounded-r-full bg-[#EA4D24]"
            aria-hidden="true"
          />
          <button
            type="button"
            onClick={() => setActiveSlug('general')}
            title="L33TL3G10N Club Server"
            className="w-12 h-12 rounded-[16px] bg-[#EA4D24] text-[#FAF8F4] font-display font-bold text-base tracking-tight flex items-center justify-center shadow-sm cursor-pointer"
          >
            L3
          </button>
        </div>

        <div className="w-8 h-[2px] rounded-full bg-[#35373C]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => onNavigate('projects')}
          title="Projects & Recruitment"
          className="w-12 h-12 rounded-full hover:rounded-[16px] bg-[#313338] hover:bg-[#EA4D24] text-[#B5BAC1] hover:text-[#FAF8F4] flex items-center justify-center transition-all duration-200 cursor-pointer"
        >
          <FolderGit2 className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('events')}
          title="Technical Events"
          className="w-12 h-12 rounded-full hover:rounded-[16px] bg-[#313338] hover:bg-[#5D6939] text-[#B5BAC1] hover:text-[#FAF8F4] flex items-center justify-center transition-all duration-200 cursor-pointer"
        >
          <Calendar className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('network')}
          title="Member Directory"
          className="w-12 h-12 rounded-full hover:rounded-[16px] bg-[#313338] hover:bg-[#5D6939] text-[#B5BAC1] hover:text-[#FAF8F4] flex items-center justify-center transition-all duration-200 cursor-pointer"
        >
          <Users className="w-5 h-5" />
        </button>

        <div className="mt-auto">
          <button
            type="button"
            onClick={() => onNavigate(user ? 'dashboard' : 'home')}
            title="Back to Club Portal"
            className="w-12 h-12 rounded-full hover:rounded-[16px] bg-[#313338] hover:bg-[#404249] text-[#949BA4] hover:text-[#F2F3F5] flex items-center justify-center transition-all duration-200 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        </div>
      </aside>

      {/* Column 2: Channel List Sidebar (#2B2D31) */}
      <aside className="hidden md:block w-60 shrink-0">{renderChannelList()}</aside>

      {/* Mobile Channels Drawer */}
      <AnimatePresence>
        {mobileChannelsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileChannelsOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 md:hidden flex"
          >
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 max-w-[82vw] h-full"
            >
              {renderChannelList()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Column 3: Main Discord Chat Feed (#313338) */}
      <div className="flex-1 min-w-0 flex flex-col bg-[#313338]">
        {/* Channel Top Header */}
        <header className="h-12 px-4 border-b border-[#1E1F22]/80 flex items-center justify-between gap-3 shrink-0 shadow-sm">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileChannelsOpen(true)}
              className="md:hidden p-1 text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
              aria-label="Open channels"
            >
              <Menu className="w-5 h-5" />
            </button>
            {activeChannel?.isReadonly ? (
              <Lock className="w-5 h-5 text-[#80848E] shrink-0" />
            ) : (
              <Hash className="w-5 h-5 text-[#80848E] shrink-0" />
            )}
            <h2 className="font-display font-bold text-[15px] text-[#F2F3F5] truncate">
              {activeChannel?.name || activeSlug}
            </h2>
            {activeChannel?.topic && (
              <>
                <span className="hidden lg:inline-block w-[1px] h-5 bg-[#4E5058] mx-1 shrink-0" />
                <p className="hidden lg:block text-[13px] text-[#949BA4] truncate">
                  {activeChannel.topic}
                </p>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPinsOpen((p) => !p)}
              title="Pinned Messages"
              className={`p-1.5 rounded hover:bg-[#3F4147] cursor-pointer ${
                pinsOpen ? 'text-[#F2F3F5] bg-[#3F4147]' : 'text-[#B5BAC1]'
              }`}
            >
              <Pin className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((p) => !p)}
              title="Search channel"
              className={`p-1.5 rounded hover:bg-[#3F4147] cursor-pointer ${
                searchOpen ? 'text-[#F2F3F5] bg-[#3F4147]' : 'text-[#B5BAC1]'
              }`}
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 1024) {
                  setMobileMembersOpen(true);
                } else {
                  setShowMembers((p) => !p);
                }
              }}
              title="Toggle Member List"
              className={`p-1.5 rounded hover:bg-[#3F4147] cursor-pointer ${
                showMembers ? 'text-[#F2F3F5]' : 'text-[#B5BAC1]'
              }`}
            >
              <Users className="w-[18px] h-[18px]" />
            </button>
          </div>
        </header>

        {/* Search Strip */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden border-b border-[#1E1F22] bg-[#2B2D31]"
            >
              <div className="px-4 py-2 flex items-center gap-2">
                <Search className="w-4 h-4 text-[#949BA4] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search messages in #${activeSlug}...`}
                  autoFocus
                  className="flex-1 bg-transparent text-sm text-[#F2F3F5] placeholder-[#80848E] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[#949BA4] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Error strip */}
        {error && (
          <div className="mx-4 mt-2 px-3 py-2 rounded bg-[#EA4D24]/20 border border-[#EA4D24]/50 text-xs text-[#F2F3F5] flex items-center justify-between gap-2">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              className="text-[#F2F3F5]/80 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Messages Feed + Optional Pinned Popover */}
        <div className="relative flex-1 min-h-0 flex">
          <div
            ref={feedRef}
            className="flex-1 overflow-y-auto discord-scroll px-4 pt-5 pb-4 space-y-0.5"
          >
            {/* Channel Welcome Header */}
            <div className="pb-5 mb-4 border-b border-[#3F4147]/70">
              <div className="w-16 h-16 rounded-full bg-[#41434A] flex items-center justify-center mb-3">
                {activeChannel?.isReadonly ? (
                  <Lock className="w-8 h-8 text-[#F2F3F5]" />
                ) : (
                  <Hash className="w-9 h-9 text-[#F2F3F5]" />
                )}
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#F2F3F5]">
                Welcome to #{activeChannel?.name || activeSlug}!
              </h3>
              <p className="text-sm text-[#949BA4] mt-1">
                {activeChannel?.topic ||
                  'This is the start of the conversation for L33TL3G10N members.'}
              </p>
            </div>

            {loadingMessages ? (
              <div className="space-y-4 py-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-[#3F4147] animate-pulse shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="w-40 h-3.5 rounded bg-[#3F4147] animate-pulse" />
                      <div className="w-3/4 h-3.5 rounded bg-[#3F4147]/70 animate-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            ) : messages.length === 0 ? (
              <div className="py-12 text-center text-sm text-[#949BA4]">
                {searchQuery
                  ? `No messages matched "${searchQuery}".`
                  : 'No messages yet. Start the discussion below.'}
              </div>
            ) : (
              messages.map((msg, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : null;
                const isGrouped =
                  Boolean(prev) &&
                  prev!.authorId === msg.authorId &&
                  !msg.replyToId &&
                  !msg.replyPreview &&
                  parseTimestamp(msg.createdAt) - parseTimestamp(prev!.createdAt) < 5 * 60 * 1000;

                const isOwn = user?.id === msg.authorId;
                const canModify = isOwn || user?.role === 'ADMIN';
                const isHighlighted = highlightedId === msg.id;

                return (
                  <div
                    key={msg.id}
                    id={`disc-msg-${msg.id}`}
                    className={`group relative px-2 -mx-2 rounded-[4px] transition-colors ${
                      isGrouped ? 'py-0.5' : 'pt-2.5 pb-0.5 mt-1'
                    } ${
                      isHighlighted
                        ? 'bg-[#EA4D24]/20'
                        : 'hover:bg-[#2E3035]'
                    }`}
                  >
                    {/* Hover Floating Action Bar */}
                    {editingId !== msg.id && (
                      <div className="hidden group-hover:flex items-center gap-0.5 absolute right-3 -top-3.5 z-20 bg-[#2B2D31] border border-[#1E1F22] rounded-md p-0.5 shadow-lg">
                        {['🔥', '👍', '🚀'].map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => handleReaction(msg.id, em)}
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#3F4147] text-sm cursor-pointer"
                            title={`React ${em}`}
                          >
                            {em}
                          </button>
                        ))}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() =>
                              setPickerForMsgId((prev) => (prev === msg.id ? null : msg.id))
                            }
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#3F4147] text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
                            title="Add Reaction"
                          >
                            <SmilePlus className="w-4 h-4" />
                          </button>
                          {pickerForMsgId === msg.id && (
                            <div className="absolute right-0 top-8 z-30 flex items-center gap-1 bg-[#1E1F22] border border-[#3F4147] p-1.5 rounded-md shadow-xl">
                              {QUICK_EMOJIS.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => handleReaction(msg.id, em)}
                                  className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#35373C] text-base cursor-pointer"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        {canPost && (
                          <button
                            type="button"
                            onClick={() => {
                              setReplyTarget(msg);
                              composerRef.current?.focus();
                            }}
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#3F4147] text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
                            title="Reply"
                          >
                            <Reply className="w-4 h-4" />
                          </button>
                        )}
                        {user?.role === 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => handleTogglePin(msg.id)}
                            className={`w-7 h-7 flex items-center justify-center rounded hover:bg-[#3F4147] cursor-pointer ${
                              msg.isPinned ? 'text-[#EA4D24]' : 'text-[#B5BAC1] hover:text-[#F2F3F5]'
                            }`}
                            title={msg.isPinned ? 'Unpin message' : 'Pin message'}
                          >
                            <Pin className="w-4 h-4" />
                          </button>
                        )}
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(msg.id);
                              setEditDraft(msg.content);
                            }}
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#3F4147] text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canModify && (
                          <button
                            type="button"
                            onClick={() => handleDelete(msg.id)}
                            className="w-7 h-7 flex items-center justify-center rounded hover:bg-[#EA4D24]/25 text-[#B5BAC1] hover:text-[#EA4D24] cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {/* Reply Preview Rail */}
                    {msg.replyPreview && (
                      <button
                        type="button"
                        onClick={() => jumpToMessage(msg.replyPreview!.id)}
                        className="flex items-center gap-2 ml-4 pl-6 mb-1 relative text-xs text-[#949BA4] hover:text-[#DBDEE1] cursor-pointer max-w-full"
                      >
                        <span
                          className="absolute left-0 top-1.5 w-5 h-3 border-l-2 border-t-2 border-[#4E5058] rounded-tl-md"
                          aria-hidden="true"
                        />
                        <span className="font-semibold text-[#DBDEE1] shrink-0">
                          @{msg.replyPreview.authorName}
                        </span>
                        <span className="truncate">{msg.replyPreview.content}</span>
                      </button>
                    )}

                    <div className="flex items-start gap-3.5">
                      {isGrouped ? (
                        <div className="w-10 shrink-0 text-[10px] font-mono text-[#80848E] opacity-0 group-hover:opacity-100 text-right pt-1 select-none tabular-nums">
                          {formatShortTime(msg.createdAt)}
                        </div>
                      ) : (
                        <div
                          className="w-10 h-10 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-[#FAF8F4] mt-0.5 select-none"
                          style={{ backgroundColor: msg.authorTone || '#EA4D24' }}
                        >
                          {getInitials(msg.authorName)}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        {!isGrouped && (
                          <div className="flex flex-wrap items-baseline gap-2 leading-snug">
                            <span
                              className={`text-[14.5px] font-semibold ${
                                msg.authorRole === 'ADMIN' ? 'text-[#EA4D24]' : 'text-[#F2F3F5]'
                              }`}
                            >
                              {msg.authorName}
                            </span>
                            {msg.authorRole === 'ADMIN' && (
                              <span className="px-1.5 py-[1px] rounded-[3px] bg-[#EA4D24] text-[#FAF8F4] text-[10px] font-bold uppercase tracking-wider">
                                Admin
                              </span>
                            )}
                            <span className="text-[11px] text-[#949BA4] tabular-nums">
                              {formatMessageTime(msg.createdAt)}
                            </span>
                            {msg.isPinned && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-[#A7B477]">
                                <Pin className="w-3 h-3" />
                                Pinned
                              </span>
                            )}
                          </div>
                        )}

                        {editingId === msg.id ? (
                          <div className="mt-1 space-y-1.5">
                            <textarea
                              rows={2}
                              value={editDraft}
                              onChange={(e) => setEditDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                  e.preventDefault();
                                  handleSaveEdit(msg.id);
                                }
                                if (e.key === 'Escape') {
                                  setEditingId(null);
                                  setEditDraft('');
                                }
                              }}
                              className="w-full px-3 py-2 rounded-md bg-[#383A40] text-[#F2F3F5] text-sm focus:outline-none focus:ring-1 focus:ring-[#EA4D24]"
                              autoFocus
                            />
                            <div className="flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(msg.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#23A55A] text-[#FAF8F4] font-semibold cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(null);
                                  setEditDraft('');
                                }}
                                className="px-2.5 py-1 text-[#949BA4] hover:text-[#F2F3F5] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[14.5px] leading-[1.45] text-[#DBDEE1] whitespace-pre-wrap break-words">
                            {msg.content}
                            {msg.isEdited && (
                              <span className="ml-1.5 text-[10px] text-[#80848E]">(edited)</span>
                            )}
                          </p>
                        )}

                        {msg.reactions && msg.reactions.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            {msg.reactions.map((r) => (
                              <button
                                key={r.emoji}
                                type="button"
                                onClick={() => handleReaction(msg.id, r.emoji)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer ${
                                  r.reactedByMe
                                    ? 'bg-[#EA4D24]/20 border-[#EA4D24] text-[#F2F3F5]'
                                    : 'bg-[#2B2D31] border-transparent hover:border-[#4E5058] text-[#B5BAC1]'
                                }`}
                              >
                                <span>{r.emoji}</span>
                                <span className="font-mono text-[11px] tabular-nums">{r.count}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Pinned Messages Popover Drawer */}
          <AnimatePresence>
            {pinsOpen && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="absolute right-3 top-2 z-30 w-80 sm:w-96 max-h-[70%] bg-[#2B2D31] border border-[#1E1F22] rounded-md shadow-2xl flex flex-col overflow-hidden"
              >
                <div className="px-4 py-3 bg-[#1E1F22] flex items-center justify-between">
                  <span className="text-sm font-bold text-[#F2F3F5]">Pinned Messages</span>
                  <button
                    type="button"
                    onClick={() => setPinsOpen(false)}
                    className="text-[#949BA4] hover:text-[#F2F3F5] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto discord-scroll p-3 space-y-2.5">
                  {pinnedMessages.length === 0 ? (
                    <p className="text-xs text-[#949BA4] py-4 text-center">
                      No pinned messages in #{activeSlug} yet.
                    </p>
                  ) : (
                    pinnedMessages.map((pm) => (
                      <div
                        key={pm.id}
                        className="p-3 rounded bg-[#313338] border border-[#1E1F22] space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#F2F3F5]">{pm.authorName}</span>
                          <button
                            type="button"
                            onClick={() => {
                              setPinsOpen(false);
                              jumpToMessage(pm.id);
                            }}
                            className="text-[#EA4D24] hover:underline cursor-pointer"
                          >
                            Jump
                          </button>
                        </div>
                        <p className="text-xs text-[#DBDEE1] leading-relaxed">{pm.content}</p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Composer Area */}
        <div className="px-4 pb-4 pt-1 shrink-0">
          {/* Reply Banner */}
          <AnimatePresence>
            {replyTarget && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="px-3.5 py-2 bg-[#2B2D31] rounded-t-lg border-b border-[#3F4147] flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 truncate text-[#B5BAC1]">
                  Replying to <span className="font-bold text-[#F2F3F5]">{replyTarget.authorName}</span>
                  <span className="ml-2 text-[#80848E]">{replyTarget.content.slice(0, 80)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="text-[#949BA4] hover:text-[#F2F3F5] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {!user ? (
            <div className="px-4 py-3 rounded-lg bg-[#383A40] flex items-center justify-between gap-3 text-sm">
              <span className="text-[#949BA4]">
                You are browsing #{activeSlug} in read-only mode. Sign in to join the conversation.
              </span>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-3.5 py-1.5 rounded bg-[#EA4D24] text-[#FAF8F4] text-xs font-semibold hover:bg-[#D03F19] whitespace-nowrap cursor-pointer"
              >
                Sign In
              </button>
            </div>
          ) : !canPost ? (
            <div className="px-4 py-3 rounded-lg bg-[#383A40]/70 flex items-center gap-2 text-sm text-[#949BA4]">
              <Lock className="w-4 h-4 text-[#80848E]" />
              <span>You do not have permission to send messages in #{activeSlug}.</span>
            </div>
          ) : (
            <form
              onSubmit={handleSendMessage}
              className={`relative flex items-end gap-2 px-3.5 py-2.5 bg-[#383A40] ${
                replyTarget ? 'rounded-b-lg' : 'rounded-lg'
              }`}
            >
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setComposerEmojiOpen((p) => !p)}
                  className="p-1.5 rounded hover:bg-[#4E5058] text-[#B5BAC1] hover:text-[#F2F3F5] cursor-pointer"
                  aria-label="Insert emoji"
                >
                  <SmilePlus className="w-5 h-5" />
                </button>
                {composerEmojiOpen && (
                  <div className="absolute left-0 bottom-12 z-30 flex items-center gap-1 bg-[#1E1F22] border border-[#3F4147] p-1.5 rounded-md shadow-xl">
                    {QUICK_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => {
                          setComposerText((prev) => `${prev}${em}`);
                          setComposerEmojiOpen(false);
                          composerRef.current?.focus();
                        }}
                        className="w-8 h-8 flex items-center justify-center rounded hover:bg-[#35373C] text-base cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <textarea
                ref={composerRef}
                rows={1}
                value={composerText}
                onChange={(e) => handleComposerChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={`Message #${activeChannel?.name || activeSlug}`}
                maxLength={2000}
                className="flex-1 bg-transparent text-[14.5px] text-[#F2F3F5] placeholder-[#80848E] resize-none max-h-32 py-1 focus:outline-none leading-snug"
              />

              <button
                type="submit"
                disabled={!composerText.trim() || sending}
                className="p-2 rounded bg-[#EA4D24] text-[#FAF8F4] hover:bg-[#D03F19] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
                aria-label="Send message"
              >
                <SendHorizontal className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Typing Indicator Line */}
          <div className="h-5 px-1 pt-1 text-[11.5px] text-[#B5BAC1] flex items-center gap-1.5">
            {typingUsers.length > 0 && (
              <span className="font-medium">
                {typingUsers.map((u) => u.fullName).join(', ')}{' '}
                {typingUsers.length === 1 ? 'is' : 'are'} typing...
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Column 4: Members Sidebar (#2B2D31) */}
      {showMembers && <aside className="hidden lg:block w-60 shrink-0">{renderMemberList()}</aside>}

      {/* Mobile Members Drawer */}
      <AnimatePresence>
        {mobileMembersOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileMembersOpen(false)}
            className="fixed inset-0 z-50 bg-black/60 lg:hidden flex justify-end"
          >
            <motion.div
              initial={{ x: 260 }}
              animate={{ x: 0 }}
              exit={{ x: 260 }}
              transition={{ duration: 0.22 }}
              onClick={(e) => e.stopPropagation()}
              className="w-64 max-w-[82vw] h-full"
            >
              {renderMemberList()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Admin Create Channel Modal */}
      <AnimatePresence>
        {createChannelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setCreateChannelOpen(false)}
            className="fixed inset-0 z-[60] bg-black/65 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-[#313338] border border-[#1E1F22] rounded-lg max-w-md w-full p-6 space-y-4 text-[#F2F3F5] shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Create Channel</h3>
                <button
                  type="button"
                  onClick={() => setCreateChannelOpen(false)}
                  className="text-[#949BA4] hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleCreateChannel} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#B5BAC1] mb-1">
                    Channel Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={newChannelName}
                    onChange={(e) => setNewChannelName(e.target.value)}
                    placeholder="e.g. hackathon-2026"
                    className="w-full px-3 py-2 rounded bg-[#1E1F22] text-[#F2F3F5] text-sm focus:outline-none focus:ring-1 focus:ring-[#EA4D24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#B5BAC1] mb-1">
                    Category
                  </label>
                  <select
                    value={newChannelCategory}
                    onChange={(e) => setNewChannelCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded bg-[#1E1F22] text-[#F2F3F5] text-sm focus:outline-none"
                  >
                    {CATEGORY_ORDER.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#B5BAC1] mb-1">
                    Channel Topic
                  </label>
                  <input
                    type="text"
                    value={newChannelTopic}
                    onChange={(e) => setNewChannelTopic(e.target.value)}
                    placeholder="What should members discuss here?"
                    className="w-full px-3 py-2 rounded bg-[#1E1F22] text-[#F2F3F5] text-sm focus:outline-none"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs text-[#DBDEE1] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={newChannelReadonly}
                    onChange={(e) => setNewChannelReadonly(e.target.checked)}
                    className="accent-[#EA4D24]"
                  />
                  <span>Read-only (admins only can post)</span>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCreateChannelOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-[#DBDEE1] hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded bg-[#EA4D24] text-[#FAF8F4] text-xs font-semibold hover:bg-[#D03F19] cursor-pointer"
                  >
                    Create Channel
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
