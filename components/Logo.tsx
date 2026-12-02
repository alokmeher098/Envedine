// EN[V]EDINE wordmark: the V mark replaces the letter V.
export function VMark() {
  return (
    <svg viewBox="290 266 500 612" aria-hidden="true">
      <line x1="327" y1="326" x2="536" y2="742" stroke="var(--lime-v)" strokeWidth="38" strokeLinecap="round" />
      <line x1="752" y1="302" x2="545" y2="746" stroke="var(--lime-v)" strokeWidth="60" strokeLinecap="round" />
      <circle cx="540" cy="793" r="54" fill="var(--lime-v)" />
    </svg>
  );
}

export default function Logo({ href = '/', className = '' }: { href?: string; className?: string }) {
  return (
    <a href={href} className={'logo ' + className} aria-label="Envedine home">
      <span aria-hidden="true">EN</span>
      <VMark />
      <span aria-hidden="true">EDINE</span>
    </a>
  );
}

export function Check({ color = 'var(--ok)', size = 18 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}
