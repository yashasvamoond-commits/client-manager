import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export const inputCls =
  'w-full h-12 px-3.5 rounded-xl bg-slate-100/80 border border-transparent text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-100 transition';

export const textareaCls =
  'w-full px-3.5 py-3 rounded-xl bg-slate-100/80 border border-transparent text-[16px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-100 transition';

/** Bottom sheet on phones, centred dialog on desktop. */
export const Sheet: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ open, title, subtitle, onClose, children, footer }) => {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-end md:items-center justify-center">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] nd-fade" onClick={onClose} />
      <div className="nd-sheet relative w-full md:max-w-lg bg-white rounded-t-[28px] md:rounded-3xl shadow-2xl flex flex-col max-h-[92dvh] md:max-h-[85vh]">
        <div className="md:hidden flex justify-center pt-2.5">
          <span className="w-10 h-1.5 rounded-full bg-slate-200" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-3 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-slate-900 leading-tight">{title}</h3>
            {subtitle && <p className="text-[13px] text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 shrink-0 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 py-4 flex-1">{children}</div>
        {footer && (
          <div className="px-5 pt-3 pb-4 border-t border-slate-100 bg-white rounded-b-3xl pb-safe">
            <div className="pb-1">{footer}</div>
          </div>
        )}
      </div>
    </div>
  );
};

export const Field: React.FC<{
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ label, hint, children, className }) => (
  <label className={`block ${className || ''}`}>
    <span className="block text-[13px] font-semibold text-slate-600 mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-[12px] text-slate-400 mt-1">{hint}</span>}
  </label>
);

/** Big rupee amount input with optional quick-pick chips. */
export const AmountInput: React.FC<{
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  quick?: number[];
  placeholder?: string;
}> = ({ value, onChange, autoFocus, quick, placeholder }) => (
  <div>
    <div className="relative">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-2xl font-semibold text-slate-400">₹</span>
      <input
        type="text"
        inputMode="decimal"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/[^0-9.]/g, ''))}
        placeholder={placeholder || '0'}
        className="w-full h-16 pl-10 pr-4 rounded-2xl bg-slate-100/80 border border-transparent text-3xl font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:bg-white focus:border-brand-500 focus:ring-4 focus:ring-brand-100 transition"
      />
    </div>
    {quick && quick.length > 0 && (
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
        {quick.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onChange(String(q))}
            className="shrink-0 px-3 py-1.5 rounded-full bg-slate-100 text-slate-700 text-[13px] font-semibold active:bg-slate-200"
          >
            ₹{q.toLocaleString('en-IN')}
          </button>
        ))}
      </div>
    )}
  </div>
);

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: React.ReactNode }>;
  className?: string;
}) {
  return (
    <div className={`flex p-1 rounded-xl bg-slate-200/70 ${className || ''}`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 min-w-0 px-2 py-2 rounded-lg text-[13px] font-semibold transition truncate ${
            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Card: React.FC<{ className?: string; children: React.ReactNode; onClick?: () => void }> = ({
  className,
  children,
  onClick
}) => (
  <div
    onClick={onClick}
    className={`bg-white rounded-2xl shadow-[0_1px_3px_rgba(15,23,42,0.06)] border border-slate-200/60 ${
      onClick ? 'active:scale-[0.99] transition cursor-pointer' : ''
    } ${className || ''}`}
  >
    {children}
  </div>
);

export const SectionTitle: React.FC<{ children: React.ReactNode; action?: React.ReactNode }> = ({
  children,
  action
}) => (
  <div className="flex items-center justify-between mb-2 mt-1 px-1">
    <h3 className="text-[13px] font-bold uppercase tracking-wide text-slate-500">{children}</h3>
    {action}
  </div>
);

export const PrimaryButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'brand' | 'green' | 'rose' | 'dark' }
> = ({ tone = 'brand', className, children, ...rest }) => {
  const tones = {
    brand: 'bg-brand-600 active:bg-brand-700 text-white',
    green: 'bg-emerald-600 active:bg-emerald-700 text-white',
    rose: 'bg-rose-600 active:bg-rose-700 text-white',
    dark: 'bg-slate-900 active:bg-slate-800 text-white'
  } as const;
  return (
    <button
      {...rest}
      className={`w-full h-13 min-h-[52px] rounded-2xl font-semibold text-[16px] flex items-center justify-center gap-2 disabled:opacity-40 transition active:scale-[0.99] ${tones[tone]} ${className || ''}`}
    >
      {children}
    </button>
  );
};

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }> = ({
  icon,
  title,
  text,
  action
}) => (
  <div className="text-center py-10 px-6">
    <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
      {icon}
    </div>
    <p className="font-semibold text-slate-700">{title}</p>
    {text && <p className="text-sm text-slate-500 mt-1">{text}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Avatar: React.FC<{ name: string; size?: 'sm' | 'md' | 'lg' }> = ({ name, size = 'md' }) => {
  const initials = name
    .replace(/^(M\/s|Dr\.|Shri|Smt\.|Mr\.|Mrs\.|Ms\.|Adv\.)\s*/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  const palette = [
    'bg-indigo-100 text-indigo-700',
    'bg-emerald-100 text-emerald-700',
    'bg-amber-100 text-amber-800',
    'bg-rose-100 text-rose-700',
    'bg-sky-100 text-sky-700',
    'bg-violet-100 text-violet-700'
  ];
  const idx = name.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0) % palette.length;
  const sizes = { sm: 'w-9 h-9 text-xs', md: 'w-11 h-11 text-sm', lg: 'w-14 h-14 text-lg' };
  return (
    <div className={`${sizes[size]} ${palette[idx]} rounded-full flex items-center justify-center font-bold shrink-0`}>
      {initials || '?'}
    </div>
  );
};
