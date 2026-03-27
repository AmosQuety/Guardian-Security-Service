import React, { useState } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Lock, User, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useFingerprint, usePublicIP, Button, Input } from '../components/ui';
import { RiskIndicator } from '../components/RiskIndicator';
import { useAuthStore } from '../store/useAuthStore';

const API_URL = 'http://localhost:3000/api';

export const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | 'warning', message: string } | null>(null);
  const [authData, setAuthData] = useState<{ score: number, action: string } | null>(null);

  const deviceHash = useFingerprint();
  const ip = usePublicIP();
  const { setAuth } = useAuthStore();

  const handleAuth = async (isRegister: boolean) => {
    setLoading(true);
    setStatus(null);
    setAuthData(null);

    try {
      const endpoint = isRegister ? 'register' : 'login';
      const payload = isRegister 
        ? { username, password }
        : { username, password, deviceHash, ip };

      const res = await axios.post(`${API_URL}/${endpoint}`, payload);
      
      if (isRegister) {
        setStatus({ type: 'success', message: 'Account created! Authenticating...' });
        // Automatically login after registration for better UX
        setTimeout(() => handleAuth(false), 1500);
      } else {
        const { score, action, token } = res.data;
        setAuthData({ score, action });

        if (action === 'ALLOW') {
          setStatus({ type: 'success', message: 'Identity verified. Redirecting...' });
          setTimeout(() => setAuth(token, { username }), 1000);
        } else if (action === 'CHALLENGE') {
          setStatus({ type: 'warning', message: 'Anomalous activity detected. Step-up required.' });
        }
      }
    } catch (err: any) {
      const errorData = err.response?.data;
      if (errorData?.action === 'BLOCK') {
        setAuthData({ score: errorData.score, action: 'BLOCK' });
        setStatus({ type: 'error', message: 'Security protocols: Access denied.' });
      } else {
        setStatus({ type: 'error', message: Array.isArray(errorData?.error) ? errorData.error[0].message : (errorData?.error || 'System error.') });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center p-6 bg-slate-950 overflow-hidden relative selection:bg-primary/30">
      {/* Dynamic Background */}
      <div className="absolute top-0 -left-20 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] animate-pulse" />
      <div className="absolute bottom-0 -right-20 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[120px] animate-pulse delay-700" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md z-10"
      >
        <div className="glass-card p-10 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50" />
          
          <div className="flex flex-col items-center mb-12">
            <motion.div 
              whileHover={{ rotate: 5, scale: 1.1 }}
              className="w-20 h-20 bg-primary rounded-3xl flex items-center justify-center mb-6 shadow-[0_0_40px_rgba(139,92,246,0.4)] relative group"
            >
              <Shield className="text-white w-10 h-10 transition-transform group-hover:scale-110" />
              <div className="absolute inset-0 bg-white/20 rounded-3xl blur-xl opacity-0 group-hover:opacity-100 transition-opacity" />
            </motion.div>
            <h1 className="text-5xl font-black text-white tracking-tighter mb-2 italic">GUARDIAN</h1>
            <div className="flex items-center gap-3">
              <span className="h-[1px] w-8 bg-white/10" />
              <p className="text-primary font-black uppercase tracking-[0.3em] text-[9px]">Production Grade Security</p>
              <span className="h-[1px] w-8 bg-white/10" />
            </div>
          </div>

          <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); handleAuth(false); }}>
            <Input 
              label="Identity"
              icon={User}
              placeholder="Username"
              value={username}
              onChange={(e: any) => setUsername(e.target.value)}
            />
            <Input 
              label="Credential"
              icon={Lock}
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e: any) => setPassword(e.target.value)}
            />

            <div className="pt-4 space-y-4">
              <Button loading={loading} type="submit">
                Access System
              </Button>
              <button 
                type="button"
                onClick={() => handleAuth(true)}
                className="w-full text-slate-500 hover:text-primary text-[11px] font-bold uppercase tracking-widest transition-colors duration-300"
              >
                Request New Identity
              </button>
            </div>
          </form>

          <AnimatePresence>
            {status && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className={`mt-8 p-4 rounded-2xl flex items-center gap-4 ${
                  status.type === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                  status.type === 'warning' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                  'bg-red-500/10 text-red-400 border border-red-500/20'
                }`}
              >
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  status.type === 'success' ? 'bg-emerald-500/20' :
                  status.type === 'warning' ? 'bg-amber-500/20' :
                  'bg-red-500/20'
                }`}>
                  {status.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                </div>
                <p className="text-[13px] font-bold tracking-tight">{status.message}</p>
              </motion.div>
            )}
          </AnimatePresence>

          {authData && (
            <div className="mt-8 pt-6 border-t border-white/5">
              <RiskIndicator score={authData.score} action={authData.action} />
            </div>
          )}
        </div>

        <div className="mt-10 flex justify-between items-center px-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">Protocol</span>
            <span className="text-[11px] text-slate-400 font-black">ADAPTIVE-V2</span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-slate-600 font-bold uppercase tracking-widest">Status</span>
            <div className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-[11px] text-slate-400 font-black">ENFORCED</span>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
