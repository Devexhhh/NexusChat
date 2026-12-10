import Image from "next/image";
import Link from "next/link";

/** The Nexus app mark beside the name, set in Sinistre. */
export function Wordmark({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="group inline-flex items-center gap-2.5 rounded-sm" aria-label="Nexus home">
      <Image
        src="/logo-mark.webp"
        alt=""
        width={28}
        height={28}
        priority
        className="h-7 w-7 transition-transform duration-500 group-hover:-rotate-6"
      />
      <span className="font-display text-[1.55rem] leading-none" style={{ fontWeight: 400 }}>
        Nexus
      </span>
    </Link>
  );
}
