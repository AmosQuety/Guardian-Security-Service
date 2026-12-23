import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, RefreshCcw, MapPin, Monitor, Clock, Lock } from 'lucide-react';
import { Action, api, errorMessage, LogEntry, LogPage, Stats } from '../lib/api';
import { useAuthStore } from '../store/useAuthStore';
import { toneClasses } from '../components/ui';

const ACTIONS: Action[] = ['ALLOW', 'CHALLENGE', 'BLOCK', 'DENIED', 'LOCKED'];

const actionStyle: Record<Action, string> = {
  ALLOW: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  CHALLENGE: 'text-amber-400 bg-amber-400/10 border-amber-400/20',
  BLOCK: 'text-red-400 bg-red-400/10 border-red-400/20',
  DENIED: 'text-slate-300 bg-slate-400/10 border-slate-400/20',
  LOCKED: 'text-fuchsia-400 bg-fuchsia-400/10 border-fuchsia-400/20',
};

const actionHelp: Record<Action, string> = {
  ALLOW: 'Trusted, signed in',
  CHALLENGE: 'Asked for an email code',
  BLOCK: 'Stopped as high risk',
  DENIED: 'Wrong password or unknown user',
  LOCKED: 'Too many wrong passwords',
};

const challengeLabel: Record<string, string> = {
  PENDING: 'code not entered yet',
  VERIFIED: 'verified',
  FAILED: 'too many wrong codes',
  EXPIRED: 'code expired',
};

