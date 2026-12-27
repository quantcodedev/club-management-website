import { Router } from 'express';
import db, { withTransaction } from '../config/db.ts';
import { optionalAuth, requireAuth } from '../middleware/auth.ts';
import { createNotification, logAudit } from '../services/auditService.ts';
import { isValidHttpUrl, parseStringArray, safeJsonParseArray, sanitizeString } from '../utils/validators.ts';

const router = Router();

const VALID_CATEGORIES = new Set([
  'Artificial Intelligence',
  'Machine Learning',
  'Web Development',
  'Mobile Development',
  'Data Science',
  'Cybersecurity',
  'Robotics',
  'IoT',
  'Blockchain',
  'Cloud Computing',
  'Other',
]);

const VALID_STATUSES = new Set(['Idea', 'Planning', 'In Development', 'Testing', 'Completed']);

router.get('/mine/applications', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT pa.id, pa.project_id, pa.introduction, pa.skills_to_contribute, pa.motivation,
              pa.github_url, pa.portfolio_url, pa.consent_share_contact, pa.status,
              pa.created_at, pa.updated_at,
              p.title as project_title, p.category as project_category, p.status as project_status,
              p.recruitment_open, u.full_name as owner_name, u.id as owner_id
       FROM project_applications pa
       JOIN projects p ON p.id = pa.project_id
       JOIN users u ON u.id = p.owner_id
       WHERE pa.applicant_id = ? AND p.is_archived = 0
       ORDER BY pa.created_at DESC`
    )
    .all(req.user!.id) as Array<{
    id: number;
    project_id: number;
    introduction: string;
    skills_to_contribute: string;
    motivation: string;
    github_url: string;
    portfolio_url: string;
    consent_share_contact: number;
    status: string;
    created_at: string;
    updated_at: string;
    project_title: string;
    project_category: string;
    project_status: string;
    recruitment_open: number;
    owner_name: string;
    owner_id: number;
  }>;

  res.json({
    items: rows.map((r) => ({
      id: r.id,
      projectId: r.project_id,
      projectTitle: r.project_title,
      projectCategory: r.project_category,
      projectStatus: r.project_status,
      recruitmentOpen: r.recruitment_open === 1,
      ownerId: r.owner_id,
      ownerName: r.owner_name,
      introduction: r.introduction,
      skillsToContribute: r.skills_to_contribute,
      motivation: r.motivation,
      githubUrl: r.github_url,
      portfolioUrl: r.portfolio_url,
      consentShareContact: r.consent_share_contact === 1,
      status: r.status,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })),
  });
});

router.delete('/mine/applications/:appId', requireAuth, (req, res) => {
  const appId = Number(req.params.appId);
  const existing = db
    .prepare('SELECT id, applicant_id, status FROM project_applications WHERE id = ?')
    .get(appId) as { id: number; applicant_id: number; status: string } | undefined;

  if (!existing || existing.applicant_id !== req.user!.id) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  if (existing.status !== 'Pending' && existing.status !== 'Under Review') {
    res.status(400).json({ error: 'Only pending or under-review applications can be withdrawn.' });
    return;
  }

  db.prepare("UPDATE project_applications SET status = 'Withdrawn', updated_at = datetime('now') WHERE id = ?").run(
    appId
  );
  res.json({ ok: true });
});

router.get('/', optionalAuth, (req, res) => {
  const search = sanitizeString(req.query.search, 120).toLowerCase();
  const category = sanitizeString(req.query.category, 60);
  const status = sanitizeString(req.query.status, 40);
  const recruitmentOnly = req.query.recruitment === '1';
  const mineOnly = req.query.mine === '1';
  const viewerId = req.user?.id ?? null;
  const isAdmin = req.user?.role === 'ADMIN';

  const conditions: string[] = ['p.is_archived = 0'];
  const params: Array<string | number> = [];

  if (category) {
    conditions.push('p.category = ?');
    params.push(category);
  }
  if (status) {
    conditions.push('p.status = ?');
    params.push(status);
  }
  if (recruitmentOnly) {
    conditions.push("p.recruitment_open = 1 AND p.status != 'Completed'");
  }
  if (mineOnly) {
    if (!viewerId) {
      res.json({ items: [] });
      return;
    }
    conditions.push(
      '(p.owner_id = ? OR EXISTS (SELECT 1 FROM project_members pm2 WHERE pm2.project_id = p.id AND pm2.user_id = ?))'
    );
    params.push(viewerId, viewerId);
  }
  if (search) {
    conditions.push('(LOWER(p.title) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.tech_stack) LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const selectParams: Array<string | number> = [];
  if (viewerId !== null) {
    selectParams.push(viewerId, viewerId);
  }

  const rows = db
    .prepare(
      `SELECT p.id, p.owner_id, p.title, p.short_description, p.detailed_description,
              p.category, p.tech_stack, p.status, p.recruitment_open,
              p.github_url, p.live_demo_url, p.docs_url, p.created_at,
              u.full_name as owner_name,
              (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) as team_size,
              (SELECT COUNT(*) FROM project_applications pa WHERE pa.project_id = p.id AND pa.status != 'Withdrawn') as applications_count,
              (SELECT COUNT(*) FROM project_applications pa WHERE pa.project_id = p.id AND pa.status IN ('Pending', 'Under Review')) as pending_applications_count
              ${
                viewerId !== null
                  ? `,
              EXISTS (SELECT 1 FROM project_members pmv WHERE pmv.project_id = p.id AND pmv.user_id = ?) as is_member,
              (SELECT pav.status FROM project_applications pav WHERE pav.project_id = p.id AND pav.applicant_id = ? AND pav.status != 'Withdrawn' LIMIT 1) as my_application_status`
                  : ''
              }
       FROM projects p
       JOIN users u ON u.id = p.owner_id
       ${whereClause}
       ORDER BY p.created_at DESC, p.id DESC`
    )
    .all(...selectParams, ...params) as Array<{
    id: number;
    owner_id: number;
    title: string;
    short_description: string;
    detailed_description: string;
    category: string;
    tech_stack: string;
    status: string;
    recruitment_open: number;
    github_url: string;
    live_demo_url: string;
    docs_url: string;
    created_at: string;
    owner_name: string;
    team_size: number;
    applications_count: number;
    pending_applications_count: number;
    is_member?: number;
    my_application_status?: string | null;
  }>;

  res.json({
    items: rows.map((p) => {
      const isOwner = viewerId !== null && p.owner_id === viewerId;
      const canSeeCounts = isOwner || isAdmin;
      return {
        id: p.id,
        ownerId: p.owner_id,
        ownerName: p.owner_name,
        title: p.title,
        shortDescription: p.short_description,
        detailedDescription: p.detailed_description,
        category: p.category,
        techStack: safeJsonParseArray(p.tech_stack),
        status: p.status,
        recruitmentOpen: p.recruitment_open === 1 && p.status !== 'Completed',
        githubUrl: p.github_url,
        liveDemoUrl: p.live_demo_url,
        docsUrl: p.docs_url,
        teamSize: p.team_size,
        createdAt: p.created_at,
        isOwner,
        isMember: viewerId !== null && p.is_member === 1,
        myApplicationStatus: viewerId !== null ? p.my_application_status || null : null,
        applicationsCount: canSeeCounts ? p.applications_count : undefined,
        pendingApplicationsCount: canSeeCounts ? p.pending_applications_count : undefined,
      };
    }),
  });
});

router.get('/:id', optionalAuth, (req, res) => {
  const projectId = Number(req.params.id);
  const p = db
    .prepare(
      `SELECT p.*, u.full_name as owner_name, sp.branch as owner_branch, sp.semester as owner_semester
       FROM projects p
       JOIN users u ON u.id = p.owner_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE p.id = ? AND p.is_archived = 0`
    )
    .get(projectId) as
    | {
        id: number;
        owner_id: number;
        title: string;
        short_description: string;
        detailed_description: string;
        category: string;
        tech_stack: string;
        status: string;
        recruitment_open: number;
        github_url: string;
        live_demo_url: string;
        docs_url: string;
        created_at: string;
        owner_name: string;
        owner_branch: string;
        owner_semester: number;
      }
    | undefined;

  if (!p) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }

  const members = db
    .prepare(
      `SELECT pm.user_id, pm.role_label, pm.joined_at, u.full_name, sp.branch, sp.semester, sp.avatar_tone
       FROM project_members pm
       JOIN users u ON u.id = pm.user_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE pm.project_id = ?
       ORDER BY pm.joined_at ASC`
    )
    .all(projectId) as Array<{
    user_id: number;
    role_label: string;
    joined_at: string;
    full_name: string;
    branch: string;
    semester: number;
    avatar_tone: string;
  }>;

  let myApplication: { id: number; status: string } | null = null;
  if (req.user) {
    const appRow = db
      .prepare("SELECT id, status FROM project_applications WHERE project_id = ? AND applicant_id = ? AND status != 'Withdrawn'")
      .get(projectId, req.user.id) as { id: number; status: string } | undefined;
    if (appRow) myApplication = appRow;
  }

  const isOwner = req.user?.id === p.owner_id;
  const isMember = req.user ? members.some((m) => m.user_id === req.user!.id) : false;

  res.json({
    project: {
      id: p.id,
      ownerId: p.owner_id,
      ownerName: p.owner_name,
      ownerBranch: p.owner_branch || '',
      ownerSemester: p.owner_semester || 1,
      title: p.title,
      shortDescription: p.short_description,
      detailedDescription: p.detailed_description,
      category: p.category,
      techStack: safeJsonParseArray(p.tech_stack),
      status: p.status,
      recruitmentOpen: p.recruitment_open === 1 && p.status !== 'Completed',
      githubUrl: p.github_url,
      liveDemoUrl: p.live_demo_url,
      docsUrl: p.docs_url,
      createdAt: p.created_at,
      teamSize: members.length,
      members: members.map((m) => ({
        userId: m.user_id,
        fullName: m.full_name,
        roleLabel: m.role_label,
        branch: m.branch || '',
        semester: m.semester || 1,
        avatarTone: m.avatar_tone || '#D94E28',
        joinedAt: m.joined_at,
      })),
      isOwner,
      isMember,
      myApplication,
    },
  });
});

router.post('/', requireAuth, (req, res) => {
  const title = sanitizeString(req.body?.title, 180);
  const shortDescription = sanitizeString(req.body?.shortDescription, 320);
  const detailedDescription = sanitizeString(req.body?.detailedDescription, 5000);
  const category = sanitizeString(req.body?.category, 60);
  const status = sanitizeString(req.body?.status, 40) || 'In Development';
  const techStack = parseStringArray(req.body?.techStack);
  const recruitmentOpen = req.body?.recruitmentOpen !== false && status !== 'Completed' ? 1 : 0;
  const githubUrl = sanitizeString(req.body?.githubUrl, 300);
  const liveDemoUrl = sanitizeString(req.body?.liveDemoUrl, 300);
  const docsUrl = sanitizeString(req.body?.docsUrl, 300);

  if (title.length < 3 || shortDescription.length < 10 || !VALID_CATEGORIES.has(category) || !VALID_STATUSES.has(status)) {
    res.status(400).json({ error: 'Valid title, short description, category, and status are required.' });
    return;
  }

  if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(liveDemoUrl) || !isValidHttpUrl(docsUrl)) {
    res.status(400).json({ error: 'Project URLs must start with http:// or https://.' });
    return;
  }

  const projectId = withTransaction(() => {
    const result = db
      .prepare(
        `INSERT INTO projects
         (owner_id, title, short_description, detailed_description, category, tech_stack, status, recruitment_open, github_url, live_demo_url, docs_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user!.id,
        title,
        shortDescription,
        detailedDescription || shortDescription,
        category,
        JSON.stringify(techStack),
        status,
        recruitmentOpen,
        githubUrl,
        liveDemoUrl,
        docsUrl
      );

    const id = Number(result.lastInsertRowid);
    db.prepare("INSERT INTO project_members (project_id, user_id, role_label) VALUES (?, ?, 'Project Lead')").run(
      id,
      req.user!.id
    );
    logAudit(req.user!.id, 'PROJECT_CREATE', 'project', id, `Created project: ${title}`);
    return id;
  });

  res.status(201).json({ id: projectId });
});

