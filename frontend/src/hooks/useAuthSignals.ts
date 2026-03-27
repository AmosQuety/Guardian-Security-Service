import { useState, useEffect } from 'react';
import axios from 'axios';

export const useFingerprint = () => {
  const [fingerprint, setFingerprint] = useState<string | null>(null);

  useEffect(() => {
    const generate = async () => {
      const data = {
        userAgent: navigator.userAgent,
        language: navigator.language,
        colorDepth: window.screen.colorDepth,
        deviceMemory: (navigator as any).deviceMemory || 'unknown',
        hardwareConcurrency: navigator.hardwareConcurrency || 'unknown',
        screenRes: `${window.screen.width}x${window.screen.height}`,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        platform: navigator.platform
      };

      const str = JSON.stringify(data);
      const msgUint8 = new TextEncoder().encode(str);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      setFingerprint(hashHex);
    };

    generate();
  }, []);

  return fingerprint;
};

export const usePublicIP = () => {
  const [ip, setIp] = useState<string>('127.0.0.1');

  useEffect(() => {
    const fetchIp = async () => {
      try {
        const res = await axios.get('https://api.ipify.org?format=json');
        setIp(res.data.ip);
      } catch (e) {
        console.error('IP Fetch Error:', e);
      }
    };
    fetchIp();
  }, []);

  return ip;
};
