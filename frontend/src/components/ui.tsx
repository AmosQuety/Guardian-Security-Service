import React from 'react';
import { motion, HTMLMotionProps } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

type ButtonProps = Omit<HTMLMotionProps<'button'>, 'children'> & {
  children: React.ReactNode;
  loading?: boolean;
  variant?: 'primary' | 'secondary';
};

export const Button = ({ children, loading, variant = 'primary', className = '', disabled, ...props }: ButtonProps) => (
  <motion.button
    whileHover={disabled || loading ? undefined : { scale: 1.02, y: -2 }}
    whileTap={disabled || loading ? undefined : { scale: 0.98 }}
    disabled={disabled || loading}
    className={`w-full relative overflow-hidden group py-4 px-6 rounded-2xl font-bold transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed ${
      variant === 'primary'
        ? 'bg-primary text-white shadow-[0_8px_20px_rgba(139,92,246,0.3)] hover:shadow-[0_12px_30px_rgba(139,92,246,0.5)]'
        : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
    } ${className}`}
    {...props}
  >
    <div className="absolute inset-0 bg-gradient-to-r from-white/0 via-white/20 to-white/0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
    {loading ? (
      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-label="Loading" />
    ) : (
      children
    )}
  </motion.button>
);

type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  icon?: LucideIcon;
  label?: string;
};

export const Input = ({ icon: Icon, label, id, ...props }: InputProps) => {
  const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);
  return (
    <div className="space-y-2 group">
      {label && (
        <label
          htmlFor={inputId}
          className="text-[10px] uppercase tracking-[0.2em] font-bold text-slate-500 ml-1 group-focus-within:neon-text transition-all"
        >
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-primary transition-colors duration-300" />
        )}
        <input
          id={inputId}
          className={`w-full bg-black/40 border border-white/5 group-focus-within:border-primary/50 group-focus-within:ring-4 group-focus-within:ring-primary/10 rounded-2xl py-4 ${
            Icon ? 'pl-12' : 'pl-4'
          } pr-4 text-white placeholder:text-slate-600 focus:outline-none transition-all duration-300`}
          {...props}
        />
      </div>
    </div>
  );
};

type Tone = 'success' | 'warning' | 'error';

export const toneClasses: Record<Tone, string> = {
  success: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20',
  warning: 'bg-amber-500/10 text-amber-400 border border-amber-500/20',
  error: 'bg-red-500/10 text-red-400 border border-red-500/20',
};
