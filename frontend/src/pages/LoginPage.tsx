import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Lock, User, Mail, AlertCircle, CheckCircle2, FlaskConical, Globe, Monitor } from 'lucide-react';
import { Button, Input, toneClasses } from '../components/ui';
import { RiskIndicator } from '../components/RiskIndicator';
import { ChallengePanel } from '../components/ChallengePanel';
import { useFingerprint, usePublicIP } from '../hooks/useAuthSignals';
import { api, errorMessage, LoginResponse } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';

type Mode = 'signin' | 'register';
type Status = { type: 'success' | 'error' | 'warning'; message: string } | null;

export const LoginPage = () => {
  const [mode, setMode] = useState<Mode>('signin');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const [result, setResult] = useState<LoginResponse | null>(null);
  const [challenge, setChallenge] = useState<LoginResponse | null>(null);

  // Demo controls, shown only when the backend runs in demo mode.
  const [demoMode, setDemoMode] = useState(false);
  const [simulatedIp, setSimulatedIp] = useState('');
  const [newDevice, setNewDevice] = useState(false);
  const [deviceSalt, setDeviceSalt] = useState('');

  const deviceHash = useFingerprint(deviceSalt);
  const publicIp = usePublicIP(demoMode);
  const { setAuth } = useAuthStore();

  useEffect(() => {
    api
      .get<{ demoMode: boolean }>('/config')
      .then((res) => setDemoMode(res.data.demoMode))
      .catch(() => setDemoMode(false));
  }, []);

  useEffect(() => {
    setDeviceSalt(newDevice ? crypto.randomUUID() : '');
  }, [newDevice]);

  const finishSignIn = (res: LoginResponse, verified: boolean) => {
    if (res.token && res.user) {
      setStatus({ type: 'success', message: verified ? 'Verified. This device is now trusted.' : 'Identity verified.' });
      setTimeout(
        () => setAuth(res.token!, res.user!, { score: result?.score ?? res.score ?? null, reasons: result?.reasons ?? res.reasons ?? [], verified }),
        600
      );
    }
  };

  const signIn = async () => {
    if (!deviceHash) {
      setStatus({ type: 'error', message: 'Still reading this device. Try again in a moment.' });
      return;
    }
    setLoading(true);
    setStatus(null);
    setResult(null);
    try {
      const ip = demoMode ? simulatedIp.trim() || publicIp || undefined : undefined;
      const res = await api.post<LoginResponse>('/login', { username, password, deviceHash, ip });
      setResult(res.data);
      if (res.data.action === 'CHALLENGE') {
        setChallenge(res.data);
      } else if (res.data.action === 'ALLOW') {
        finishSignIn(res.data, false);
      }
    } catch (err) {
      const data = (err as { response?: { data?: LoginResponse } }).response?.data;
      if (data?.action === 'BLOCK') {
        setResult(data);
        setStatus({ type: 'error', message: data.message || 'Sign-in blocked for security reasons.' });
      } else {
        setStatus({ type: 'error', message: errorMessage(err) });
      }
    } finally {
      setLoading(false);
    }
  };

  const register = async () => {
    setLoading(true);
    setStatus(null);
    setResult(null);
    try {
      await api.post('/register', { username, email, password });
      setStatus({ type: 'success', message: 'Account created. Signing you in...' });
      setMode('signin');
      setTimeout(signIn, 800);
    } catch (err) {
      setStatus({ type: 'error', message: errorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  const resetChallenge = () => {
    setChallenge(null);
    setStatus(null);
  };

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-950 overflow-hidden relative selection:bg-primary/30">
      <div className="absolute top-0 -left-20 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-0 -right-20 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[120px] animate-pulse delay-700" />

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md z-10 py-16">
        <div className="glass-card p-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />

          <div className="flex flex-col items-center mb-10">
            <div className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(139,92,246,0.4)]">
              <Shield className="text-white w-10 h-10" />
            </div>
            <h1 className="text-5xl font-black text-white tracking-tighter mb-2 italic">GUARDIAN</h1>
            <p className="text-primary font-black uppercase tracking-[0.3em] text-[9px]">Adaptive sign-in protection</p>
          </div>

          {challenge ? (
            <ChallengePanel challenge={challenge} onCancel={resetChallenge} onVerified={(res) => finishSignIn(res, true)} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-1 p-1 mb-8 rounded-2xl bg-white/5 border border-white/10" role="tablist">
                {(['signin', 'register'] as Mode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => {
                      setMode(m);
                      setStatus(null);
                      setResult(null);
                    }}
                    className={`py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
                      mode === m ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {m === 'signin' ? 'Sign in' : 'Create account'}
                  </button>
                ))}
              </div>

              <form
                className="space-y-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (mode === 'signin') signIn();
                  else register();
                }}
              >
                <Input
                  label="Username"
                  icon={User}
                  placeholder="Username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                />
                {mode === 'register' && (
                  <Input
                    label="Email"
                    icon={Mail}
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                )}
                <Input
                  label="Password"
                  icon={Lock}
                  type="password"
                  placeholder={mode === 'register' ? 'At least 8 characters' : '••••••••'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <Button loading={loading} type="submit">
                  {mode === 'signin' ? 'Sign in' : 'Create account'}
                </Button>
              </form>
            </>
          )}

          <AnimatePresence>
            {status && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`mt-8 p-4 rounded-2xl flex items-center gap-4 ${toneClasses[status.type]}`}
                role="status"
              >
                {status.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0" /> : <AlertCircle className="w-5 h-5 shrink-0" />}
                <p className="text-[13px] font-bold tracking-tight">{status.message}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {result?.score !== undefined && (
            <div className="mt-8 pt-6 border-t border-white/5">
              <RiskIndicator score={result.score} action={result.action} reasons={result.reasons} />
            </div>
          )}
        </div>

        {demoMode && !challenge && mode === 'signin' && (
          <div className="mt-6 glass rounded-3xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-primary">
              <FlaskConical className="w-4 h-4" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em]">Demo: simulate an attack</span>
            </div>
            <p className="text-[12px] text-slate-400">
              Sign in once normally to set your baseline. Then try another country's IP address or a new device to see Guardian
              challenge or block the attempt.
            </p>
            <Input
              label="IP address to score"
              icon={Globe}
              placeholder={publicIp ? `${publicIp} (your public IP)` : 'Your public IP'}
              value={simulatedIp}
              onChange={(e) => setSimulatedIp(e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'My IP', value: '' },
                { label: '8.8.8.8', value: '8.8.8.8' },
                { label: '81.2.69.160', value: '81.2.69.160' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSimulatedIp(preset.value)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                    simulatedIp === preset.value
                      ? 'bg-primary/20 border-primary/40 text-white'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-3 text-[13px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={newDevice}
                onChange={(e) => setNewDevice(e.target.checked)}
                className="w-4 h-4 accent-violet-500"
              />
              <Monitor className="w-4 h-4 text-slate-500" />
              Pretend to be a new device
            </label>
          </div>
        )}
      </motion.div>
    </div>
  );
};
