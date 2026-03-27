import express from 'express';
import { authController } from '../controllers/AuthController';
import { validate, registerSchema, loginSchema } from '../middleware/validation';

const router = express.Router();

router.post('/register', validate(registerSchema), (req, res) => authController.register(req, res));
router.post('/login', validate(loginSchema), (req, res) => authController.login(req, res));
router.get('/logs', (req, res) => authController.getLogs(req, res));

export default router;
