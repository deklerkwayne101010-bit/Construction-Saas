'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { locales } from '../../i18n';

export function LocaleSwitcher() {
  const router = useRouter();
  const pathname = usePathname();
  const currentLocale = useLocale();
  const t = useTranslations('accessibility');

  const switchLocale = (newLocale: string) => {
    // Remove the current locale from the pathname
    const segments = pathname.split('/');
    segments.splice(1, 1); // Remove the locale segment

    // Add the new locale
    const newPath = `/${newLocale}${segments.join('/')}`;

    router.push(newPath);
  };

  return (
    <div className="relative">
      <label htmlFor="locale-select" className="sr-only">
        {t('languageSelector')}
      </label>
      <select
        id="locale-select"
        value={currentLocale}
        onChange={(e) => switchLocale(e.target.value)}
        className="appearance-none bg-white border border-gray-300 rounded-md px-3 py-2 pr-8 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        aria-label={t('languageSelector')}
      >
        {locales.map((locale) => (
          <option key={locale} value={locale}>
            {t(`languageOptions.${locale}`)}
          </option>
        ))}
      </select>
      <div className="absolute inset-y-0 right-0 flex items-center px-2 pointer-events-none">
        <svg
          className="w-4 h-4 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </div>
    </div>
  );
}