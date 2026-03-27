import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRepository, userRepository } from '../repositories/UserRepository';
import { LoginAttemptRepository, loginAttemptRepository } from '../repositories/LoginAttemptRepository';
import { IPLookupService } from '../services/IPLookupService';
import { TimeService } from '../services/TimeService';
import { TrustScorer } from '../services/TrustScorer';
import { PolicyEnforcer, ACTIONS } from '../services/PolicyEnforcer';
import { HashUtils } from '../utils/hash';
import { Baseline, CurrentAttempt } from '../types';
import logger from '../utils/logger';

export class AuthController {
  constructor(
    private userRepo: UserRepository,
    private loginRepo: LoginAttemptRepository
  ) {}

  async register(req: Request, res: Response) {
    const { username, password } = req.body;

    try {
      const existingUser = await this.userRepo.findByUsername(username);
      if (existingUser) {
        return res.status(400).json({ error: 'User already exists' });
      }

      const hash = await HashUtils.hash(password);
      await this.userRepo.create(username, hash);
      
      logger.info(`User registered: ${username}`);
      res.status(201).json({ message: 'User registered successfully' });
    } catch (error: any) {
      logger.error('Registration error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async login(req: Request, res: Response) {
    const { username, password, deviceHash, ip } = req.body;

    try {
      const user = await this.userRepo.findByUsername(username);
      if (!user || !(await HashUtils.compare(password, user.passwordHash))) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const clientIp = ip || (req.headers['x-forwarded-for'] as string) || req.ip || '127.0.0.1';
      const geoInfo = await IPLookupService.getInfo(clientIp);
      const localHour = TimeService.getLocalHour(geoInfo.timezone);
      const trustedDevices = await this.userRepo.getTrustedDevices(user.id);

      const baseline: Baseline = {
        usual_city: user.usualCity,
        usual_country: user.usualCountry,
        trusted_devices: trustedDevices
      };

      const current: CurrentAttempt = {
        city: geoInfo.city,
        country: geoInfo.country,
        hour: localHour,
        device_hash: deviceHash
      };

      const score = TrustScorer.calculateScore(baseline, current);
      const action = PolicyEnforcer.decide(score);

      await this.loginRepo.create({
        user_id: user.id,
        ip_address: clientIp,
        attempt_city: geoInfo.city,
        attempt_country: geoInfo.country,
        local_hour: localHour,
        device_hash: deviceHash,
        was_trusted_device: trustedDevices.includes(deviceHash),
        trust_score: score,
        action_taken: action
      });

      if (action === ACTIONS.BLOCK) {
        logger.warn(`Login BLOCKED for ${username} - Score: ${score}`);
        return res.status(403).json({ action, message: 'Login blocked for security reasons.', score });
      }

      if (action === ACTIONS.CHALLENGE) {
        logger.info(`Login CHALLENGE for ${username} - Score: ${score}`);
        return res.status(200).json({ action, message: 'Verification required.', score });
      }

      // ALLOW: Establish baseline if new or high trust
      if (!user.usualCity || (score >= 90 && !trustedDevices.includes(deviceHash))) {
        await this.userRepo.updateBaseline(user.id, geoInfo.city, geoInfo.country);
        if (!trustedDevices.includes(deviceHash)) {
          await this.userRepo.addTrustedDevice(user.id, deviceHash);
        }
      }

      const secret = process.env.JWT_SECRET || 'production_grade_secret_needed';
      const token = jwt.sign({ id: user.id }, secret, { expiresIn: '1h' });
      
      logger.info(`Login ALLOWED for ${username} - Score: ${score}`);
      res.json({ action, token, message: 'Login successful.', score });
    } catch (error: any) {
      logger.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }

  async getLogs(_req: Request, res: Response) {
    try {
      const logs = await this.loginRepo.getAll();
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ error: 'Failed to fetch logs' });
    }
  }
}

export const authController = new AuthController(userRepository, loginAttemptRepository);
