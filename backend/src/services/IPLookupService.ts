import axios from 'axios';
import { GeoInfo } from '../types';

export class IPLookupService {
  static async getInfo(ip: string): Promise<GeoInfo> {
    try {
      const targetIp = (ip === '::1' || ip === '127.0.0.1' || ip === '::ffff:127.0.0.1') ? '' : ip;
      const token = process.env.IP_INFO_TOKEN;
      const url = `https://ipinfo.io/${targetIp}?token=${token}`;
      
      const response = await axios.get(url, { timeout: 3000 });
      const { city, country, timezone } = response.data;
      
      return {
        city: city || 'Unknown',
        country: country || 'Unknown',
        timezone: timezone || 'UTC'
      };
    } catch (error: any) {
      console.error('IPLookupService Error:', error.message);
      return {
        city: 'Fallback-City',
        country: 'Fallback-Country',
        timezone: 'UTC'
      };
    }
  }
}
