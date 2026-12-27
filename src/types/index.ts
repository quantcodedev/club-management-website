export type UserRole = 'STUDENT' | 'ADMIN';

export interface AuthUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
}

export interface SocialLinkItem {
  platform: 'email' | 'linkedin' | 'github' | 'x' | 'telegram' | 'discord' | 'reddit' | 'portfolio' | 'website' | string;
  value: string;
  isVisible?: boolean;
}

export interface NetworkMember {
  id: number;
  fullName: string;
  role: UserRole;
  bio: string;
  branch: string;
  semester: number;
  technicalDomains: string[];
  skills: string[];
  interests: string[];
  expertise: string;
  currentActivities: string;
  avatarTone: string;
  profileVisibility: 'PUBLIC' | 'MEMBERS' | 'PRIVATE';
  showEmail: boolean;
  email: string | null;
  socialLinks: SocialLinkItem[];
  projectsCount: number;
}

export interface ResourceItem {
  id: number;
  title: string;
  description: string;
  subject: string;
  semester: number;
  category: 'PYQ' | 'Notes' | 'Lab Manual' | 'Cheat Sheet' | 'Slides' | 'Project Report';
  fileName: string;
  mimeType: string;
  fileSize: number;
  downloadCount: number;
  isPublicPreview: boolean;
  uploadedBy: number;
  uploaderName: string;
  createdAt: string;
}

export interface NoticeItem {
  id: number;
  title: string;
  content: string;
  category: 'Announcement' | 'Exam & Academic' | 'Hackathon' | 'Workshop' | 'Club Operations';
  visibility: 'PUBLIC' | 'MEMBERS';
  status: 'PUBLISHED' | 'ARCHIVED';
  isPinned: boolean;
  publishedAt: string;
  authorName: string;
}

export interface EventItem {
  id: number;
  title: string;
  summary: string;
  description: string;
  category: string;
  eventDate: string;
  eventTime: string;
  venue: string;
  registrationDeadline: string;
  capacity: number;
  status: 'OPEN' | 'CLOSED' | 'COMPLETED' | 'ARCHIVED';
  registeredCount: number;
  isRegistered: boolean;
  organizerName?: string;
}

export interface ProjectMemberItem {
  userId: number;
  fullName: string;
  roleLabel: string;
  branch: string;
  semester: number;
  avatarTone: string;
  joinedAt: string;
}

export interface ProjectItem {
  id: number;
  ownerId: number;
  ownerName: string;
  ownerBranch?: string;
  ownerSemester?: number;
  title: string;
  shortDescription: string;
  detailedDescription: string;
  category: string;
  techStack: string[];
  status: 'Idea' | 'Planning' | 'In Development' | 'Testing' | 'Completed';
  recruitmentOpen: boolean;
  githubUrl: string;
  liveDemoUrl: string;
  docsUrl: string;
  teamSize: number;
  createdAt: string;
  members?: ProjectMemberItem[];
  isOwner?: boolean;
  isMember?: boolean;
  myApplicationStatus?: string | null;
  applicationsCount?: number;
  pendingApplicationsCount?: number;
  myApplication?: { id: number; status: string } | null;
}

export interface ProjectApplicationItem {
  id: number;
  applicantId: number;
  applicantName: string;
  applicantBranch: string;
  applicantSemester: number;
  applicantSkills: string[];
  applicantInterests: string[];
  introduction: string;
  skillsToContribute: string;
  motivation: string;
  githubUrl: string;
  portfolioUrl: string;
  consentShareContact: boolean;
  consentedEmail: string | null;
  status: 'Pending' | 'Under Review' | 'Accepted' | 'Rejected' | 'Withdrawn';
  createdAt: string;
}

export interface MyApplicationItem {
  id: number;
  projectId: number;
  projectTitle: string;
  projectCategory: string;
  projectStatus: string;
  recruitmentOpen: boolean;
  ownerId: number;
  ownerName: string;
  introduction: string;
  skillsToContribute: string;
  motivation: string;
  githubUrl: string;
  portfolioUrl: string;
  consentShareContact: boolean;
  status: 'Pending' | 'Under Review' | 'Accepted' | 'Rejected' | 'Withdrawn';
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  linkRoute: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    totalStudents: number;
    totalMembers: number;
    totalResources: number;
    totalNotices: number;
    totalEvents: number;
    totalRegistrations: number;
    totalProjects: number;
    openRecruitmentProjects: number;
  };
  recentActivity: Array<{
    id: number;
    action: string;
    entityType: string;
    entityId: number | null;
    details: string;
    actorName: string;
    createdAt: string;
  }>;
}

export interface AdminStudentRow {
  id: number;
  fullName: string;
  role: UserRole;
  isActive: boolean;
  branch: string;
  semester: number;
  profileVisibility: string;
  createdAt: string;
}

export interface DiscussionChannel {
  id: number;
  slug: string;
  name: string;
  category: string;
  topic: string;
  isReadonly: boolean;
  sortOrder: number;
  messageCount?: number;
  lastActivity?: string | null;
}

export interface DiscussionReaction {
  emoji: string;
  count: number;
  reactedByMe?: boolean;
}

export interface DiscussionReplyPreview {
  id: number;
  authorName: string;
  content: string;
}

export interface DiscussionMessage {
  id: number;
  channelId: number;
  authorId: number;
  authorName: string;
  authorRole: UserRole;
  authorBranch: string;
  authorSemester: number;
  authorTone: string;
  content: string;
  replyToId: number | null;
  replyPreview: DiscussionReplyPreview | null;
  isPinned: boolean;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
  reactions: DiscussionReaction[];
}

export interface DiscussionMember {
  id: number;
  fullName: string;
  role: UserRole;
  branch: string;
  semester: number;
  avatarTone: string;
  bio: string;
  online: boolean;
}

export type CodingPlatformId =
  | 'leetcode'
  | 'hackerrank'
  | 'codeforces'
  | 'codechef'
  | 'gfg'
  | 'github'
  | 'atcoder'
  | 'kaggle';

export interface CodingPlatformMeta {
  id: CodingPlatformId;
  name: string;
  shortCode: string;
  tagline: string;
  category: 'DSA & Interviews' | 'Competitive' | 'Open Source' | 'Data & ML';
  homeUrl: string;
  practiceUrl: string;
  profileUrlTemplate: string;
  supportsLiveSync: boolean;
  accentHex: string;
}

export interface CodingProfileItem {
  platform: CodingPlatformId;
  handle: string;
  profileUrl: string;
  solvedCount: number;
  rating: number;
  rankLabel: string;
  reposCount: number;
  streakDays: number;
  syncSource: 'SYNCED' | 'MANUAL';
  lastSyncedAt: string | null;
  updatedAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  fullName: string;
  role: UserRole;
  branch: string;
  semester: number;
  avatarTone: string;
  eventsCount: number;
  projectsCount: number;
  resourcesCount: number;
  messagesCount: number;
  totalSolved: number;
  totalRepos: number;
  bestStreak: number;
  clubXp: number;
  codingXp: number;
  totalScore: number;
  categoryScore: number;
  platforms: CodingProfileItem[];
}

export type AppView =
  | 'home'
  | 'about'
  | 'login'
  | 'register'
  | 'dashboard'
  | 'resources'
  | 'notices'
  | 'events'
  | 'registrations'
  | 'network'
  | 'projects'
  | 'applications'
  | 'discussion'
  | 'leaderboard'
  | 'profile'
  | 'admin';
