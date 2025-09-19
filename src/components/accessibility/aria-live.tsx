'use client';

import { useAriaLive } from '@/lib/accessibility';

interface AriaLiveProps {
  politeness?: 'polite' | 'assertive';
  className?: string;
}

export function AriaLive({ politeness = 'polite', className = '' }: AriaLiveProps) {
  const { message } = useAriaLive(politeness);

  return (
    <div
      aria-live={politeness}
      aria-atomic="true"
      className={`sr-only ${className}`}
      role="status"
    >
      {message}
    </div>
  );
}

// Hook to announce messages to screen readers
export function useScreenReaderAnnouncement() {
  const { announce } = useAriaLive();

  return {
    announcePolite: (message: string) => announce(message),
    announceAssertive: (message: string) => {
      // For assertive announcements, we need a separate instance
      const assertiveAnnounce = useAriaLive('assertive');
      assertiveAnnounce.announce(message);
    }
  };
}