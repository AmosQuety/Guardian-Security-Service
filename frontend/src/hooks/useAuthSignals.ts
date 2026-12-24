import { useEffect, useState } from 'react';

const sha256Hex = async (text: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
};

/**
 * A stable, anonymised hash of this browser's configuration. Only the hash
 * leaves the browser. `salt` lets the demo pretend to be a different device.
 */
export const useFingerprint = (salt = '') => {
  const [fingerprint, setFingerprint] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const data = {
      userAgent: nav.userAgent,
      language: nav.language,
      colorDepth: window.screen.colorDepth,
      deviceMemory: nav.deviceMemory ?? 'unknown',
      hardwareConcurrency: nav.hardwareConcurrency || 'unknown',
      screenRes: `${window.screen.width}x${window.screen.height}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      platform: nav.platform,
      salt,
    };
    sha256Hex(JSON.stringify(data)).then((hash) => {
      if (!cancelled) setFingerprint(hash);
    });
    return () => {
      cancelled = true;
    };
  }, [salt]);

  return fingerprint;
};

/**
 * This browser's public IP, used only in demo mode. When the backend runs on
 * your own machine it sees 127.0.0.1, which cannot be geolocated.
 */
export const usePublicIP = (enabled: boolean) => {
  const [ip, setIp] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    fetch('https://api.ipify.org?format=json')
      .then((res) => res.json())
      .then((data: { ip?: string }) => {
        if (!cancelled && data.ip) setIp(data.ip);
      })
      .catch(() => {
        /* offline: the backend scores the address it sees */
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return ip;
};
