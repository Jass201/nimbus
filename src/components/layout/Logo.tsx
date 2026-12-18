export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="16" fill="color-mix(in srgb, var(--primary) 22%, var(--card))" />
      <path d="M32 12l17 10v20L32 52 15 42V22z" fill="none" stroke="var(--primary)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M32 24l8 5v10l-8 5-8-5V29z" fill="var(--primary)" />
    </svg>
  );
}
