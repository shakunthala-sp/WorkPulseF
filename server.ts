import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { matchFreelancersWithAI } from './src/server/aiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();
if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
  dotenv.config({ path: path.resolve(__dirname, '.env.example') });
}

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

app.post('/api/ai/match-freelancers', async (req, res) => {
  try {
    const { job, freelancers } = req.body;
    if (!job || !freelancers) {
      return res.status(400).json({ error: 'job and freelancers are required' });
    }
    const matches = await matchFreelancersWithAI(job, freelancers);
    return res.json({ matches });
  } catch (err: any) {
    console.error('AI Match Error:', err);
    return res.status(500).json({ error: err?.message || 'Internal server error' });
  }
});

// AI Job Recommendations for Freelancers
app.post('/api/ai/recommend-jobs', async (req, res) => {
  try {
    const { recommendJobsForFreelancerWithAI } = await import('./src/server/aiService.ts');
    const freelancer = req.body.freelancer;
    const jobs = req.body.availableJobs || req.body.jobs;
    if (!freelancer || !jobs) {
      return res.status(400).json({ error: 'freelancer profile and jobs list are required' });
    }
    const recommendations = await recommendJobsForFreelancerWithAI(freelancer, jobs);
    return res.json({ recommendations });
  } catch (err: any) {
    console.error('AI Job Recommendation Error:', err);
    return res.status(500).json({ error: err?.message || 'Job recommendations failed' });
  }
});

// Demo Escrow Release & Dual Acknowledgement Route
app.post('/api/escrow/release-payment', async (req, res) => {
  try {
    const { executeEscrowRelease } = await import('./src/server/escrowService.ts');
    const result = await executeEscrowRelease(req.body);
    return res.json(result);
  } catch (err: any) {
    console.error('Escrow Release Error:', err);
    return res.status(400).json({ error: err?.message || 'Escrow release failed' });
  }
});

// Retry Email Delivery Route
app.post('/api/escrow/retry-email', async (req, res) => {
  try {
    const { sendDualEscrowReleaseEmails } = await import('./src/server/emailService.ts');
    const result = await sendDualEscrowReleaseEmails({
      ...req.body,
      forceRetry: true,
    });
    return res.json(result);
  } catch (err: any) {
    console.error('Retry Email Error:', err);
    return res.status(400).json({ error: err?.message || 'Email retry failed' });
  }
});

// Verify SMTP Connection Route
app.get('/api/escrow/verify-smtp', async (req, res) => {
  try {
    const { verifySmtpConfig } = await import('./src/server/emailService.ts');
    const result = await verifySmtpConfig();
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'SMTP verification failed' });
  }
});

// Helper route to check email service status
app.get('/api/escrow/email-status', (req, res) => {
  const hasSmtp = Boolean(
    (process.env.SMTP_USER || process.env.GMAIL_USER) &&
    (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD)
  );
  return res.json({
    configured: hasSmtp,
    provider: hasSmtp ? 'Live SMTP / Gmail' : 'Firestore Trigger Email Queue (Pending SMTP Credentials)',
    sender: process.env.EMAIL_FROM || process.env.SMTP_USER || 'WorkPulse Escrow <noreply@workpulse.app>',
  });
});

// Serve static frontend assets from dist in production
const distPath = path.resolve(__dirname, 'dist');
app.use(express.static(distPath));

app.get('*', (req, res) => {
  res.sendFile(path.resolve(distPath, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`WorkPulse Server running on port ${PORT}`);
});
