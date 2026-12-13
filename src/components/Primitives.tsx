import React, { useState } from 'react';
import { Info, X } from 'lucide-react';
import type { Language } from '../types/vijeta.ts';

interface ProgressRingProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  max,
  size = 96,
  strokeWidth = 8,
  label,
  sublabel,
}) => {
  const safeMax = Math.max(1, max);
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-slate-200 dark:text-slate-800"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="text-blue-600 dark:text-blue-500 transition-[stroke-dashoffset] duration-300 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums leading-none">
          {label ?? `${Math.round(ratio * 100)}%`}
        </span>
        {sublabel ? (
          <span className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            {sublabel}
          </span>
        ) : null}
      </div>
    </div>
  );
};

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-slate-800 dark:bg-slate-900"
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
              active
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export const AdMobBannerSlot: React.FC<{
  surface: 'home' | 'practice';
  lang: Language;
  isOffline: boolean;
}> = ({ surface, lang, isOffline }) => {
  const [collapsed, setCollapsed] = useState(false);

  // Blueprint §19.2 & §37.4: Collapse height when offline or dismissed; only on Home/Practice
  if (collapsed || isOffline) return null;

  return (
    <aside
      aria-label={lang === 'hi' ? 'प्रायोजित विज्ञापन स्थान' : 'Sponsored banner'}
      data-surface={surface}
      className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-100/70 px-4 py-2.5 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500 shrink-0">
          Ad
        </span>
        <p className="truncate">
          {lang === 'hi'
            ? 'VIJETA सभी राजस्थान GK अभ्यास व नोट्स को निःशुल्क रखने के लिए अनुमत AdMob बैनर का उपयोग करता है।'
            : 'VIJETA remains free via non-intrusive AdMob placements (never shown during active tests or reading).'}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setCollapsed(true)}
        aria-label={lang === 'hi' ? 'बैनर छिपाएँ' : 'Hide banner'}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 shrink-0"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </aside>
  );
};

export const CoachMarkBanner: React.FC<{
  title: string;
  body: string;
  onDismiss: () => void;
  dismissLabel: string;
}> = ({ title, body, onDismiss, dismissLabel }) => (
  <div className="flex items-start justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800 dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-slate-200">
    <div className="flex items-start gap-3">
      <Info className="mt-0.5 h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
      <div>
        <p className="font-semibold text-slate-900 dark:text-slate-100">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{body}</p>
      </div>
    </div>
    <button
      type="button"
      onClick={onDismiss}
      className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 dark:text-blue-300 dark:hover:bg-blue-900/40 whitespace-nowrap"
    >
      {dismissLabel}
    </button>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
    <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
    <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
    {actionLabel && onAction ? (
      <button
        type="button"
        onClick={onAction}
        className="mt-5 min-h-[44px] rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
      >
        {actionLabel}
      </button>
    ) : null}
  </div>
);
