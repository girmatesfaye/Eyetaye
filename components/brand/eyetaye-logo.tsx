import { cn } from "@/lib/utils";

interface EyetayeIconProps {
  className?: string;
}

/**
 * Eyetaye geometric Eye + Play brand mark.
 * Outer eye contour represents reach and visibility;
 * terracotta iris with white play glyph represents creator video and earnings.
 */
export function EyetayeIcon({ className }: EyetayeIconProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#0F3D3E" />
      <rect
        x="1"
        y="1"
        width="38"
        height="38"
        rx="10"
        stroke="#EADCC8"
        strokeOpacity="0.18"
        strokeWidth="1.2"
      />
      <path
        d="M6.5 20C10.1 13.9 14.7 11 20 11C25.3 11 29.9 13.9 33.5 20C29.9 26.1 25.3 29 20 29C14.7 29 10.1 26.1 6.5 20Z"
        stroke="#F6F1E9"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="6.4" fill="#C6601F" />
      <path
        d="M18.35 16.95L23.45 20L18.35 23.05V16.95Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

interface EyetayeLogoProps {
  className?: string;
  iconClassName?: string;
  wordmarkClassName?: string;
  compact?: boolean;
  subtitle?: string;
  variant?: "auto" | "light" | "dark";
  showAmharic?: boolean;
}

/**
 * Reusable Eyetaye brand lockup with the Hybrid Eye + Play mark and Manrope wordmark.
 */
export function EyetayeLogo({
  className,
  iconClassName,
  wordmarkClassName,
  compact = false,
  subtitle,
  variant = "auto",
  showAmharic = false,
}: EyetayeLogoProps) {
  const wordmarkTone =
    variant === "light"
      ? "text-white"
      : variant === "dark"
        ? "text-[#0F3D3E]"
        : "text-copy-primary";

  const subtitleTone =
    variant === "light"
      ? "text-white/70"
      : variant === "dark"
        ? "text-[#334244]"
        : "text-copy-muted";

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      <EyetayeIcon className={iconClassName} />
      {!compact && (
        <span className="min-w-0 leading-tight">
          <span className="flex items-baseline gap-1.5">
            <span
              className={cn(
                "truncate font-[var(--font-heading)] text-lg font-bold tracking-tight",
                wordmarkTone,
                wordmarkClassName,
              )}
            >
              Eyetaye
            </span>
            {showAmharic && (
              <span className={cn("text-xs font-medium", subtitleTone)} lang="am">
                እይታዬ
              </span>
            )}
          </span>
          {subtitle && (
            <span className={cn("block truncate text-xs", subtitleTone)}>{subtitle}</span>
          )}
        </span>
      )}
    </span>
  );
}
