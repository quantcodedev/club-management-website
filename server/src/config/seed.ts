import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import db, { getUploadsDir, withTransaction } from './db.ts';

function ensureSeedFile(storedName: string, title: string, content: string): number {
  const filePath = path.join(getUploadsDir(), storedName);
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, content, 'utf-8');
  }
  return fs.statSync(filePath).size;
}

export function seedDatabaseIfEmpty(): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (existing.count > 0) {
    return;
  }

  const adminPass = bcrypt.hashSync('Admin@L33t2026', 10);
  const studentPass = bcrypt.hashSync('Student@L33t2026', 10);

  withTransaction(() => {
    const insertUser = db.prepare(
      'INSERT INTO users (full_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, 1)'
    );

    const harsh = insertUser.run('Harsh Sharma', 'harsh.admin@l33tl3g10n.edu', adminPass, 'ADMIN');
    const aanya = insertUser.run('Aanya Verma', 'aanya.verma@l33tl3g10n.edu', studentPass, 'STUDENT');
    const kabir = insertUser.run('Kabir Nair', 'kabir.nair@l33tl3g10n.edu', studentPass, 'STUDENT');
    const meera = insertUser.run('Meera Iyer', 'meera.iyer@l33tl3g10n.edu', studentPass, 'STUDENT');
    const rohan = insertUser.run('Rohan Kulkarni', 'rohan.k@l33tl3g10n.edu', studentPass, 'STUDENT');

    const harshId = Number(harsh.lastInsertRowid);
    const aanyaId = Number(aanya.lastInsertRowid);
    const kabirId = Number(kabir.lastInsertRowid);
    const meeraId = Number(meera.lastInsertRowid);
    const rohanId = Number(rohan.lastInsertRowid);

    const insertProfile = db.prepare(
      `INSERT INTO student_profiles
       (user_id, bio, branch, semester, technical_domains, skills, interests, expertise, current_activities, avatar_tone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    insertProfile.run(
      harshId,
      'Club Founder & Systems Lead. Focused on distributed backends, secure authentication architectures, and university open-source tooling.',
      'Computer Science & Engineering',
      7,
      JSON.stringify(['Web Development', 'Cybersecurity', 'Cloud Computing']),
      JSON.stringify(['Node.js', 'TypeScript', 'MySQL', 'Express', 'Linux', 'Docker']),
      JSON.stringify(['Systems Engineering', 'AppSec', 'Open Source']),
      'Backend Architecture & Security Hardening',
      'Leading L33TL3G10N Fall Architecture Cohort and reviewing student project proposals.',
      '#D94E28'
    );

    insertProfile.run(
      aanyaId,
      'ML researcher and full-stack developer building retrieval pipelines for academic lecture transcripts and exam archives.',
      'Computer Science & Engineering',
      6,
      JSON.stringify(['Artificial Intelligence', 'Machine Learning', 'Web Development']),
      JSON.stringify(['Python', 'PyTorch', 'TypeScript', 'React', 'PostgreSQL']),
      JSON.stringify(['NLP', 'Applied ML', 'Technical Writing']),
      'Retrieval-Augmented Generation & Evaluation',
      'Training lightweight embedding models on campus lab clusters.',
      '#5D6939'
    );

    insertProfile.run(
      kabirId,
      'Embedded systems and robotics builder working on autonomous rover telemetry and low-latency RF ground stations.',
      'Electronics & Communication',
      5,
      JSON.stringify(['Robotics', 'Cloud Computing']),
      JSON.stringify(['C++', 'ROS2', 'STM32', 'MQTT', 'Python']),
      JSON.stringify(['Autonomous Navigation', 'Firmware', 'Telemetry']),
      'Real-Time Sensor Fusion',
      'Preparing the autonomous rover stack for the inter-university robotics challenge.',
      '#171916'
    );

    insertProfile.run(
      meeraId,
      'Security enthusiast specializing in web exploitation, CTF infrastructure, and automated vulnerability scanning.',
      'Information Technology',
      6,
      JSON.stringify(['Cybersecurity', 'Competitive Programming']),
      JSON.stringify(['Rust', 'Go', 'Burp Suite', 'Linux', 'Wireshark']),
      JSON.stringify(['Capture The Flag', 'Cryptography', 'Network Defense']),
      'Web Application Penetration Testing',
      'Authoring binary exploitation challenges for the upcoming L33T CTF.',
      '#B83A18'
    );

    insertProfile.run(
      rohanId,
      'Data engineer and quantitative analyst exploring streaming pipelines, graph databases, and campus energy telemetry.',
      'Data Science & Engineering',
      4,
      JSON.stringify(['Data Science', 'Machine Learning', 'Blockchain']),
      JSON.stringify(['SQL', 'Python', 'Apache Kafka', 'dbt', 'Solidity']),
      JSON.stringify(['Data Engineering', 'Graph Analytics', 'Distributed Ledgers']),
      'Streaming ETL Pipelines',
      'Looking to join an interdisciplinary AI or Web3 build team this semester.',
      '#5E5C54'
    );

    const insertPrivacy = db.prepare(
      'INSERT INTO student_privacy_settings (user_id, profile_visibility, show_email) VALUES (?, ?, ?)'
    );
    insertPrivacy.run(harshId, 'PUBLIC', 0);
    insertPrivacy.run(aanyaId, 'PUBLIC', 0);
    insertPrivacy.run(kabirId, 'PUBLIC', 1);
    insertPrivacy.run(meeraId, 'MEMBERS', 0);
    insertPrivacy.run(rohanId, 'PUBLIC', 0);

    const insertSocial = db.prepare(
      'INSERT INTO student_social_links (user_id, platform, value, is_visible) VALUES (?, ?, ?, ?)'
    );
    insertSocial.run(harshId, 'github', 'https://github.com/harsh-l33tl3g10n', 1);
    insertSocial.run(harshId, 'linkedin', 'https://linkedin.com/in/harsh-sharma-tech', 1);
    insertSocial.run(harshId, 'portfolio', 'https://harshsharma.dev', 1);

    insertSocial.run(aanyaId, 'github', 'https://github.com/aanyaverma-ml', 1);
    insertSocial.run(aanyaId, 'linkedin', 'https://linkedin.com/in/aanya-verma', 1);
    insertSocial.run(aanyaId, 'x', 'https://x.com/aanya_ml', 1);

    insertSocial.run(kabirId, 'github', 'https://github.com/kabir-robotics', 1);
    insertSocial.run(kabirId, 'discord', 'kabir_ros2#4092', 1);
    insertSocial.run(kabirId, 'portfolio', 'https://kabirnair.io', 1);

    insertSocial.run(meeraId, 'github', 'https://github.com/meera-sec', 1);
    insertSocial.run(meeraId, 'telegram', 'https://t.me/meeractf', 0);

    insertSocial.run(rohanId, 'github', 'https://github.com/rohan-data', 1);
    insertSocial.run(rohanId, 'linkedin', 'https://linkedin.com/in/rohan-kulkarni', 1);

    // Seed real downloadable resource files
    const pyqSize = ensureSeedFile(
      'seed-os-pyq-2025.txt',
      'Operating Systems End-Semester PYQ 2025',
      `L33TL3G10N ACADEMIC ARCHIVE\nSubject: Operating Systems (CS-302)\nSemester: 5 | Category: Previous-Year Question Paper (2025)\n\nSECTION A — PROCESS SYNCHRONIZATION & DEADLOCKS\n1. Compare Peterson's solution with hardware Test-and-Set instructions under multicore memory ordering.\n2. Given 5 processes and 3 resource types, apply Banker's Algorithm to verify safe sequence eligibility.\n\nSECTION B — MEMORY & FILE SYSTEMS\n3. Derive effective access time for a two-level page table with 94% TLB hit ratio.\n4. Contrast ext4 journaling modes (writeback, ordered, journal) for crash consistency.\n`
    );
    const dsaSize = ensureSeedFile(
      'seed-dsa-cheatsheet.md',
      'Graphs & Dynamic Programming Reference',
      `# L33TL3G10N Study Notes: Graphs & DP\n\n## Shortest Paths\n- **Dijkstra**: O((V + E) log V) — non-negative weights only.\n- **Bellman-Ford**: O(V * E) — detects negative-weight cycles.\n- **Floyd-Warshall**: O(V^3) — all-pairs shortest paths.\n\n## DP State Compression\n- Bitmask DP for Hamiltonian paths (N <= 20).\n- Knuth & Divide-and-Conquer optimization for monotonic transitions.\n`
    );
    const dbSize = ensureSeedFile(
      'seed-dbms-normalization.md',
      'DBMS Normalization & Indexing Guide',
      `# Database Systems: Normalization & B+ Tree Indexing\n\n1. **1NF -> 3NF -> BCNF**: Eliminate partial, transitive, and non-superkey functional dependencies.\n2. **Composite Indexes**: Leftmost prefix rule determines index selectivity.\n3. **ACID & MVCC**: Read Committed vs Repeatable Read phantom prevention.\n`
    );
    const secSize = ensureSeedFile(
      'seed-appsec-lab.md',
      'OWASP Top 10 Practical Lab Manual',
      `# L33TL3G10N Security Lab Manual\n\n## Module 1: SQL Injection & Parameterized Queries\n- Never interpolate request parameters into SQL strings.\n- Enforce strict schema validation before repository calls.\n\n## Module 2: Session Security\n- HTTP-only cookies + SameSite=Lax + server-side session expiration.\n`
    );

    const insertResource = db.prepare(
      `INSERT INTO resources
       (title, description, subject, semester, category, file_name, stored_name, mime_type, file_size, uploaded_by, download_count, is_public_preview, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`
    );

    insertResource.run(
      'Operating Systems End-Semester PYQ (2025)',
      'Complete 2025 university end-semester examination paper covering synchronization, virtual memory, and filesystem internals.',
      'Operating Systems',
      5,
      'PYQ',
      'OS_EndSem_PYQ_2025.txt',
      'seed-os-pyq-2025.txt',
      'text/plain',
      pyqSize,
      harshId,
      42,
      1
    );
    insertResource.run(
      'Graphs & Dynamic Programming Field Guide',
      'Concise complexity matrix, recurrence patterns, and competitive programming templates curated by the CP chapter.',
      'Data Structures & Algorithms',
      3,
      'Cheat Sheet',
      'Graphs_DP_Field_Guide.md',
      'seed-dsa-cheatsheet.md',
      'text/markdown',
      dsaSize,
      meeraId,
      68,
      1
    );
    insertResource.run(
      'DBMS Normalization & B+ Tree Indexing Notes',
      'Lecture companion covering functional dependencies, BCNF decomposition proofs, and composite query indexing.',
      'Database Management Systems',
      4,
      'Notes',
      'DBMS_Normalization_Notes.md',
      'seed-dbms-normalization.md',
      'text/markdown',
      dbSize,
      aanyaId,
      51,
      1
    );
    insertResource.run(
      'OWASP Top 10 Defensive Lab Manual',
      'Hands-on lab guide for parameterized queries, session cookie hardening, and file upload sanitization.',
      'Information Security',
      6,
      'Lab Manual',
      'OWASP_AppSec_Lab_Manual.md',
      'seed-appsec-lab.md',
      'text/markdown',
      secSize,
      meeraId,
      37,
      1
    );

    const insertNotice = db.prepare(
      `INSERT INTO notices (title, content, category, visibility, status, is_pinned, created_by)
       VALUES (?, ?, ?, ?, 'PUBLISHED', ?, ?)`
    );

    insertNotice.run(
      'Fall Semester Project Recruitment Cycle Open',
      'Student project leads may now enable team recruitment on active builds. Applicants are reminded to review privacy consent options before submitting applications.',
      'Announcement',
      'PUBLIC',
      1,
      harshId
    );
    insertNotice.run(
      'Mid-Semester PYQ Repository Updated for Semesters 3 to 6',
      'New verified question papers and annotated lab manuals for Operating Systems, DBMS, and Computer Networks have been added to the Academic Resource Repository.',
      'Exam & Academic',
      'PUBLIC',
      0,
      harshId
    );
    insertNotice.run(
      'L33T CTF 2026 Problem Authoring Call for Members',
      'Cybersecurity chapter members interested in designing web, crypto, or forensics challenges for the inter-college CTF should attend Thursday evening review in Lab 4B.',
      'Hackathon',
      'MEMBERS',
      0,
      harshId
    );

    const insertEvent = db.prepare(
      `INSERT INTO events
       (title, summary, description, category, event_date, event_time, venue, registration_deadline, capacity, status, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?)`
    );

    const evt1 = insertEvent.run(
      'Systems Architecture & Backend Hardening Workshop',
      'Hands-on session on designing normalized relational schemas, connection pools, and OWASP-compliant REST APIs.',
      'Join Harsh Sharma and the Systems Engineering chapter for a 3-hour practical build session. Bring your laptop with Node.js 20+ installed. We will trace SQL injection vectors, build transactional endpoints, and benchmark query indexes.',
      'Workshop',
      '2026-11-28',
      '14:00 - 17:00',
      'Innovation Auditorium, Block C',
      '2026-11-27T23:59:00',
      60,
      harshId
    );

    const evt2 = insertEvent.run(
      'L33T Build Sprint: 24-Hour Campus Hackathon',
      'Interdisciplinary engineering sprint focused on campus infrastructure, open academic tools, and applied AI.',
      'Form teams of 2 to 4 members via the Projects Recruitment board ahead of kickoff. Mentors from AI, Cybersecurity, and Embedded chapters will hold live office hours throughout the sprint.',
      'Hackathon',
      '2026-12-06',
      '09:00 Start',
      'Central Design Studio & Lab 2',
      '2026-12-04T23:59:00',
      120,
      harshId
    );

    const evt3 = insertEvent.run(
      'Applied ML Paper Reading: Efficient Retrieval',
      'Critical seminar dissecting sparse-dense hybrid search and local embedding quantization on student hardware.',
      'Led by Aanya Verma. Open to all semesters. Pre-read notes are linked in the Academic Resources repository under Semester 6.',
      'Seminar',
      '2026-12-12',
      '16:30 - 18:00',
      'Seminar Hall 104',
      '2026-12-11T18:00:00',
      45,
      harshId
    );

    const evt1Id = Number(evt1.lastInsertRowid);
    const evt2Id = Number(evt2.lastInsertRowid);

    const insertReg = db.prepare(
      'INSERT INTO event_registrations (event_id, user_id, status) VALUES (?, ?, ?)'
    );
    insertReg.run(evt1Id, aanyaId, 'CONFIRMED');
    insertReg.run(evt1Id, kabirId, 'CONFIRMED');
    insertReg.run(evt2Id, aanyaId, 'CONFIRMED');
    insertReg.run(evt2Id, meeraId, 'CONFIRMED');
    insertReg.run(evt2Id, rohanId, 'CONFIRMED');

    const insertProject = db.prepare(
      `INSERT INTO projects
       (owner_id, title, short_description, detailed_description, category, tech_stack, status, recruitment_open, github_url, live_demo_url, docs_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    const proj1 = insertProject.run(
      aanyaId,
      'Syllabex: Lecture & PYQ Semantic Indexer',
      'Local-first search engine indexing university lecture slides and past exam papers by concept graph.',
      'Syllabex parses PDF lecture decks and past-year question papers into topic graphs so students can locate exact derivations and exam patterns across semesters without cloud lock-in.',
      'Artificial Intelligence',
      JSON.stringify(['Python', 'TypeScript', 'SQLite', 'BM25', 'React']),
      'In Development',
      1,
      'https://github.com/aanyaverma-ml/syllabex',
      '',
      'https://github.com/aanyaverma-ml/syllabex#readme'
    );

    const proj2 = insertProject.run(
      kabirId,
      'Vanguard Rover Telemetry Groundstation',
      'Real-time RF telemetry parser and path visualization workbench for the campus robotics rover.',
      'Built to decode 915MHz MAVLink packets from our autonomous field rover, log IMU/LiDAR diagnostics, and display battery thermal envelopes during outdoor trials.',
      'Robotics',
      JSON.stringify(['C++', 'ROS2', 'WebSockets', 'TypeScript']),
      'Testing',
      1,
      'https://github.com/kabir-robotics/vanguard-groundstation',
      '',
      ''
    );

    const proj3 = insertProject.run(
      meeraId,
      'BastionCTF Challenge Runner',
      'Isolated container orchestrator for hosting per-team jeopardy CTF challenges during club workshops.',
      'Automates ephemeral challenge lifecycle, flag verification, and scoreboard integrity checks for university cybersecurity training nights.',
      'Cybersecurity',
      JSON.stringify(['Go', 'Docker', 'Linux', 'PostgreSQL']),
      'Completed',
      0,
      'https://github.com/meera-sec/bastion-ctf',
      '',
      ''
    );

    const proj1Id = Number(proj1.lastInsertRowid);
    const proj2Id = Number(proj2.lastInsertRowid);
    const proj3Id = Number(proj3.lastInsertRowid);

    const insertMember = db.prepare(
      'INSERT INTO project_members (project_id, user_id, role_label) VALUES (?, ?, ?)'
    );
    insertMember.run(proj1Id, aanyaId, 'Project Lead');
    insertMember.run(proj2Id, kabirId, 'Project Lead');
    insertMember.run(proj3Id, meeraId, 'Project Lead');
    insertMember.run(proj3Id, harshId, 'Infrastructure Advisor');

    const insertApp = db.prepare(
      `INSERT INTO project_applications
       (project_id, applicant_id, introduction, skills_to_contribute, motivation, github_url, portfolio_url, consent_share_contact, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    insertApp.run(
      proj1Id,
      rohanId,
      'I am a 4th-semester Data Science student building SQL and ETL indexing pipelines.',
      'SQL query optimization, Python text extraction, and benchmark evaluation scripts.',
      'I want to help scale the semester paper ingestion pipeline before finals.',
      'https://github.com/rohan-data',
      '',
      1,
      'Pending'
    );

    const insertNotif = db.prepare(
      'INSERT INTO notifications (user_id, type, title, message, link_route, is_read) VALUES (?, ?, ?, ?, ?, 0)'
    );
    insertNotif.run(
      aanyaId,
      'APPLICATION_RECEIVED',
      'New application for Syllabex',
      'Rohan Kulkarni applied to join Syllabex: Lecture & PYQ Semantic Indexer.',
      'projects'
    );
    insertNotif.run(
      rohanId,
      'EVENT_REMINDER',
      'Confirmed for L33T Build Sprint',
      'Your registration for L33T Build Sprint: 24-Hour Campus Hackathon is confirmed.',
      'events'
    );

    db.prepare(
      'INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?)'
    ).run(harshId, 'PLATFORM_SEED', 'system', 1, 'Initialized L33TL3G10N baseline catalog and member records.');
  });
}
