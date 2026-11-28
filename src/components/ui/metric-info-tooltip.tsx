'use client';

import { useState, useRef, useEffect } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MetricInfoTooltipProps {
  title: string;
  formula?: string;
  description: string;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

export default function MetricInfoTooltip({
  title,
  formula,
  description,
  align = 'left',
  className,
}: MetricInfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  return (
    <span
      ref={containerRef}
      className={cn('relative inline-flex items-center align-middle print:hidden no-print', className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          setOpen((prev) => !prev);
        }}
        aria-label={`What is ${title}?`}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none"
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <span
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'absolute top-full mt-2 z-50 w-72 sm:w-80 p-3.5 rounded-xl bg-slate-900 text-white shadow-xl border border-slate-700 text-left font-normal normal-case tracking-normal leading-relaxed block',
            align === 'left' && 'left-0',
            align === 'center' && 'left-1/2 -translate-x-1/2',
            align === 'right' && 'right-0'
          )}
        >
          <span className="text-xs font-bold text-white block mb-1">{title}</span>
          {formula && (
            <span className="block text-[11px] font-mono bg-slate-800 text-blue-300 border border-slate-700 rounded-lg px-2.5 py-1.5 mb-2">
              {formula}
            </span>
          )}
          <span className="text-[11px] text-slate-300 block leading-relaxed">
            {description}
          </span>
        </span>
      )}
    </span>
  );
}