router.put('/:id', requireAuth, (req, res) => {
  const projectId = Number(req.params.id);
  const existing = db.prepare('SELECT id, owner_id FROM projects WHERE id = ? AND is_archived = 0').get(projectId) as
    | { id: number; owner_id: number }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (existing.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only the project owner or an administrator can edit this project.' });
    return;
  }

  const title = sanitizeString(req.body?.title, 180);
  const shortDescription = sanitizeString(req.body?.shortDescription, 320);
  const detailedDescription = sanitizeString(req.body?.detailedDescription, 5000);
  const category = sanitizeString(req.body?.category, 60);
  const status = sanitizeString(req.body?.status, 40) || 'In Development';
  const techStack = parseStringArray(req.body?.techStack);
  const recruitmentOpen = Boolean(req.body?.recruitmentOpen) && status !== 'Completed' ? 1 : 0;
  const githubUrl = sanitizeString(req.body?.githubUrl, 300);
  const liveDemoUrl = sanitizeString(req.body?.liveDemoUrl, 300);
  const docsUrl = sanitizeString(req.body?.docsUrl, 300);

  if (title.length < 3 || shortDescription.length < 10 || !VALID_CATEGORIES.has(category) || !VALID_STATUSES.has(status)) {
    res.status(400).json({ error: 'Valid title, short description, category, and status are required.' });
    return;
  }

  if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(liveDemoUrl) || !isValidHttpUrl(docsUrl)) {
    res.status(400).json({ error: 'Project URLs must start with http:// or https://.' });
    return;
  }

  db.prepare(
    `UPDATE projects
     SET title = ?, short_description = ?, detailed_description = ?, category = ?, tech_stack = ?,
         status = ?, recruitment_open = ?, github_url = ?, live_demo_url = ?, docs_url = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title,
    shortDescription,
    detailedDescription || shortDescription,
    category,
    JSON.stringify(techStack),
    status,
    recruitmentOpen,
    githubUrl,
    liveDemoUrl,
    docsUrl,
    projectId
  );

  logAudit(req.user!.id, 'PROJECT_UPDATE', 'project', projectId, `Updated project: ${title}`);
  res.json({ ok: true });
});

router.delete('/:id', requireAuth, (req, res) => {
  const projectId = Number(req.params.id);
  const existing = db.prepare('SELECT id, owner_id, title FROM projects WHERE id = ? AND is_archived = 0').get(projectId) as
    | { id: number; owner_id: number; title: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (existing.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only the project owner or an administrator can archive this project.' });
    return;
  }

  db.prepare("UPDATE projects SET is_archived = 1, recruitment_open = 0, updated_at = datetime('now') WHERE id = ?").run(
    projectId
  );
  logAudit(req.user!.id, 'PROJECT_ARCHIVE', 'project', projectId, `Archived project: ${existing.title}`);
  res.json({ ok: true });
});

const handleRecruitApply = (req: any, res: any) => {
  const projectId = Number(req.params.id);
  const applicantId = req.user!.id;

  const introduction = sanitizeString(req.body?.introduction, 1500);
  const skillsToContribute = sanitizeString(req.body?.skillsToContribute, 600);
  const motivation = sanitizeString(req.body?.motivation, 1500) || introduction;
  const githubUrl = sanitizeString(req.body?.githubUrl, 300);
  const portfolioUrl = sanitizeString(req.body?.portfolioUrl, 300);
  const consentShareContact = Boolean(req.body?.consentShareContact) ? 1 : 0;

  if (introduction.length < 5 || skillsToContribute.length < 2 || motivation.length < 5) {
    res.status(400).json({ error: 'Please share a brief intro and the skills you want to contribute.' });
    return;
  }
  if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(portfolioUrl)) {
    res.status(400).json({ error: 'GitHub and Portfolio links must be valid http:// or https:// URLs.' });
    return;
  }

  try {
    const applicationId = withTransaction(() => {
      const project = db
        .prepare('SELECT id, owner_id, title, status, recruitment_open, is_archived FROM projects WHERE id = ?')
        .get(projectId) as
        | {
            id: number;
            owner_id: number;
            title: string;
            status: string;
            recruitment_open: number;
            is_archived: number;
          }
        | undefined;

      if (!project || project.is_archived === 1) {
        throw { status: 404, message: 'Project not found.' };
      }
      if (project.owner_id === applicantId) {
        throw { status: 400, message: 'Project owners cannot apply to their own project.' };
      }
      if (project.status === 'Completed' || project.recruitment_open !== 1) {
        throw { status: 400, message: 'Recruitment is currently closed for this project.' };
      }

      const memberCheck = db
        .prepare('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?')
        .get(projectId, applicantId);
      if (memberCheck) {
        throw { status: 409, message: 'You are already a member of this project team.' };
      }

      const existingApp = db
        .prepare('SELECT id, status FROM project_applications WHERE project_id = ? AND applicant_id = ?')
        .get(projectId, applicantId) as { id: number; status: string } | undefined;

      if (existingApp && existingApp.status !== 'Withdrawn') {
        throw { status: 409, message: 'You have already submitted an application to this project.' };
      }

      let appId: number;
      if (existingApp) {
        db.prepare(
          `UPDATE project_applications
           SET introduction = ?, skills_to_contribute = ?, motivation = ?, github_url = ?, portfolio_url = ?,
               consent_share_contact = ?, status = 'Pending', reviewed_by = NULL, reviewed_at = NULL, updated_at = datetime('now')
           WHERE id = ?`
        ).run(introduction, skillsToContribute, motivation, githubUrl, portfolioUrl, consentShareContact, existingApp.id);
        appId = existingApp.id;
      } else {
        const insertRes = db
          .prepare(
            `INSERT INTO project_applications
             (project_id, applicant_id, introduction, skills_to_contribute, motivation, github_url, portfolio_url, consent_share_contact, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Pending')`
          )
          .run(projectId, applicantId, introduction, skillsToContribute, motivation, githubUrl, portfolioUrl, consentShareContact);
        appId = Number(insertRes.lastInsertRowid);
      }

      createNotification(
        project.owner_id,
        'APPLICATION_RECEIVED',
        `Recruit request for ${project.title}`,
        `${req.user!.fullName} wants to join "${project.title}" (${skillsToContribute.slice(0, 80)}).`,
        'projects'
      );

      return appId;
    });

    res.status(201).json({ id: applicationId });
  } catch (err: any) {
    if (err?.status) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
};

