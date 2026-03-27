export class TimeService {
  /**
   * Returns the current local hour (0-23) for a given timezone.
   */
  static getLocalHour(timezone: string): number {
    try {
      const options: Intl.DateTimeFormatOptions = {
        timeZone: timezone,
        hour: 'numeric',
        hour12: false
      };
      const formatter = new Intl.DateTimeFormat([], options);
      const parts = formatter.formatToParts(new Date());
      const hourPart = parts.find(part => part.type === 'hour');
      return hourPart ? parseInt(hourPart.value, 10) : new Date().getUTCHours();
    } catch (error: any) {
      console.error('TimeService Error:', error.message);
      return new Date().getUTCHours();
    }
  }
}
