import { cn } from "@/lib/utils";

interface EyetayeIconProps {
  className?: string;
}

/**
 * Eyetaye Hybrid Eye + Play mark.
 * Outer almond eye represents perspective and visibility;
 * inner iris and play triangle represent creator video and influence.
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
      <rect width="40" height="40" rx="11" fill="#386641" />
      <path
        d="M6.5 20C9.7 13.8 14.5 10.5 20 10.5C25.5 10.5 30.3 13.8 33.5 20C30.3 26.2 25.5 29.5 20 29.5C14.5 29.5 9.7 26.2 6.5 20Z"
        stroke="#F2E8CF"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="6.25" fill="#6A994E" />
      <path d="M18.1 16.9L23.5 20L18.1 23.1V16.9Z" fill="#A7C957" />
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
 * Reusable Eyetaye brand lockup with the Hybrid Eye + Play mark and Space Grotesk wordmark.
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
        ? "text-[#023047]"
        : "text-copy-primary";

  const subtitleTone =
    variant === "light"
      ? "text-white/70"
      : variant === "dark"
        ? "text-[#46502F]"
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
