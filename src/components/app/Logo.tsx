export function LogoMark({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <path d="M10 8h9l5 5v11a0 0 0 0 1 0 0H10z" className="fill-primary-foreground" opacity=".95" />
      <path d="M13 15h8M13 19h8M13 23h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" className="text-primary" />
    </svg>
  );
}
