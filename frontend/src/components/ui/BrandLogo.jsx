export function BrandGlyph({ className = 'h-7 w-7' }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-[4px] border border-[#22262E] bg-[#161A20] shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
        <path
          d="M8 4H5a1 1 0 0 0-1 1v3M16 4h3a1 1 0 0 1 1 1v3M8 20H5a1 1 0 0 1-1-1v-3M16 20h3a1 1 0 0 0 1-1v-3"
          stroke="#F3F4F6"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <rect x="10.25" y="10.25" width="3.5" height="3.5" fill="#F97316" />
      </svg>
    </div>
  );
}

export function BrandLogo({ subtitle = '' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandGlyph />
      <div className="min-w-0">
        <div className="text-sm font-semibold tracking-tight text-[#F3F4F6] leading-none">ClearScope</div>
        {subtitle && (
          <div className="mt-1 truncate font-mono text-[11px] text-[#6B7280]">{subtitle}</div>
        )}
      </div>
    </div>
  );
}
