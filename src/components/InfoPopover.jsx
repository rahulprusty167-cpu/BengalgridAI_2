import { useState, useId, useRef, useLayoutEffect, cloneElement, isValidElement } from 'react';
import { Info } from 'lucide-react';

/**
 * Lightweight, theme-aware, viewport-clamped accessible info popover.
 * Appears on hover or keyboard focus, dismisses on Escape, and uses
 * pointer-events-none on the floating card so adjacent controls remain clickable.
 */
export default function InfoPopover({
  title,
  description,
  activeMeaning,
  isActive = false,
  position = 'bottom',
  align = 'center',
  wrapperClassName = 'relative inline-flex',
  children,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [shiftX, setShiftX] = useState(0);
  const popoverId = useId();
  const popoverRef = useRef(null);

  useLayoutEffect(() => {
    if (!isOpen || !popoverRef.current) {
      setShiftX(0);
      return;
    }

    const rect = popoverRef.current.getBoundingClientRect();
    const margin = 10;
    let delta = 0;

    if (rect.left < margin) {
      delta = margin - rect.left;
    } else if (rect.right > window.innerWidth - margin) {
      delta = window.innerWidth - margin - rect.right;
    }

    setShiftX(delta);
  }, [isOpen, position, align]);

  const handleKeyDown = (e) => {
    if (e.key === 'Escape' && isOpen) {
      e.stopPropagation();
      setIsOpen(false);
    }
  };

  const posClass =
    position === 'top'
      ? 'bottom-full mb-2'
      : 'top-full mt-2';

  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  const enhancedChild = isValidElement(children)
    ? cloneElement(children, {
        'aria-describedby': isOpen ? popoverId : children.props?.['aria-describedby'],
      })
    : children;

  return (
    <div
      className={wrapperClassName}
      onMouseEnter={() => setIsOpen(true)}
      onMouseLeave={() => setIsOpen(false)}
      onFocus={() => setIsOpen(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          setIsOpen(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      {enhancedChild}

      {isOpen && (
        <div
          ref={popoverRef}
          id={popoverId}
          role="tooltip"
          style={{
            transform:
              align === 'center'
                ? `translateX(calc(-50% + ${shiftX}px))`
                : `translateX(${shiftX}px)`,
          }}
          className={`absolute ${posClass} ${alignClass} z-[650] w-60 max-w-[calc(100vw-20px)] p-2.5 rounded-xl bg-white/95 dark:bg-[#03045e]/95 backdrop-blur-md border border-[#90e0ef] dark:border-[#00b4d8]/60 shadow-dropdown text-left pointer-events-none select-none`}
        >
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[11px] font-bold text-[#03045e] dark:text-white flex items-center gap-1">
              <Info className="w-3 h-3 text-[#0077b6] dark:text-[#48cae4] flex-shrink-0" />
              <span>{title}</span>
            </span>
            <span
              className={`text-[9px] font-mono uppercase font-bold px-1.5 py-0.2 rounded ${
                isActive
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-[#caf0f8]/70 dark:bg-[#023e8a] text-[#023e8a] dark:text-[#90e0ef] border border-[#90e0ef] dark:border-[#0077b6]'
              }`}
            >
              {isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <p className="text-[11px] text-[#023e8a]/90 dark:text-[#ade8f4] leading-snug">
            {description}
          </p>

          {activeMeaning && (
            <p className="text-[10px] text-[#0077b6] dark:text-[#48cae4] font-medium mt-1.5 pt-1 border-t border-[#90e0ef]/50 dark:border-[#0077b6]/40 leading-snug">
              {activeMeaning}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
