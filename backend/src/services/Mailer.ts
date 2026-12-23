import logger from '../utils/logger';

export interface VerificationMessage {
  to: string | null;
  username: string;
  code: string;
  city: string;
  country: string;
  expiresAt: Date;
}

/**
 * Sends the step-up verification code. The MVP scope uses a mock: real email
 * (SMTP or a provider such as Resend or SendGrid) can be added by implementing
 * this interface and passing it to createApp.
 */
export interface Mailer {
  sendVerificationCode(message: VerificationMessage): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  constructor(private readonly revealCode: boolean) {}

  async sendVerificationCode(message: VerificationMessage): Promise<void> {
    const recipient = message.to || `user "${message.username}" (no email on file)`;
    if (this.revealCode) {
      logger.info(`[mock email] Verification code for ${recipient}: ${message.code}`);
    } else {
      logger.info(`[mock email] Verification code sent to ${recipient}`);
    }
  }
}

/** Collects messages in memory, for tests. */
export class MemoryMailer implements Mailer {
  public readonly sent: VerificationMessage[] = [];

  async sendVerificationCode(message: VerificationMessage): Promise<void> {
    this.sent.push(message);
  }
}
