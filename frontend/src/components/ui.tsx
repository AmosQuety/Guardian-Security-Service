import React from 'react';
import { motion } from 'framer-motion';

const API_URL = 'http://localhost:3000/api';

export const useFingerprint = () => {
  const [fingerprint, setFingerprint] = React.useState<string | null>(null);

  React.useEffect(() => {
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
  const [ip, setIp] = React.useState<string>('127.0.0.1');

  React.useEffect(() => {
    const fetchIp = async () => {
      try {
        const res = await fetch('https://api.ipify.org?format=json');
        const data = await res.json();
        setIp(data.ip);
      } catch (e) {
        console.error('IP Fetch Error:', e);
      }
    };
    fetchIp();
  }, []);

  return ip;
};

// UI Components
export const Button = ({ children, onClick, loading, variant = 'primary', className = '', ...props }: any) => {
  return (
    <motion.button
      whileHover={{ scale: 1.02, y: -2 }}
      whileTap={{ scale: 0.98 }}
      onClick={onClick}
      disabled={loading}
      className={`w-full relative overflow-hidden group py-4 px-6 rounded-2xl font-bold transition-all duration-300 flex items-center justify-center gap-2 ${
        variant === 'primary' 
          ? 'bg-primary text-white shadow-[0_8px_20px_rgba(139,92,246,0.3)] hover:shadow-[0_12px_30px_rgba(139,92,246,0.5)]' 
          : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
      } ${className}`}
      {...props}
    >
      <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
      {loading ? (
        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      ) : children}
    </motion.button>
  );
};

export const Input = ({ icon: Icon, label, ...props }: any) => {
  return (
    <div className="space-y-2 group">
      {label && <label className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 ml-1 group-focus-within:neon-text transition-all">{label}</label>}
      <div className="relative">
        {Icon && <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors duration-300" />}
        <input 
          className="w-full bg-black/40 border border-white/5 group-focus-within:border-primary/50 group-focus-within:ring-4 group-focus-within:ring-primary/10 rounded-2xl py-4 pl-12 pr-4 text-white placeholder:text-slate-600 focus:outline-none transition-all duration-300"
          {...props}
        />
      </div>
    </div>
  );
};
