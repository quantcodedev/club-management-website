import db from '../config/db.ts';
import type { AuthUser } from '../middleware/auth.ts';
import { safeJsonParseArray } from '../utils/validators.ts';

export interface PublicSocialLink {
  platform: string;
  value: string;
  isVisible?: boolean;
}

export interface NetworkMemberDTO {
  id: number;
  fullName: string;
  role: 'STUDENT' | 'ADMIN';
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
  socialLinks: PublicSocialLink[];
  projectsCount: number;
}

interface RawMemberRow {
  id: number;
  full_name: string;
  email: string;
  role: 'STUDENT' | 'ADMIN';
  bio: string;
  branch: string;
  semester: number;
  technical_domains: string;
  skills: string;
  interests: string;
  expertise: string;
  current_activities: string;
  avatar_tone: string;
  profile_visibility: 'PUBLIC' | 'MEMBERS' | 'PRIVATE';
  show_email: number;
}

export function getVisibleNetworkMembers(
  viewer: AuthUser | undefined,
  filters: {
    search?: string;
    branch?: string;
    semester?: number;
    domain?: string;
    limit?: number;
    offset?: number;
  }
): { items: NetworkMemberDTO[]; total: number } {
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role,
              p.bio, p.branch, p.semester, p.technical_domains, p.skills, p.interests,
              p.expertise, p.current_activities, p.avatar_tone,
              COALESCE(pr.profile_visibility, 'PUBLIC') as profile_visibility,
              COALESCE(pr.show_email, 0) as show_email
       FROM users u
       JOIN student_profiles p ON p.user_id = u.id
       LEFT JOIN student_privacy_settings pr ON pr.user_id = u.id
       WHERE u.is_active = 1
       ORDER BY u.full_name ASC`
    )
    .all() as unknown as RawMemberRow[];

  const socialRows = db
    .prepare('SELECT user_id, platform, value, is_visible FROM student_social_links')
    .all() as unknown as Array<{ user_id: number; platform: string; value: string; is_visible: number }>;

  const projectCountRows = db
    .prepare(
      `SELECT user_id, COUNT(DISTINCT project_id) as cnt
       FROM (
         SELECT owner_id as user_id, id as project_id FROM projects WHERE is_archived = 0
         UNION
         SELECT pm.user_id, pm.project_id FROM project_members pm
         JOIN projects p ON p.id = pm.project_id WHERE p.is_archived = 0
       )
       GROUP BY user_id`
    )
    .all() as unknown as Array<{ user_id: number; cnt: number }>;

  const projectCounts = new Map(projectCountRows.map((r) => [r.user_id, r.cnt]));
  const socialByUser = new Map<number, Array<{ platform: string; value: string; is_visible: number }>>();
  for (const s of socialRows) {
    const list = socialByUser.get(s.user_id) || [];
    list.push(s);
    socialByUser.set(s.user_id, list);
  }

  const searchLower = (filters.search || '').trim().toLowerCase();
  const branchFilter = (filters.branch || '').trim();
  const domainFilter = (filters.domain || '').trim().toLowerCase();
  const semesterFilter = filters.semester;

  const filtered: NetworkMemberDTO[] = [];

  for (const row of rows) {
    const isSelf = viewer?.id === row.id;
    if (row.profile_visibility === 'PRIVATE' && !isSelf) continue;
    if (row.profile_visibility === 'MEMBERS' && !viewer) continue;

    const skills = safeJsonParseArray(row.skills);
    const interests = safeJsonParseArray(row.interests);
    const technicalDomains = safeJsonParseArray(row.technical_domains);

    if (branchFilter && row.branch !== branchFilter) continue;
    if (semesterFilter && row.semester !== semesterFilter) continue;
    if (domainFilter && !technicalDomains.some((d) => d.toLowerCase() === domainFilter)) continue;

    if (searchLower) {
      const haystack = [
        row.full_name,
        row.bio,
        row.branch,
        row.expertise,
        ...skills,
        ...interests,
        ...technicalDomains,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(searchLower)) continue;
    }

    const rawSocials = socialByUser.get(row.id) || [];
    const visibleSocials: PublicSocialLink[] = rawSocials
      .filter((s) => s.value.trim().length > 0 && (isSelf || s.is_visible === 1))
      .map((s) => ({
        platform: s.platform,
        value: s.value,
        ...(isSelf ? { isVisible: s.is_visible === 1 } : {}),
      }));

    // Strict server-side email privacy protection
    const canViewEmail = isSelf || row.show_email === 1;

    filtered.push({
      id: row.id,
      fullName: row.full_name,
      role: row.role,
      bio: row.bio,
      branch: row.branch,
      semester: row.semester,
      technicalDomains,
      skills,
      interests,
      expertise: row.expertise,
      currentActivities: row.current_activities,
      avatarTone: row.avatar_tone,
      profileVisibility: row.profile_visibility,
      showEmail: row.show_email === 1,
      email: canViewEmail ? row.email : null,
      socialLinks: visibleSocials,
      projectsCount: projectCounts.get(row.id) || 0,
    });
  }

  const total = filtered.length;
  const offset = Math.max(0, filters.offset || 0);
  const limit = Math.min(50, Math.max(1, filters.limit || 24));

  return {
    items: filtered.slice(offset, offset + limit),
    total,
  };
}

export function getNetworkMemberById(
  targetUserId: number,
  viewer: AuthUser | undefined
): NetworkMemberDTO | null {
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role,
              p.bio, p.branch, p.semester, p.technical_domains, p.skills, p.interests,
              p.expertise, p.current_activities, p.avatar_tone,
              COALESCE(pr.profile_visibility, 'PUBLIC') as profile_visibility,
              COALESCE(pr.show_email, 0) as show_email
       FROM users u
       JOIN student_profiles p ON p.user_id = u.id
       LEFT JOIN student_privacy_settings pr ON pr.user_id = u.id
       WHERE u.id = ? AND u.is_active = 1`
    )
    .get(targetUserId) as RawMemberRow | undefined;

  if (!row) return null;

  const isSelf = viewer?.id === row.id;
  if (row.profile_visibility === 'PRIVATE' && !isSelf) return null;
  if (row.profile_visibility === 'MEMBERS' && !viewer) return null;

  const socialRows = db
    .prepare('SELECT platform, value, is_visible FROM student_social_links WHERE user_id = ?')
    .all(row.id) as unknown as Array<{ platform: string; value: string; is_visible: number }>;

  const visibleSocials: PublicSocialLink[] = socialRows
    .filter((s) => (isSelf ? true : s.value.trim().length > 0 && s.is_visible === 1))
    .map((s) => ({
      platform: s.platform,
      value: s.value,
      ...(isSelf ? { isVisible: s.is_visible === 1 } : {}),
    }));

  const projCount = db
    .prepare(
      `SELECT COUNT(DISTINCT project_id) as cnt FROM (
         SELECT id as project_id FROM projects WHERE owner_id = ? AND is_archived = 0
         UNION
         SELECT pm.project_id FROM project_members pm JOIN projects p ON p.id = pm.project_id
         WHERE pm.user_id = ? AND p.is_archived = 0
       )`
    )
    .get(row.id, row.id) as { cnt: number };

  const canViewEmail = isSelf || row.show_email === 1;

  return {
    id: row.id,
    fullName: row.full_name,
    role: row.role,
    bio: row.bio,
    branch: row.branch,
    semester: row.semester,
    technicalDomains: safeJsonParseArray(row.technical_domains),
    skills: safeJsonParseArray(row.skills),
    interests: safeJsonParseArray(row.interests),
    expertise: row.expertise,
    currentActivities: row.current_activities,
    avatarTone: row.avatar_tone,
    profileVisibility: row.profile_visibility,
    showEmail: row.show_email === 1,
    email: canViewEmail ? row.email : null,
    socialLinks: visibleSocials,
    projectsCount: projCount.cnt,
  };
}
