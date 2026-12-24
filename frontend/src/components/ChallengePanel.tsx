import { useState } from 'react';
import { motion } from 'framer-motion';
import { Mail, KeyRound } from 'lucide-react';
import { api, errorMessage, LoginResponse } from '../lib/api';
import { Button, Input, toneClasses } from './ui';

interface ChallengePanelProps {
  challenge: LoginResponse;
  onVerified: (response: LoginResponse) => void;
  onCancel: () => void;
}

/** The step-up screen: the user proves they own the account's email by typing the code sent to it. */
export const ChallengePanel = ({ challenge, onVerified, onCancel }: ChallengePanelProps) => {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.post<LoginResponse>('/challenge/verify', { challengeId: challenge.challengeId, code });
      onVerified(res.data);
    } catch (err) {
      setError(errorMessage(err));
      const status = (err as { response?: { status?: number } }).response?.status;
      // 410 and 404 mean this challenge is finished; a new sign-in is needed.
      if (status === 410 || status === 404) setLocked(true);
    } finally {
      setLoading(false);
    }
  };

  const expires = challenge.expiresAt ? new Date(challenge.expiresAt) : null;

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="flex flex-col items-center text-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 grid place-items-center">
          <Mail className="w-7 h-7 text-amber-400" />
        </div>
        <div>
          <h2 className="text-xl font-black text-white">Check your email</h2>
          <p className="text-sm text-slate-400 mt-2">{challenge.message}</p>
          {expires && (
            <p className="text-xs text-slate-500 mt-1">
              The code works until {expires.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.
            </p>
          )}
        </div>
      </div>

      {challenge.demoCode && (
        <div className="p-4 rounded-2xl bg-primary/10 border border-primary/30 text-center">
          <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-primary">Demo mode: email is simulated</p>
          <p className="text-2xl font-black tracking-[0.4em] text-white mt-1">{challenge.demoCode}</p>
        </div>
      )}

      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!locked) submit();
        }}
      >
        <Input
          label="Verification code"
          icon={KeyRound}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="6-digit code"
          value={code}
          disabled={locked}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus
        />
        {error && <p className={`p-3 rounded-xl text-[13px] font-semibold ${toneClasses.error}`}>{error}</p>}
        {!locked && (
          <Button type="submit" loading={loading} disabled={code.length !== 6}>
            Verify and continue
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={onCancel}>
          {locked ? 'Back to sign in' : 'Cancel'}
        </Button>
      </form>
    </motion.div>
  );
};
