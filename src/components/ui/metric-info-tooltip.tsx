'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
  className,
}: MetricInfoTooltipProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    placeAbove: false,
  });

  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const updatePosition = useCallback(() => {
    if (!buttonRef.current || typeof window === 'undefined') return;
    const rect = buttonRef.current.getBoundingClientRect();
    const tooltipWidth = Math.min(310, window.innerWidth - 24);
    const margin = 12;

    // Center horizontally relative to the info icon, clamped strictly inside the viewport
    let left = rect.left + rect.width / 2 - tooltipWidth / 2;
    if (left < margin) left = margin;
    if (left + tooltipWidth > window.innerWidth - margin) {
      left = window.innerWidth - tooltipWidth - margin;
    }

    // Place below by default; flip above if near the bottom of the viewport
    const estimatedHeight = 170;
    const placeAbove =
      rect.bottom + estimatedHeight + margin > window.innerHeight &&
      rect.top - estimatedHeight > margin;

    const top = placeAbove ? rect.top - 8 : rect.bottom + 8;

    setCoords({ top, left, placeAbove });
  }, []);

  const handleOpen = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    updatePosition();
    setOpen(true);
  };

  const handleCloseDelayed = () => {
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 120);
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        buttonRef.current &&
        !buttonRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    }

    function handleScrollOrResize() {
      updatePosition();
    }

    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  return (
    <span
      className={cn('inline-flex items-center align-middle shrink-0 print:hidden no-print', className)}
      onMouseEnter={handleOpen}
      onMouseLeave={handleCloseDelayed}
    >
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
          if (open) {
            setOpen(false);
          } else {
            handleOpen();
          }
        }}
        aria-label={`What is ${title}?`}
        className="inline-flex items-center justify-center w-4 h-4 rounded-full text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer focus:outline-none shrink-0"
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseEnter={handleOpen}
            onMouseLeave={handleCloseDelayed}
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              width: 'min(310px, calc(100vw - 24px))',
              transform: coords.placeAbove ? 'translateY(-100%)' : 'none',
              zIndex: 99999,
            }}
            className="p-3.5 rounded-xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-left font-normal normal-case tracking-normal leading-relaxed pointer-events-auto print:hidden no-print"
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
          </div>,
          document.body
        )}
    </span>
  );
}
