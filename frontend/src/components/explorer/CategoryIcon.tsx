import type { SchemaCategoryKey } from '@/services/explorer';

export function CategoryIcon({ category }: { category: SchemaCategoryKey }) {
  switch (category) {
    case 'tables':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 10h18M9 10v10" />
        </svg>
      );
    case 'views':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
          <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
          <circle cx="12" cy="12" r="2.5" />
        </svg>
      );
    case 'procedures':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
          <circle cx="12" cy="12" r="8" />
          <path d="m10 9 5 3-5 3V9Z" strokeLinejoin="round" />
        </svg>
      );
    case 'functions':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
          <path d="M15 4c-2.5 0-3.5 1.5-3.5 4v8c0 2.5-1 4-3.5 4" strokeLinecap="round" />
          <path d="M8.5 11h6" strokeLinecap="round" />
        </svg>
      );
    case 'triggers':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
          <path d="M13 3 5 14h6l-1 7 8-11h-6l1-7Z" strokeLinejoin="round" />
        </svg>
      );
  }
}
