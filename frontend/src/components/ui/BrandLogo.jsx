export function BrandGlyph({ className = 'h-8 w-8' }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-md border border-[#242A35] bg-[#14171E] shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
        <path
          d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 0 1-1v-3"
          stroke="#F8FAFC"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.2" fill="#FF5500" />
      </svg>
    </div>
  );
}

export function BrandLogo({ subtitle = 'v1.0.4 • clearscope-eight.vercel.app', hideSubtitleOnMobile = false }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandGlyph />
      <div className="min-w-0">
        <div className="text-sm font-semibold tracking-tight text-[#F8FAFC] leading-none">ClearScope</div>
        {subtitle && (
          <div
            className={`mt-1 truncate text-[11px] text-[#94A3B8] ${
              hideSubtitleOnMobile ? 'hidden sm:block' : ''
            }`}
          >
            {subtitle}
          </div>
        )}
      </div>
    </div>
  );
}
