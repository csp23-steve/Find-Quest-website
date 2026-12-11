export function PrismBrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fqPrismGrad" x1="4" y1="2" x2="32" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0EA5E9" />
          <stop offset="48%" stopColor="#6366F1" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient id="fqFacetGrad" x1="18" y1="6" x2="29" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <path
        d="M18 3C11.373 3 6 8.373 6 15c0 8.5 12 18 12 18s12-9.5 12-18c0-6.627-5.373-12-12-12Z"
        fill="url(#fqPrismGrad)"
      />
      <path
        d="M18 3v30c0 0 12-9.5 12-18 0-6.627-5.373-12-12-12Z"
        fill="url(#fqFacetGrad)"
      />
      <circle cx="18" cy="14.5" r="4.5" fill="white" fillOpacity="0.95" />
    </svg>
  );
}
