import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import dotenv from 'dotenv';

dotenv.config();
if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
  dotenv.config({ path: '.env.example' });
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'ai-api-middleware',
        configureServer(server) {
          server.middlewares.use('/api/ai/match-freelancers', async (req, res) => {
            if (req.method === 'POST') {
              let body = '';
              req.on('data', chunk => {
                body += chunk;
              });
              req.on('end', async () => {
                try {
                  const { matchFreelancersWithAI } = await import('./src/server/aiService.ts');
                  const { job, freelancers } = JSON.parse(body || '{}');
                  const matches = await matchFreelancersWithAI(job, freelancers);
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify({ matches }));
                } catch (err: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 500;
                  res.end(JSON.stringify({ error: err?.message || 'AI matching failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/ai/recommend-jobs', async (req, res) => {
            if (req.method === 'POST') {
              let body = '';
              req.on('data', chunk => {
                body += chunk;
              });
              req.on('end', async () => {
                try {
                  const { recommendJobsForFreelancerWithAI } = await import('./src/server/aiService.ts');
                  const parsed = JSON.parse(body || '{}');
                  const freelancer = parsed.freelancer;
                  const availableJobs = parsed.availableJobs || parsed.jobs;
                  const recommendations = await recommendJobsForFreelancerWithAI(freelancer, availableJobs);
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify({ recommendations }));
                } catch (err: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 500;
                  res.end(JSON.stringify({ error: err?.message || 'AI job recommendation failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/escrow/release-payment', async (req, res) => {
            if (req.method === 'POST') {
              let body = '';
              req.on('data', chunk => {
                body += chunk;
              });
              req.on('end', async () => {
                try {
                  const { executeEscrowRelease } = await import('./src/server/escrowService.ts');
                  const payload = JSON.parse(body || '{}');
                  const result = await executeEscrowRelease(payload);
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify(result));
                } catch (err: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: err?.message || 'Escrow release failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/escrow/retry-email', async (req, res) => {
            if (req.method === 'POST') {
              let body = '';
              req.on('data', chunk => {
                body += chunk;
              });
              req.on('end', async () => {
                try {
                  const { sendDualEscrowReleaseEmails } = await import('./src/server/emailService.ts');
                  const payload = JSON.parse(body || '{}');
                  const result = await sendDualEscrowReleaseEmails(payload);
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 200;
                  res.end(JSON.stringify(result));
                } catch (err: any) {
                  res.setHeader('Content-Type', 'application/json');
                  res.statusCode = 500;
                  res.end(JSON.stringify({ error: err?.message || 'Email dispatch failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end('Method Not Allowed');
            }
          });

          server.middlewares.use('/api/escrow/verify-smtp', async (_req, res) => {
            try {
              const { verifySmtpConfig } = await import('./src/server/emailService.ts');
              const status = await verifySmtpConfig();
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 200;
              res.end(JSON.stringify(status));
            } catch (err: any) {
              res.setHeader('Content-Type', 'application/json');
              res.statusCode = 500;
              res.end(JSON.stringify({ ok: false, error: err?.message || 'Failed to verify SMTP' }));
            }
          });

          server.middlewares.use('/api/escrow/email-status', (req, res) => {
            const hasSmtp = Boolean(
              (process.env.SMTP_USER || process.env.GMAIL_USER) &&
              (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD)
            );
            res.setHeader('Content-Type', 'application/json');
            res.statusCode = 200;
            res.end(JSON.stringify({
              configured: hasSmtp,
              provider: hasSmtp ? 'Live SMTP / Gmail' : 'Pending SMTP Configuration',
              sender: process.env.EMAIL_FROM || process.env.SMTP_USER || process.env.GMAIL_USER || 'WorkPulse Escrow <noreply@workpulse.app>',
            }));
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
