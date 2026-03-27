import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import { Shield, RefreshCcw, MapPin, Monitor, Clock, ChevronRight } from 'lucide-react';

const API_URL = 'http://localhost:3000/api';

interface LogEntry {
  id: number;
  user?: { username: string };
  ipAddress: string;
  attemptCity: string;
  attemptCountry: string;
  localHour: number;
  deviceHash: string;
  trustScore: number;
  actionTaken: string;
  createdAt: string;
}

export const AdminDashboard = () => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/logs`);
      setLogs(res.data);
    } catch (e) {
      console.error('Failed to fetch logs', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getActionColor = (action: string) => {
    switch (action) {
      case 'ALLOW': return 'text-emerald-400 bg-emerald-400/10 border-emerald-400/20';
      case 'CHALLENGE': return 'text-amber-400 bg-amber-400/10 border-amber-400/20';
      case 'BLOCK': return 'text-red-400 bg-red-400/10 border-red-400/20';
      default: return 'text-slate-400 bg-slate-400/10';
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 p-8 text-slate-200">
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h1 className="text-3xl font-black text-white flex items-center gap-3">
              <Shield className="text-primary w-8 h-8" />
              Audit Dashboard
            </h1>
            <p className="text-slate-500 mt-1 uppercase tracking-widest text-[10px] font-bold">Guardian Visibility Protocol</p>
          </div>
          <button 
            onClick={fetchLogs}
            disabled={loading}
            className="flex items-center gap-2 bg-white/5 border border-white/10 hover:bg-white/10 px-6 py-2.5 rounded-xl transition-all font-semibold"
          >
            <RefreshCcw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </header>

        <div className="bg-white/[0.02] border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-white/[0.02] text-slate-500 text-[10px] uppercase tracking-[0.2em] font-black">
                  <th className="py-6 px-8">Timestamp</th>
                  <th className="py-6 px-8">Identity</th>
                  <th className="py-6 px-8">Signal Intel</th>
                  <th className="py-6 px-8">Trust Analysis</th>
                  <th className="py-6 px-8 text-right">Protocol Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {logs.map((log) => (
                  <motion.tr 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    key={log.id} 
                    className="hover:bg-white/[0.01] transition-colors group"
                  >
                    <td className="py-6 px-8">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-300">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                        <span className="text-[10px] text-slate-600">
                          {new Date(log.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </td>
                    <td className="py-6 px-8">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
                          <span className="text-primary font-bold text-xs uppercase">
                            {log.user?.username?.[0] || 'U'}
                          </span>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-bold text-white transition-colors group-hover:text-primary">
                            {log.user?.username || 'Unidentified'}
                          </span>
                          <span className="text-[10px] text-slate-500 font-mono">
                            ID: {log.id}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-6 px-8">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <MapPin className="w-3 h-3 text-slate-600" />
                          {log.attemptCity}, {log.attemptCountry}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <Monitor className="w-3 h-3 text-slate-600" />
                          {log.deviceHash.substring(0, 12)}...
                        </div>
                      </div>
                    </td>
                    <td className="py-6 px-8">
                      <div className="flex items-center gap-4">
                        <div className="flex flex-col w-32">
                          <div className="flex justify-between text-[10px] font-black mb-1">
                            <span className={log.trustScore < 40 ? 'text-red-400' : log.trustScore < 80 ? 'text-amber-400' : 'text-emerald-400'}>
                              {log.trustScore}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                            <div 
                              className={`h-full transition-all duration-1000 ${
                                log.trustScore < 40 ? 'bg-red-500' : log.trustScore < 80 ? 'bg-amber-500' : 'bg-emerald-500'
                              }`} 
                              style={{ width: `${log.trustScore}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          <Clock className="w-3 h-3" />
                          {log.localHour}:00
                        </div>
                      </div>
                    </td>
                    <td className="py-6 px-8 text-right">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-[10px] font-black border transition-all ${getActionColor(log.actionTaken)}`}>
                        {log.actionTaken}
                        <ChevronRight className="ml-1 w-3 h-3" />
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            {logs.length === 0 && !loading && (
              <div className="py-20 text-center">
                <p className="text-slate-500 text-sm font-medium">No security events intercepted yet.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
