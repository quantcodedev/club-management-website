import http from 'node:http';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { initializeSchema } from './server/src/config/db.ts';
import { seedDatabaseIfEmpty } from './server/src/config/seed.ts';
import { seedCodingProfilesIfEmpty } from './server/src/config/seedCoding.ts';
import { seedDiscussionIfEmpty } from './server/src/config/seedDiscussion.ts';
import { initWebSocketServer } from './server/src/realtime/wsServer.ts';
import adminRoutes from './server/src/routes/adminRoutes.ts';
import authRoutes from './server/src/routes/authRoutes.ts';
import discussionRoutes from './server/src/routes/discussionRoutes.ts';
import eventRoutes from './server/src/routes/eventRoutes.ts';
import leaderboardRoutes from './server/src/routes/leaderboardRoutes.ts';
import noticeRoutes from './server/src/routes/noticeRoutes.ts';
import profileRoutes from './server/src/routes/profileRoutes.ts';
import projectRoutes from './server/src/routes/projectRoutes.ts';
import resourceRoutes from './server/src/routes/resourceRoutes.ts';

dotenv.config();

async function startServer() {
  initializeSchema();
  seedDatabaseIfEmpty();
  seedDiscussionIfEmpty();
  seedCodingProfilesIfEmpty();

  const app = express();
  const PORT = 3000;

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/resources', resourceRoutes);
  app.use('/api/notices', noticeRoutes);
  app.use('/api/events', eventRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/discussion', discussionRoutes);
  app.use('/api/leaderboard', leaderboardRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', profileRoutes);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', platform: 'L33TL3G10N' });
  });

  // Centralized API error handler
  app.use('/api', (err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(err?.status || 500).json({
      error: err?.message || 'An unexpected server error occurred.',
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  initWebSocketServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`L33TL3G10N server + WebSocket listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
