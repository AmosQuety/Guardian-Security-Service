import { motion } from 'framer-motion';

interface RiskIndicatorProps {
  score: number | null;
  action?: string;
}

export const RiskIndicator = ({ score, action }: RiskIndicatorProps) => {
  if (score === null) return null;

  const getStatusColor = () => {
    if (score >= 80) return 'bg-emerald-500';
    if (score >= 40) return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getActionMessage = () => {
    if (action === 'ALLOW') return 'Secure & Verified';
    if (action === 'CHALLENGE') return 'Verification Required';
    if (action === 'BLOCK') return 'High Risk Blocked';
    return '';
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mt-8 pt-6 border-t border-white/10"
    >
      <div className="flex justify-between items-end mb-2">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          {getActionMessage()}
        </span>
        <span className="text-sm font-bold text-slate-200">
          Trust Score: {score}/100
        </span>
      </div>
      <div className="w-full h-2 bg-black/30 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className={`h-full ${getStatusColor()}`}
        />
      </div>
    </motion.div>
  );
};
