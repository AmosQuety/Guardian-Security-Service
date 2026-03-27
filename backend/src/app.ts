import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import { setupSecurity } from './middleware/security';
import logger from './utils/logger';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security Middleware
setupSecurity(app);

app.use(cors());
app.use(express.json());

// Routes
app.use('/api', authRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// 404 Handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.listen(PORT, () => {
  logger.info(`Guardian Backend (Production Grade) running at http://localhost:${PORT}`);
});
