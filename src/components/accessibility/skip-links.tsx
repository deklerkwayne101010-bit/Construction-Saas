'use client';

import { useSkipLinks } from '@/lib/accessibility';

export function SkipLinks() {
  const { skipToContent, skipToNavigation } = useSkipLinks();

  return (
    <div className="sr-only focus-within:not-sr-only">
      <a
        href="#main-content"
        className="fixed top-4 left-4 z-50 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        onClick={(e) => {
          e.preventDefault();
          skipToContent();
        }}
      >
        Skip to main content
      </a>
      <a
        href="#main-navigation"
        className="fixed top-16 left-4 z-50 bg-blue-600 text-white px-4 py-2 rounded-md shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
        onClick={(e) => {
          e.preventDefault();
          skipToNavigation();
        }}
      >
        Skip to navigation
      </a>
    </div>
  );
}