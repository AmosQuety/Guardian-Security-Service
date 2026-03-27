import { useAuthStore } from './store/useAuthStore';
import { LoginPage } from './pages/LoginPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { LogOut, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

function App() {
  const { isAuthenticated, logout } = useAuthStore();
  const [view, setView] = React.useState<'auth' | 'admin'>('auth');

  return (
    <div className="min-h-screen bg-slate-950 font-['Outfit']">
      {/* Global Header / Admin Toggle (Demo Only) */}
      <div className="fixed top-6 right-6 z-50 flex gap-3">
        {isAuthenticated && (
           <motion.button 
           initial={{ opacity: 0, scale: 0.9 }}
           animate={{ opacity: 1, scale: 1 }}
           onClick={logout}
           className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest flex items-center gap-2 hover:bg-red-500/20 transition-all"
         >
           <LogOut className="w-3.5 h-3.5" />
           Terminate Session
         </motion.button>
        )}
        
        <div className="bg-white/5 border border-white/10 rounded-xl p-1 flex gap-1">
          <button 
            onClick={() => setView('auth')}
            className={`px-4 py-2 rounded-[10px] text-[10px] font-black uppercase tracking-widest transition-all ${
              view === 'auth' ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Access
          </button>
          <button 
            onClick={() => setView('admin')}
            className={`px-4 py-2 rounded-[10px] text-[10px] font-black uppercase tracking-widest transition-all ${
              view === 'admin' ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-slate-500 hover:text-slate-300'
            }`}
          >
            Audit
          </button>
        </div>
      </div>

      {view === 'auth' ? <LoginPage /> : <AdminDashboard />}
      
      {/* Footer Branding */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 pointer-events-none opacity-20">
        <ShieldCheck className="w-4 h-4 text-primary" />
        <span className="text-[10px] font-black text-white tracking-[0.4em] uppercase">Guardian Secured Terminal</span>
      </div>
    </div>
  );
}

// Support for React.useState in App.tsx without direct React import
import React from 'react';

export default App;
