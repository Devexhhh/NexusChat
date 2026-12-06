import Link from "next/link";

/** Two overlapping rooms: the mark. Set in Sinistre beside it. */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5 rounded-sm" aria-label="Nexus home">
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="text-cream">
        <rect x="1" y="1" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <rect
          x="7"
          y="7"
          width="12"
          height="12"
          rx="2"
          fill="currentColor"
          className="transition-transform duration-500 group-hover:-translate-x-px group-hover:-translate-y-px"
        />
      </svg>
      <span className="font-display text-[1.55rem] leading-none" style={{ fontWeight: 700 }}>
        Nexus
      </span>
    </Link>
  );
}
