import { motion } from 'framer-motion';

interface RiskIndicatorProps {
  score: number | null | undefined;
  action?: string;
  reasons?: string[];
}

const actionLabel: Record<string, string> = {
  ALLOW: 'Trusted sign-in',
  CHALLENGE: 'Verification required',
  BLOCK: 'High risk, blocked',
};

export const RiskIndicator = ({ score, action, reasons = [] }: RiskIndicatorProps) => {
  if (score === null || score === undefined) return null;

  const barColor = score >= 80 ? 'bg-emerald-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500';

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex justify-between items-end mb-2">
        <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
          {action ? actionLabel[action] || action : ''}
        </span>
        <span className="text-sm font-bold text-slate-200">Trust score: {score}/100</span>
      </div>
      <div
        className="w-full h-2 bg-black/30 rounded-full overflow-hidden"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-label="Trust score"
      >
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: 'easeOut' }}
          className={`h-full ${barColor}`}
        />
      </div>
      {reasons.length > 0 && (
        <ul className="mt-4 space-y-1.5">
          {reasons.map((reason) => (
            <li key={reason} className="text-[12px] text-slate-400 flex gap-2">
              <span className="text-slate-600">•</span>
              {reason}
            </li>
          ))}
        </ul>
      )}
    </motion.div>
  );
};
