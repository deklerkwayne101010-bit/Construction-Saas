'use client';

import { useFocusTrap } from '@/lib/accessibility';
import { ReactNode, forwardRef } from 'react';

interface FocusTrapProps {
  children: ReactNode;
  isActive: boolean;
  className?: string;
}

export const FocusTrap = forwardRef<HTMLDivElement, FocusTrapProps>(
  ({ children, isActive, className = '' }, ref) => {
    const containerRef = useFocusTrap(isActive);

    return (
      <div
        ref={(node) => {
          // Handle both refs
          if (ref) {
            if (typeof ref === 'function') {
              ref(node);
            } else {
              ref.current = node;
            }
          }
          // Also set the container ref for focus trap
          if (containerRef.current !== node) {
            containerRef.current = node;
          }
        }}
        className={className}
        tabIndex={-1}
        aria-modal={isActive ? 'true' : undefined}
        role={isActive ? 'dialog' : undefined}
      >
        {children}
      </div>
    );
  }
);

FocusTrap.displayName = 'FocusTrap';