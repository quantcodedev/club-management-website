import db, { withTransaction } from '../config/db.ts';

export function seedDiscussionIfEmpty(): void {
  const existing = db.prepare('SELECT COUNT(*) as count FROM discussion_channels').get() as { count: number };
  if (existing.count > 0) {
    return;
  }

  const users = db
    .prepare('SELECT id, full_name, role FROM users ORDER BY id ASC')
    .all() as Array<{ id: number; full_name: string; role: 'STUDENT' | 'ADMIN' }>;

  if (users.length === 0) return;

  const findUserId = (namePart: string) =>
    users.find((u) => u.full_name.toLowerCase().includes(namePart.toLowerCase()))?.id || users[0].id;

  const harshId = findUserId('harsh');
  const aanyaId = findUserId('aanya');
  const kabirId = findUserId('kabir');
  const meeraId = findUserId('meera');
  const rohanId = findUserId('rohan');

  withTransaction(() => {
    const insertChannel = db.prepare(
      `INSERT INTO discussion_channels (slug, name, category, topic, is_readonly, sort_order, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    const channels: Array<[string, string, string, string, number, number]> = [
      ['welcome', 'welcome', 'INFO', 'Club rules, onboarding steps, and how to use L33TL3G10N.', 1, 1],
      ['announcements', 'announcements', 'INFO', 'Official event alerts, hackathon drops, and semester updates.', 1, 2],
      ['general', 'general', 'CLUB LOUNGE', 'Everyday tech talk, campus updates, and anything on your mind.', 0, 10],
      ['introductions', 'introductions', 'CLUB LOUNGE', 'Say hi! Share your branch, semester, and what you love building.', 0, 11],
      ['random', 'random', 'CLUB LOUNGE', 'Setups, mechanical keyboards, memes, and late-night coffee.', 0, 12],
      ['web-dev', 'web-dev', 'TECHNICAL', 'Frontend craft, APIs, databases, deployments, and UI critiques.', 0, 20],
      ['ai-ml', 'ai-ml', 'TECHNICAL', 'Papers, embeddings, training runs, and applied ML experiments.', 0, 21],
      ['cybersecurity', 'cybersecurity', 'TECHNICAL', 'CTF writeups, AppSec, Linux hardening, and lab challenges.', 0, 22],
      ['hardware-robotics', 'hardware-robotics', 'TECHNICAL', 'ROS2, STM32, PCB layout, sensor fusion, and rover telemetry.', 0, 23],
      ['team-finder', 'team-finder', 'COLLABORATION', 'Pitch your project build, recruit collaborators, and squad up.', 0, 30],
      ['study-help', 'study-help', 'COLLABORATION', 'Exam prep, PYQ questions, and quick debugging sessions.', 0, 31],
    ];

    const channelIds = new Map<string, number>();
    for (const [slug, name, category, topic, isReadonly, sortOrder] of channels) {
      const res = insertChannel.run(slug, name, category, topic, isReadonly, sortOrder, harshId);
      channelIds.set(slug, Number(res.lastInsertRowid));
    }

    const insertMsg = db.prepare(
      `INSERT INTO discussion_messages (channel_id, author_id, content, reply_to_id, is_pinned, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    );
    const insertReaction = db.prepare(
      'INSERT OR IGNORE INTO discussion_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)'
    );

    const minsAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString().replace('T', ' ').slice(0, 19);

    // #welcome
    const wId = channelIds.get('welcome')!;
    const wm1 = Number(
      insertMsg.run(
        wId,
        harshId,
        'Welcome to L33TL3G10N Discussion! Keep technical threads respectful, share reproducible links, and use #team-finder when recruiting collaborators for your projects.',
        null,
        1,
        minsAgo(1440)
      ).lastInsertRowid
    );
    insertReaction.run(wm1, aanyaId, '🔥');
    insertReaction.run(wm1, kabirId, '👍');
    insertReaction.run(wm1, meeraId, '🚀');

    // #announcements
    const aId = channelIds.get('announcements')!;
    const am1 = Number(
      insertMsg.run(
        aId,
        harshId,
        'Reminder: Registration for the Systems Architecture & Backend Hardening Workshop closes on Nov 27. Grab a seat from the Events tab before capacity fills up.',
        null,
        1,
        minsAgo(720)
      ).lastInsertRowid
    );
    insertReaction.run(am1, rohanId, '👀');
    insertReaction.run(am1, aanyaId, '🔥');

    // #general
    const gId = channelIds.get('general')!;
    const gm1 = Number(
      insertMsg.run(
        gId,
        harshId,
        'Discussion server is live! Drop your current side project or what stack you are hacking on this week.',
        null,
        1,
        minsAgo(180)
      ).lastInsertRowid
    );
    insertReaction.run(gm1, aanyaId, '🚀');
    insertReaction.run(gm1, kabirId, '🔥');
    insertReaction.run(gm1, meeraId, '👍');

    const gm2 = Number(
      insertMsg.run(
        gId,
        aanyaId,
        'Just benchmarked hybrid BM25 + local embedding reranking for Syllabex—recall jumped noticeably on Operating Systems past papers.',
        gm1,
        0,
        minsAgo(145)
      ).lastInsertRowid
    );
    insertReaction.run(gm2, harshId, '🔥');
    insertReaction.run(gm2, rohanId, '🚀');

    insertMsg.run(
      gId,
      kabirId,
      'That sounds clean! Are you chunking slides by heading or fixed token window?',
      gm2,
      0,
      minsAgo(132)
    );
    insertMsg.run(
      gId,
      aanyaId,
      'Slide-level + heading anchors with a short overlap so derivations never get split mid-equation.',
      null,
      0,
      minsAgo(128)
    );
    const gm5 = Number(
      insertMsg.run(
        gId,
        meeraId,
        'Anyone up for a late evening CTF practice session in Lab 4B this Thursday? Putting together two fresh web challenges.',
        null,
        0,
        minsAgo(48)
      ).lastInsertRowid
    );
    insertReaction.run(gm5, harshId, '👍');
    insertReaction.run(gm5, rohanId, '👀');

    // #team-finder
    const tfId = channelIds.get('team-finder')!;
    const tm1 = Number(
      insertMsg.run(
        tfId,
        kabirId,
        'Vanguard Rover Telemetry Groundstation is recruiting! Looking for someone who loves TypeScript/React canvas charts to help render real-time LiDAR point clouds.',
        null,
        0,
        minsAgo(310)
      ).lastInsertRowid
    );
    insertReaction.run(tm1, harshId, '🚀');
    insertMsg.run(
      tfId,
      rohanId,
      'Just clicked Recruit on Syllabex! Happy to help with Python ingestion pipelines and SQL indexing.',
      null,
      0,
      minsAgo(95)
    );

    // #ai-ml
    const aiId = channelIds.get('ai-ml')!;
    insertMsg.run(
      aiId,
      aanyaId,
      'Reading recommendation for Friday seminar: compare ColBERT late interaction vs quantized dense vectors on laptop CPUs.',
      null,
      0,
      minsAgo(220)
    );

    // #cybersecurity
    const secId = channelIds.get('cybersecurity')!;
    insertMsg.run(
      secId,
      meeraId,
      'Uploaded the updated OWASP Top 10 Defensive Lab Manual to Academic Resources under Semester 6. Check Module 2 for cookie hardening.',
      null,
      0,
      minsAgo(400)
    );

    // #study-help
    const shId = channelIds.get('study-help')!;
    insertMsg.run(
      shId,
      rohanId,
      'Can someone double check the BCNF decomposition example from the DBMS notes? Trying to verify lossless join condition.',
      null,
      0,
      minsAgo(65)
    );
  });
}
