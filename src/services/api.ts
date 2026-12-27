import type {
  AdminOverview,
  AdminStudentRow,
  AuthUser,
  CodingPlatformId,
  CodingPlatformMeta,
  CodingProfileItem,
  DiscussionChannel,
  DiscussionMember,
  DiscussionMessage,
  EventItem,
  LeaderboardEntry,
  MyApplicationItem,
  NetworkMember,
  NoticeItem,
  NotificationItem,
  ProjectApplicationItem,
  ProjectItem,
  ResourceItem,
} from '../types';

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = isFormData
    ? { 'X-Requested-With': 'fetch' }
    : { 'Content-Type': 'application/json', 'X-Requested-With': 'fetch' };

  const res = await fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) message = data.error;
    } catch {
      // ignore non-json body
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  me: () =>
    request<{ user: AuthUser; profile: NetworkMember; unreadNotifications: number }>('/api/auth/me'),
  login: (email: string, password: string) =>
    request<{ user: AuthUser; profile: NetworkMember; unreadNotifications: number }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (payload: {
    fullName: string;
    email: string;
    password: string;
    branch: string;
    semester: number;
  }) =>
    request<{ user: AuthUser; profile: NetworkMember; unreadNotifications: number }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Notifications
  getNotifications: () => request<{ items: NotificationItem[] }>('/api/notifications'),
  markNotificationsRead: (id?: number) =>
    request<{ ok: boolean }>('/api/notifications/read', {
      method: 'PATCH',
      body: JSON.stringify(id ? { id } : {}),
    }),

  // Profile & Network
  getNetwork: (params: { search?: string; branch?: string; semester?: string; domain?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.branch) qs.set('branch', params.branch);
    if (params.semester) qs.set('semester', params.semester);
    if (params.domain) qs.set('domain', params.domain);
    if (params.page) qs.set('page', String(params.page));
    return request<{ items: NetworkMember[]; total: number; page: number; limit: number }>(
      `/api/network?${qs.toString()}`
    );
  },
  getNetworkMember: (id: number) =>
    request<{ member: NetworkMember; projects: Array<Partial<ProjectItem>> }>(`/api/network/${id}`),
  updateProfile: (payload: Record<string, unknown>) =>
    request<{ profile: NetworkMember }>('/api/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Resources
  getResources: (params: { search?: string; subject?: string; category?: string; semester?: string; page?: number }) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.subject) qs.set('subject', params.subject);
    if (params.category) qs.set('category', params.category);
    if (params.semester) qs.set('semester', params.semester);
    if (params.page) qs.set('page', String(params.page));
    return request<{ items: ResourceItem[]; total: number; page: number; limit: number; subjects: string[] }>(
      `/api/resources?${qs.toString()}`
    );
  },
  uploadResource: (formData: FormData) =>
    request<{ id: number }>('/api/resources', {
      method: 'POST',
      body: formData,
    }),
  archiveResource: (id: number) => request<{ ok: boolean }>(`/api/resources/${id}`, { method: 'DELETE' }),

  // Notices
  getNotices: (params: { search?: string; category?: string; includeArchived?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    if (params.includeArchived) qs.set('includeArchived', '1');
    return request<{ items: NoticeItem[] }>(`/api/notices?${qs.toString()}`);
  },
  createNotice: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/api/notices', { method: 'POST', body: JSON.stringify(payload) }),
  updateNotice: (id: number, payload: Record<string, unknown>) =>
    request<{ ok: boolean }>(`/api/notices/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  archiveNotice: (id: number) => request<{ ok: boolean }>(`/api/notices/${id}`, { method: 'DELETE' }),

  // Events
  getEvents: (params: { search?: string; category?: string; includeArchived?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    if (params.includeArchived) qs.set('includeArchived', '1');
    return request<{ items: EventItem[] }>(`/api/events?${qs.toString()}`);
  },
  getEvent: (id: number) => request<{ event: EventItem }>(`/api/events/${id}`),
  getMyRegistrations: () =>
    request<{ items: Array<EventItem & { registeredAt: string; eventStatus: string }> }>(
      '/api/events/my/registrations'
    ),
  registerForEvent: (id: number) => request<{ ok: boolean }>(`/api/events/${id}/register`, { method: 'POST' }),
  cancelEventRegistration: (id: number) =>
    request<{ ok: boolean }>(`/api/events/${id}/register`, { method: 'DELETE' }),
  createEvent: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/api/events', { method: 'POST', body: JSON.stringify(payload) }),
  updateEvent: (id: number, payload: Record<string, unknown>) =>
    request<{ ok: boolean }>(`/api/events/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  archiveEvent: (id: number) => request<{ ok: boolean }>(`/api/events/${id}`, { method: 'DELETE' }),
  getEventAttendees: (id: number) =>
    request<{
      items: Array<{ userId: number; fullName: string; branch: string; semester: number; registeredAt: string }>;
    }>(`/api/events/${id}/attendees`),

  // Projects & Recruitment
  getProjects: (params: { search?: string; category?: string; status?: string; recruitment?: boolean; mine?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    if (params.status) qs.set('status', params.status);
    if (params.recruitment) qs.set('recruitment', '1');
    if (params.mine) qs.set('mine', '1');
    return request<{ items: ProjectItem[] }>(`/api/projects?${qs.toString()}`);
  },
  getProject: (id: number) => request<{ project: ProjectItem }>(`/api/projects/${id}`),
  createProject: (payload: Record<string, unknown>) =>
    request<{ id: number }>('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProject: (id: number, payload: Record<string, unknown>) =>
    request<{ ok: boolean }>(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  archiveProject: (id: number) => request<{ ok: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),
  applyToProject: (id: number, payload: Record<string, unknown>) =>
    request<{ id: number }>(`/api/projects/${id}/apply`, { method: 'POST', body: JSON.stringify(payload) }),
  getProjectApplications: (id: number) =>
    request<{ items: ProjectApplicationItem[] }>(`/api/projects/${id}/applications`),
  reviewProjectApplication: (projectId: number, appId: number, status: 'Under Review' | 'Accepted' | 'Rejected') =>
    request<{ ok: boolean }>(`/api/projects/${projectId}/applications/${appId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  getMyApplications: () => request<{ items: MyApplicationItem[] }>('/api/projects/mine/applications'),
  withdrawApplication: (appId: number) =>
    request<{ ok: boolean }>(`/api/projects/mine/applications/${appId}`, { method: 'DELETE' }),

  // Discussion (Discord-style realtime channels)
  getDiscussionChannels: () =>
    request<{ items: DiscussionChannel[]; onlineIds: number[] }>('/api/discussion/channels'),
  createDiscussionChannel: (payload: { name: string; category: string; topic: string; isReadonly?: boolean }) =>
    request<{ channel: DiscussionChannel }>('/api/discussion/channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getDiscussionMembers: () =>
    request<{ items: DiscussionMember[] }>('/api/discussion/members'),
  getDiscussionMessages: (slug: string, params: { search?: string; pinned?: boolean } = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.pinned) qs.set('pinned', '1');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ items: DiscussionMessage[] }>(
      `/api/discussion/channels/${encodeURIComponent(slug)}/messages${suffix}`
    );
  },
  sendDiscussionMessage: (slug: string, payload: { content: string; replyToId?: number | null }) =>
    request<{ message: DiscussionMessage }>(`/api/discussion/channels/${encodeURIComponent(slug)}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  editDiscussionMessage: (id: number, content: string) =>
    request<{ message: DiscussionMessage }>(`/api/discussion/messages/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    }),
  deleteDiscussionMessage: (id: number) =>
    request<{ ok: boolean }>(`/api/discussion/messages/${id}`, { method: 'DELETE' }),
  toggleDiscussionReaction: (id: number, emoji: string) =>
    request<{ reactions: Array<{ emoji: string; count: number; reactedByMe: boolean }> }>(
      `/api/discussion/messages/${id}/reactions`,
      {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      }
    ),
  togglePinDiscussionMessage: (id: number) =>
    request<{ isPinned: boolean }>(`/api/discussion/messages/${id}/pin`, { method: 'PATCH' }),

  // Leaderboard & Coding Platforms
  getLeaderboard: (params: { category?: string; search?: string; branch?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set('category', params.category);
    if (params.search) qs.set('search', params.search);
    if (params.branch) qs.set('branch', params.branch);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      category: string;
      items: LeaderboardEntry[];
      myEntry: LeaderboardEntry | null;
      branches: string[];
      platforms: CodingPlatformMeta[];
    }>(`/api/leaderboard${suffix}`);
  },
  getMyCodingProfiles: () =>
    request<{ items: CodingProfileItem[]; platforms: CodingPlatformMeta[] }>('/api/leaderboard/me'),
  saveCodingProfile: (payload: {
    platform: CodingPlatformId;
    handle: string;
    solvedCount?: number;
    rating?: number;
    rankLabel?: string;
    reposCount?: number;
    streakDays?: number;
  }) =>
    request<{ profile: CodingProfileItem }>('/api/leaderboard/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteCodingProfile: (platform: CodingPlatformId) =>
    request<{ ok: boolean }>(`/api/leaderboard/me/${encodeURIComponent(platform)}`, {
      method: 'DELETE',
    }),
  syncCodingProfile: (platform: CodingPlatformId) =>
    request<{ profile: CodingProfileItem }>(`/api/leaderboard/me/${encodeURIComponent(platform)}/sync`, {
      method: 'POST',
    }),

  // Admin
  getAdminOverview: () => request<AdminOverview>('/api/admin/overview'),
  getAdminStudents: () => request<{ items: AdminStudentRow[] }>('/api/admin/students'),
  moderateStudent: (id: number, payload: { isActive?: boolean; role?: 'STUDENT' | 'ADMIN' }) =>
    request<{ ok: boolean }>(`/api/admin/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};
