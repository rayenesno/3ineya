import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface Props {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function Modal({ open, title, onClose, children }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div
        className="absolute inset-0 bg-navy/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative z-10 w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl max-h-[92vh] overflow-y-auto">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold text-navy">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="close"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600 active:bg-slate-200"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-base font-bold text-navy">{label}</span>
      <input
        type={type}
        inputMode={type === 'number' ? 'decimal' : undefined}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-xl text-navy placeholder:text-slate-300 focus:border-navy focus:outline-none"
      />
    </label>
  );
}

export function PickOption({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-[56px] w-full rounded-2xl border-2 px-4 text-start text-lg font-bold transition-colors ${
        selected
          ? 'border-navy bg-navy/10 text-navy'
          : 'border-slate-200 bg-white text-slate-600'
      }`}
    >
      {children}
    </button>
  );
}

export function BigButton({
  label,
  onClick,
  variant = 'primary',
  disabled = false,
  type = 'button',
}: {
  label: string;
  onClick: () => void;
  variant?: 'primary' | 'green' | 'orange' | 'ghost' | 'danger';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const styles: Record<string, string> = {
    primary: 'bg-navy text-white active:bg-navy/85',
    green: 'bg-green text-white active:bg-green/85',
    orange: 'bg-orange text-white active:bg-orange/85',
    danger: 'bg-red text-white active:bg-red/85',
    ghost: 'bg-slate-100 text-navy active:bg-slate-200',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-[60px] w-full rounded-2xl px-4 py-3 text-lg font-extrabold shadow-sm transition-transform active:scale-[0.98] disabled:opacity-40 ${styles[variant]}`}
    >
      {label}
    </button>
  );
}
