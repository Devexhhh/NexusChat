import { colorFor } from "../../lib/config";

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const color = colorFor(name);
  return (
    <span
      aria-hidden="true"
      className="inline-flex shrink-0 items-center justify-center rounded-[3px] font-semibold text-ink"
      style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