router.post('/:id/apply', requireAuth, handleRecruitApply);
router.post('/:id/recruit', requireAuth, handleRecruitApply);

router.get('/:id/applications', requireAuth, (req, res) => {
  const projectId = Number(req.params.id);
  const project = db.prepare('SELECT id, owner_id FROM projects WHERE id = ? AND is_archived = 0').get(projectId) as
    | { id: number; owner_id: number }
    | undefined;

  if (!project) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  if (project.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
    res.status(403).json({ error: 'Only the project owner can view recruitment applications.' });
    return;
  }

  const rows = db
    .prepare(
      `SELECT pa.id, pa.applicant_id, pa.introduction, pa.skills_to_contribute, pa.motivation,
              pa.github_url, pa.portfolio_url, pa.consent_share_contact, pa.status, pa.created_at,
              u.full_name, u.email, sp.branch, sp.semester, sp.skills, sp.interests,
              COALESCE(pr.show_email, 0) as show_email
       FROM project_applications pa
       JOIN users u ON u.id = pa.applicant_id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       LEFT JOIN student_privacy_settings pr ON pr.user_id = u.id
       WHERE pa.project_id = ? AND pa.status != 'Withdrawn'
       ORDER BY pa.created_at DESC`
    )
    .all(projectId) as Array<{
    id: number;
    applicant_id: number;
    introduction: string;
    skills_to_contribute: string;
    motivation: string;
    github_url: string;
    portfolio_url: string;
    consent_share_contact: number;
    status: string;
    created_at: string;
    full_name: string;
    email: string;
    branch: string;
    semester: number;
    skills: string;
    interests: string;
    show_email: number;
  }>;

  res.json({
    items: rows.map((r) => {
      // Strictly protect private contact email unless explicitly consented on acceptance or public profile
      const allowContactEmail =
        r.show_email === 1 || (r.consent_share_contact === 1 && r.status === 'Accepted');
      return {
        id: r.id,
        applicantId: r.applicant_id,
        applicantName: r.full_name,
        applicantBranch: r.branch || '',
        applicantSemester: r.semester || 1,
        applicantSkills: safeJsonParseArray(r.skills),
        applicantInterests: safeJsonParseArray(r.interests),
        introduction: r.introduction,
        skillsToContribute: r.skills_to_contribute,
        motivation: r.motivation,
        githubUrl: r.github_url,
        portfolioUrl: r.portfolio_url,
        consentShareContact: r.consent_share_contact === 1,
        consentedEmail: allowContactEmail ? r.email : null,
        status: r.status,
        createdAt: r.created_at,
      };
    }),
  });
});

