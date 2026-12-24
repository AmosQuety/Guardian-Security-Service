import logger from '../utils/logger';

export class TimeService {
  /**
   * Returns the local hour (0-23) in the given IANA timezone at the given moment.
   * Falls back to the UTC hour for an unknown timezone.
   */
  static getLocalHour(timezone: string, now: Date = new Date()): number {
    try {
      const formatter = new Intl.DateTimeFormat('en-US', {
        timeZone: timezone,
        hour: 'numeric',
        hourCycle: 'h23',
      });
      const hourPart = formatter.formatToParts(now).find((part) => part.type === 'hour');
      const hour = hourPart ? parseInt(hourPart.value, 10) : NaN;
      return Number.isNaN(hour) ? now.getUTCHours() : hour % 24;
    } catch {
      logger.warn(`TimeService: unknown timezone "${timezone}", using UTC`);
      return now.getUTCHours();
    }
  }
}