export const AdminDashboard = () => {
  const { isAuthenticated, user } = useAuthStore();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [stats, setStats] = useState<{ allTime: Stats; last24h: Stats } | null>(null);
  const [filter, setFilter] = useState<Action | ''>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = isAuthenticated && user?.role === 'ADMIN';

  const load = useCallback(
    async (cursor?: number) => {
      setLoading(true);
      setError(null);
      try {
        const params = { limit: 50, ...(filter ? { action: filter } : {}), ...(cursor ? { cursor } : {}) };
        const [page, statsRes] = await Promise.all([
          api.get<LogPage>('/admin/logs', { params }),
          cursor ? Promise.resolve(null) : api.get<{ allTime: Stats; last24h: Stats }>('/admin/stats'),
        ]);
        setLogs((current) => (cursor ? [...current, ...page.data.items] : page.data.items));
        setNextCursor(page.data.nextCursor);
        if (statsRes) setStats(statsRes.data);
      } catch (err) {
        setError(errorMessage(err, 'Could not load the audit log.'));
      } finally {
        setLoading(false);
      }
    },
    [filter]
  );

  useEffect(() => {
    if (isAdmin) load();
  }, [isAdmin, load]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center p-6 bg-slate-950">
        <div className="glass-card p-10 max-w-md text-center space-y-4">
          <Lock className="w-10 h-10 text-primary mx-auto" />
          <h1 className="text-2xl font-black text-white">Admins only</h1>
          <p className="text-sm text-slate-400">
            {isAuthenticated
              ? 'Your account can sign in, but only an admin can read the audit log.'
              : 'Sign in with an admin account to read the audit log.'}
          </p>
          <p className="text-xs text-slate-500">
            Make an admin with <code className="text-slate-300">npm run create-admin</code> in the backend folder.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-8 pt-24 text-slate-200">
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-wrap gap-4 justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-black text-white flex items-center gap-3">
              <Shield className="text-primary w-8 h-8" />
              Audit dashboard
            </h1>
            <p className="text-slate-500 mt-1 text-sm">Every sign-in attempt, its trust score and why.</p>
          </div>
          <button
            onClick={() => load()}
            disabled={loading}
            className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 px-6 py-2.5 rounded-xl transition-all font-semibold"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </header>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-8">
            <StatCard label="Last 24 hours" value={stats.last24h.total} hint={`${stats.allTime.total} all time`} />
            {ACTIONS.map((action) => (
              <StatCard key={action} label={action} value={stats.last24h.byAction[action] ?? 0} hint={actionHelp[action]} tone={action} />
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Filter by outcome">
          {(['', ...ACTIONS] as const).map((action) => (
            <button
              key={action || 'all'}
              onClick={() => setFilter(action)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                filter === action ? 'bg-primary/20 border-primary/40 text-white' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {action || 'All'}
            </button>
          ))}
        </div>

        {error && <p className={`p-4 rounded-xl text-sm font-semibold mb-4 ${toneClasses.error}`}>{error}</p>}

        <div className="bg-white/[0.02] border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/[0.02] text-slate-500 text-[10px] uppercase tracking-[0.2em] font-black">
                  <th className="py-5 px-6">Time</th>
                  <th className="py-5 px-6">Account</th>
                  <th className="py-5 px-6">Signals</th>
                  <th className="py-5 px-6">Trust</th>
                  <th className="py-5 px-6">Why</th>
                  <th className="py-5 px-6 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {logs.map((log) => {
                  const name = log.user?.username || log.usernameAttempted || 'Unknown';
                  const reasons = log.signals.filter((s) => s.penalty > 0);
                  return (
                    <motion.tr key={log.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="align-top">
                      <td className="py-5 px-6 whitespace-nowrap">
                        <div className="text-sm font-bold text-slate-300">{new Date(log.createdAt).toLocaleTimeString()}</div>
                        <div className="text-[11px] text-slate-600">{new Date(log.createdAt).toLocaleDateString()}</div>
                      </td>
                      <td className="py-5 px-6">
                        <div className="text-sm font-bold text-white">{name}</div>
                        {!log.user && log.usernameAttempted && <div className="text-[11px] text-slate-500">no such account</div>}
                      </td>
                      <td className="py-5 px-6 space-y-1.5 text-xs text-slate-400">
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3 h-3 text-slate-600" />
                          {log.attemptCity}, {log.attemptCountry}
                          <span className="text-slate-600 font-mono">{log.ipAddress}</span>
                        </div>
                        <div className="flex items-center gap-2" title={log.deviceHash}>
                          <Monitor className="w-3 h-3 text-slate-600" />
                          <span className="font-mono">{log.deviceHash.substring(0, 10)}…</span>
                          {log.wasTrustedDevice && <span className="text-emerald-500">trusted</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="w-3 h-3 text-slate-600" />
                          {String(log.localHour).padStart(2, '0')}:00 local
                        </div>
                      </td>
                      <td className="py-5 px-6">
                        <div className="w-28">
                          <div
                            className={`text-[11px] font-black mb-1 ${
                              log.trustScore < 40 ? 'text-red-400' : log.trustScore < 80 ? 'text-amber-400' : 'text-emerald-400'
                            }`}
                          >
                            {log.trustScore}/100
                          </div>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${log.trustScore < 40 ? 'bg-red-500' : log.trustScore < 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                              style={{ width: `${log.trustScore}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-5 px-6 text-xs text-slate-400 max-w-xs">
                        {reasons.length === 0 ? (
                          <span className="text-slate-600">{log.actionTaken === 'DENIED' ? 'Credentials did not match' : 'No risk signals'}</span>
                        ) : (
                          <ul className="space-y-1">
                            {reasons.map((s) => (
                              <li key={s.code}>
                                {s.message} <span className="text-slate-600">(−{s.penalty})</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className="py-5 px-6 text-right whitespace-nowrap">
                        <span className={`inline-flex px-3 py-1.5 rounded-lg text-[10px] font-black border ${actionStyle[log.actionTaken]}`}>
                          {log.actionTaken}
                        </span>
                        {log.challengeStatus && (
                          <div className="text-[11px] text-slate-500 mt-1">{challengeLabel[log.challengeStatus] || log.challengeStatus}</div>
                        )}
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
            {logs.length === 0 && !loading && (
              <div className="py-20 text-center">
                <p className="text-slate-500 text-sm font-medium">No sign-in attempts yet.</p>
              </div>
            )}
          </div>
        </div>

        {nextCursor && (
          <div className="mt-6 text-center">
            <button
              onClick={() => load(nextCursor)}
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 font-semibold"
            >
              Load older attempts
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const StatCard = ({ label, value, hint, tone }: { label: string; value: number; hint: string; tone?: Action }) => (
  <div className={`p-4 rounded-2xl border ${tone ? actionStyle[tone] : 'bg-white/5 border-white/10 text-white'}`}>
    <div className="text-[10px] font-black uppercase tracking-widest opacity-80">{label}</div>
    <div className="text-2xl font-black mt-1">{value}</div>
    <div className="text-[11px] opacity-70 mt-1">{hint}</div>
  </div>
);
