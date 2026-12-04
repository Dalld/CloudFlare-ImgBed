export function BrandMark({ logoUrl, size = 28 }: { logoUrl?: string; size?: number }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="Logo"
        style={{ width: size, height: size }}
        className="rounded-lg object-cover ring-1 ring-black/5 dark:ring-white/10"
      />
    );
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
    >
      <rect width="32" height="32" rx="8" className="fill-zinc-950 dark:fill-zinc-50" />
      <rect
        x="7.5"
        y="7.5"
        width="17"
        height="17"
        rx="4"
        className="stroke-white/90 dark:stroke-zinc-950"
        strokeWidth="1.75"
      />
      <circle
        cx="16"
        cy="16"
        r="3.75"
        className="stroke-white dark:stroke-zinc-950"
        strokeWidth="1.75"
      />
      <circle cx="21.25" cy="10.75" r="1.25" className="fill-white dark:fill-zinc-950" />
    </svg>
  );
}
