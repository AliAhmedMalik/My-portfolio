/** The site mark: an A drawn as a small route between three stops. Same drawing as public/icon.svg. */
export default function Logo({ className = 'h-8 w-8' }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="14" fill="var(--color-accent)" />
      <g stroke="var(--color-paper)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15 49 32 14l17 35" strokeWidth="6" />
        <path d="M22.5 37h19" strokeWidth="4" strokeLinecap="butt" />
      </g>
      <circle cx="15" cy="49" r="5.5" fill="var(--color-paper)" />
      <circle cx="49" cy="49" r="5.5" fill="var(--color-paper)" />
      <circle cx="32" cy="14" r="5.5" fill="#e3b23c" />
    </svg>
  );
}
