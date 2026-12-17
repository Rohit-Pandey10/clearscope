export function BrandGlyph({ className = 'h-7 w-7' }) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 28 28" className="h-full w-full" fill="none">
        <path
          d="M14.8 4.2C8.9 4.2 4.2 8.9 4.2 14.8c0 3.7 1.8 6.9 4.7 8.8.4.3 1 0 1-.5V16c0-1.6 1.3-2.9 2.9-2.9h7.1c.5 0 .8-.6.5-1-1.9-2.9-5.1-4.9-8.8-4.9h3.2z"
          fill="#FF6A1A"
        />
        <path
          d="M15.4 15.2c-1.1 0-2 .9-2 2v6.1c0 .5.6.8 1 .5 5.2-1.4 9.1-6.1 9.1-11.8 0-.4-.5-.7-.9-.4-1.6 1.2-3.9 3.6-7.2 3.6z"
          fill="#FF6A1A"
          fillOpacity="0.65"
        />
      </svg>
    </div>
  );
}

export function BrandLogo({ subtitle = '' }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <BrandGlyph className="h-6 w-6" />
      <div className="min-w-0">
        <div className="text-[15px] font-semibold tracking-tight text-[#F3EFE8] leading-none">
          Clear<span className="text-[#FF6A1A]">Scope</span>
        </div>
        {subtitle && (
          <div className="mt-1 truncate text-xs text-[#757068]">{subtitle}</div>
        )}
      </div>
    </div>
  );
}
