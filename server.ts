import express from 'express';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { config } from './server/config.ts';
import { edupilotRoutes } from './server/routes/edupilotRoutes.ts';

async function bootstrap() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(express.json({ limit: '2mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const aiLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 35,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Rate limit reached for AI requests. Please pause briefly.' },
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      app: 'EDUPILOT AI',
      aiConfigured: Boolean(config.geminiApiKey && config.geminiApiKey !== 'MY_GEMINI_API_KEY'),
      sandboxConfigured: Boolean(config.judge0ApiUrl),
    });
  });

  app.use('/api/edupilot', aiLimiter, edupilotRoutes);

  app.get('/download/edupilot-ai.zip', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'exports', 'edupilot-ai.zip');
    res.download(zipPath, 'edupilot-ai.zip', (err) => {
      if (err && !res.headersSent) {
        res.status(404).json({ error: 'Export archive not found.' });
      }
    });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`EDUPILOT AI server running on http://0.0.0.0:${config.port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start EDUPILOT AI server:', err);
  process.exit(1);
});
