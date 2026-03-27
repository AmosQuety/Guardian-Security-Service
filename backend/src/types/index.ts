export interface User {
  id: number;
  username: string;
  passwordHash: string;
  usualCity: string | null;
  usualCountry: string | null;
  createdAt: string;
}

export interface TrustedDevice {
  id: number;
  userId: number;
  deviceHash: string;
  firstSeen: string;
}

export interface LoginAttempt {
  id: number;
  userId: number | null;
  ipAddress: string;
  attemptCity: string;
  attemptCountry: string;
  localHour: number;
  deviceHash: string;
  wasTrustedDevice: boolean;
  trustScore: number;
  actionTaken: 'ALLOW' | 'CHALLENGE' | 'BLOCK';
  createdAt: string;
  user?: { username: string };
}

export interface GeoInfo {
  city: string;
  country: string;
  timezone: string;
}

export interface Baseline {
  usual_city: string | null;
  usual_country: string | null;
  trusted_devices: string[];
}

export interface CurrentAttempt {
  city: string;
  country: string;
  hour: number;
  device_hash: string;
}
