import { useEffect, useState, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, MapPin, Monitor, Clock } from 'lucide-react';
import { api, errorMessage, Profile } from '../lib/api';
import { RiskIndicator } from '../components/RiskIndicator';
import { useAuthStore } from '../store/useAuthStore';
import { toneClasses } from '../components/ui';

/** What a signed-in user sees: their account and the baseline Guardian has learned. */
export const HomePage = () => {
  const { lastSignIn, logout } = useAuthStore();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<Profile>('/me')
      .then((res) => setProfile(res.data))
      .catch((err) => {
        if (err?.response?.status === 401) logout();
        else setError(errorMessage(err));
      });
  }, [logout]);

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-950">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-lg glass-card p-10">
        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 grid place-items-center">
            <ShieldCheck className="w-7 h-7 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">Welcome{profile ? `, ${profile.username}` : ''}</h1>
            <p className="text-sm text-slate-400">You are signed in.</p>
          </div>
        </div>

        {error && <p className={`p-3 rounded-xl text-[13px] font-semibold mb-6 ${toneClasses.error}`}>{error}</p>}

        {profile && (
          <div className="grid gap-3">
            <Row icon={MapPin} label="Usual location">
              {profile.usualCity && profile.usualCountry ? `${profile.usualCity}, ${profile.usualCountry}` : 'Not learned yet'}
            </Row>
            <Row icon={Monitor} label="Trusted devices">
              {profile.trustedDeviceCount}
            </Row>
            <Row icon={Clock} label="Last sign-in">
              {profile.lastLoginAt ? new Date(profile.lastLoginAt).toLocaleString() : 'Never'}
            </Row>
          </div>
        )}

        {lastSignIn && lastSignIn.score !== null && (
          <div className="mt-8 pt-6 border-t border-white/5">
            <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 mb-3">
              This sign-in{lastSignIn.verified ? ' (verified by email)' : ''}
            </p>
            <RiskIndicator
              score={lastSignIn.score}
              action={lastSignIn.verified ? 'CHALLENGE' : 'ALLOW'}
              reasons={lastSignIn.reasons}
            />
          </div>
        )}
      </motion.div>
    </div>
  );
};

const Row = ({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: ReactNode }) => (
  <div className="flex items-center justify-between p-4 rounded-2xl bg-white/[0.03] border border-white/5">
    <span className="flex items-center gap-3 text-sm text-slate-400">
      <Icon className="w-4 h-4 text-slate-500" />
      {label}
    </span>
    <span className="text-sm font-bold text-white">{children}</span>
  </div>
);
