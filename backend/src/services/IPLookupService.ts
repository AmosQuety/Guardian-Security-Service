import axios from 'axios';
import net from 'net';
import { GeoInfo } from '../types';
import logger from '../utils/logger';

export interface GeoProvider {
  lookup(ip: string): Promise<GeoInfo>;
}

export const UNKNOWN_GEO: GeoInfo = {
  city: 'Unknown',
  country: 'Unknown',
  timezone: 'UTC',
  resolved: false,
};

/** Strips the IPv4-mapped IPv6 prefix that Node adds, e.g. ::ffff:10.0.0.1. */
export const normalizeIp = (ip: string): string => {
  const trimmed = (ip || '').trim();
  return trimmed.startsWith('::ffff:') ? trimmed.slice(7) : trimmed;
};

/** True for loopback, private, link-local and other addresses that geolocation cannot place. */
export const isPrivateIp = (rawIp: string): boolean => {
  const ip = normalizeIp(rawIp);
  const version = net.isIP(ip);
  if (version === 4) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    return lower === '::1' || lower === '::' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80');
  }
  return true;
};

export class IPLookupService implements GeoProvider {
  constructor(
    private readonly token?: string,
    private readonly timeoutMs = 2500
  ) {}

  async lookup(rawIp: string): Promise<GeoInfo> {
    const ip = normalizeIp(rawIp);
    if (isPrivateIp(ip)) {
      // A private address cannot be placed. Scoring treats this as "location unavailable".
      return UNKNOWN_GEO;
    }

    try {
      const response = await axios.get(`https://ipinfo.io/${encodeURIComponent(ip)}/json`, {
        timeout: this.timeoutMs,
        params: this.token ? { token: this.token } : undefined,
      });
      const { city, country, timezone, bogon } = response.data || {};
      if (bogon || (!city && !country)) {
        return UNKNOWN_GEO;
      }
      return {
        city: city || 'Unknown',
        country: country || 'Unknown',
        timezone: timezone || 'UTC',
        resolved: Boolean(city && country),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      logger.warn(`IP lookup failed for ${ip}: ${message}`);
      return UNKNOWN_GEO;
    }
  }
}

/**
 * A fixed table of IP addresses, used by tests and offline demos.
 * Unknown addresses resolve to UNKNOWN_GEO.
 */
export class StaticGeoProvider implements GeoProvider {
  constructor(private readonly table: Record<string, Omit<GeoInfo, 'resolved'>>) {}

  async lookup(ip: string): Promise<GeoInfo> {
    const entry = this.table[normalizeIp(ip)];
    return entry ? { ...entry, resolved: true } : UNKNOWN_GEO;
  }
}