router.patch('/:id/applications/:appId', requireAuth, (req, res) => {
  const projectId = Number(req.params.id);
  const appId = Number(req.params.appId);
  const newStatus = sanitizeString(req.body?.status, 40);

  if (!['Under Review', 'Accepted', 'Rejected'].includes(newStatus)) {
    res.status(400).json({ error: 'Invalid status. Use Under Review, Accepted, or Rejected.' });
    return;
  }

  try {
    withTransaction(() => {
      const project = db
        .prepare('SELECT id, owner_id, title FROM projects WHERE id = ? AND is_archived = 0')
        .get(projectId) as { id: number; owner_id: number; title: string } | undefined;

      if (!project) {
        throw { status: 404, message: 'Project not found.' };
      }
      if (project.owner_id !== req.user!.id && req.user!.role !== 'ADMIN') {
        throw { status: 403, message: 'Only the project owner can review applications.' };
      }

      const appRow = db
        .prepare('SELECT id, applicant_id, status FROM project_applications WHERE id = ? AND project_id = ?')
        .get(appId, projectId) as { id: number; applicant_id: number; status: string } | undefined;

      if (!appRow) {
        throw { status: 404, message: 'Application not found.' };
      }

      db.prepare(
        `UPDATE project_applications
         SET status = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      ).run(newStatus, req.user!.id, appId);

      if (newStatus === 'Accepted') {
        db.prepare(
          `INSERT INTO project_members (project_id, user_id, role_label)
           VALUES (?, ?, 'Contributor')
           ON CONFLICT(project_id, user_id) DO NOTHING`
        ).run(projectId, appRow.applicant_id);
      }

      createNotification(
        appRow.applicant_id,
        'APPLICATION_UPDATED',
        `Application ${newStatus}: ${project.title}`,
        `Your application to "${project.title}" was marked as ${newStatus}.`,
        'applications'
      );

      logAudit(
        req.user!.id,
        'APPLICATION_REVIEW',
        'project_application',
        appId,
        `Set application #${appId} on project #${projectId} to ${newStatus}`
      );
    });

    res.json({ ok: true });
  } catch (err: any) {
    if (err?.status) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    throw err;
  }
});

export default router;
