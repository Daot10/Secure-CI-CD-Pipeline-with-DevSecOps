import type { LogoId } from '@/types/brand';

interface LogoProps {
  id: LogoId | string | null | undefined;
  size?: number;
  className?: string;
}

/**
 * Simple, original SVG marks. All are abstract geometry so nothing can be
 * mistaken for a real company's branding.
 */
const MARKS: Record<LogoId, JSX.Element> = {
  'pet-shop': (
    <g stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" fill="none">
      <circle cx={12} cy={14.2} r={4.6} />
      <circle cx={5.2} cy={8.2} r={2} fill="currentColor" stroke="none" />
      <circle cx={9.8} cy={5.8} r={2} fill="currentColor" stroke="none" />
      <circle cx={14.6} cy={5.8} r={2} fill="currentColor" stroke="none" />
      <circle cx={19} cy={8.4} r={2} fill="currentColor" stroke="none" />
      <path d="M10.4 13.4c.8-1 2.4-1 3.2 0" />
    </g>
  ),
  retail: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
      <path d="M4.8 8.6h14.4L18 19.4H6L4.8 8.6Z" />
      <path d="M9.2 8.6V7.1a2.8 2.8 0 0 1 5.6 0v1.5" />
    </g>
  ),
  market: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round">
      <path d="M4.4 9.6h15.2v8.2a1.6 1.6 0 0 1-1.6 1.6H6a1.6 1.6 0 0 1-1.6-1.6V9.6Z" />
      <path d="M4.4 9.6 6.2 4.6h11.6l1.8 5" />
      <path d="M9.4 14h5.2" />
    </g>
  ),
  restaurant: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
      <path d="M7 4v16M5 4v5a2 2 0 0 0 4 0V4" />
      <path d="M16 20V4c2.4 1 3.4 3 3.4 6S18.4 14 16 14" />
    </g>
  ),
  boutique: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
      <path d="M12 4.4 19 9l-1.6 10.6H6.6L5 9l7-4.6Z" />
      <path d="M9.6 12.4a2.4 2.4 0 0 0 4.8 0" strokeLinecap="round" />
    </g>
  ),
  parking: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
      <rect x={3.6} y={3.6} width={16.8} height={16.8} rx={4} />
      <path d="M10 16.8V7.2h3.1a3 3 0 0 1 0 6H10" strokeLinecap="round" />
    </g>
  ),
  event: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round">
      <path d="M4.2 9.6V6.6a1.6 1.6 0 0 1 1.6-1.6h12.4a1.6 1.6 0 0 1 1.6 1.6v3a2.4 2.4 0 0 0 0 4.8v3a1.6 1.6 0 0 1-1.6 1.6H5.8a1.6 1.6 0 0 1-1.6-1.6v-3a2.4 2.4 0 0 0 0-4.8Z" />
      <path d="M12 7.6v8.8" strokeDasharray="2 2" />
    </g>
  ),
  service: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14.6 4.6a4.4 4.4 0 0 0 4.8 5.8l-9.4 9.4a2.2 2.2 0 0 1-3.1-3.1l9.4-9.4" />
      <path d="M5.2 19.6h.01" />
    </g>
  ),
  vet: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 19.8s-6.8-4.1-6.8-8.8a3.9 3.9 0 0 1 6.8-2.4 3.9 3.9 0 0 1 6.8 2.4c0 4.7-6.8 8.8-6.8 8.8Z" />
      <path d="M12 11.4v3.6M10.2 13.2h3.6" />
    </g>
  ),
  pharmacy: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
      <rect x={4.2} y={4.2} width={15.6} height={15.6} rx={4} />
      <path d="M12 8.4v7.2M8.4 12h7.2" />
    </g>
  ),
  signature: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
      <path d="M4 15.2c2.6-.4 3.4-6.8 5.2-6.8 1.6 0 .6 5.4 2.6 6.2 1.7.7 2.4-4.2 4-4 1.4.2.7 3.4 4.2 3.2" />
      <path d="M4 19.4h16" strokeDasharray="2 2.5" />
    </g>
  ),
  minimal: (
    <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
      <path d="M5 7.2h14M5 12h14M5 16.8h8" />
    </g>
  ),
};

export function Logo({ id, size = 32, className }: LogoProps) {
  const key = (id ?? 'minimal') as LogoId;
  const render = MARKS[key] ?? MARKS.minimal;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Business logo"
      focusable="false"
    >
      {render}
    </svg>
  );
}
