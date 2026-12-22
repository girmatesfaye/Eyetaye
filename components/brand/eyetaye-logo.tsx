import { cn } from "@/lib/utils";

interface EyetaIconProps {
  className?: string;
}

const EYE_E_PATH =
  "M 33.8 13.4 C 31.2 6.2, 25.2 2.2, 18.0 2.2 C 8.8 2.2, 2.0 9.6, 2.0 19.0 C 2.0 28.4, 8.8 35.8, 18.6 35.8 C 27.8 35.8, 34.2 30.0, 36.0 20.4 C 31.8 23.2, 25.6 26.2, 18.8 27.2 C 13.2 28.0, 9.4 24.8, 9.4 18.8 C 9.4 12.6, 13.4 9.0, 18.8 9.0 C 22.8 9.0, 25.8 10.8, 27.4 13.6 L 33.8 13.4 Z";

const PLAY_TRIANGLE_PATH =
  "M 14.0 13.6 Q 14.0 11.4, 15.9 12.5 L 23.6 17.0 Q 25.5 18.1, 23.6 19.2 L 15.9 23.7 Q 14.0 24.8, 14.0 22.6 Z";

const WORDMARK_Y_PATH =
  "M 41.2 16.8 L 50.0 16.8 L 55.8 31.6 L 61.6 16.8 L 70.4 16.8 L 56.8 47.4 C 55.0 51.4, 51.8 53.0, 47.0 53.0 L 43.8 53.0 L 43.8 45.6 L 46.2 45.6 C 48.0 45.6, 49.1 44.7, 49.8 42.9 L 51.0 40.0 Z";

const WORDMARK_E_PATH =
  "M 102.6 31.8 L 79.4 31.8 C 80.1 35.5, 83.0 37.6, 87.8 37.6 C 91.2 37.6, 93.8 36.4, 95.6 34.4 L 101.8 38.6 C 98.4 42.4, 93.4 44.2, 87.6 44.2 C 78.4 44.2, 71.6 38.6, 71.6 30.2 C 71.6 21.8, 78.2 16.2, 87.4 16.2 C 96.6 16.2, 102.8 22.0, 102.8 30.4 L 102.8 31.8 Z M 79.6 26.8 L 94.6 26.8 C 93.9 23.7, 91.2 21.7, 87.4 21.7 C 83.4 21.7, 80.5 23.7, 79.6 26.8 Z";

const WORDMARK_T_PATH =
  "M 109.6 8.2 L 117.6 8.2 L 117.6 16.8 L 124.4 16.8 L 124.4 23.6 L 117.6 23.6 L 117.6 33.8 C 117.6 35.8, 118.7 36.9, 120.8 36.9 L 124.4 36.9 L 124.4 43.6 L 118.8 43.6 C 112.6 43.6, 109.6 40.3, 109.6 34.2 L 109.6 23.6 L 104.8 23.6 L 104.8 16.8 L 109.6 16.8 Z";

const WORDMARK_A_PATH =
  "M 152.0 16.8 L 160.0 16.8 L 160.0 43.6 L 152.0 43.6 L 152.0 40.4 C 149.8 42.8, 146.6 44.2, 142.6 44.2 C 134.6 44.2, 128.6 38.4, 128.6 30.2 C 128.6 22.0, 134.6 16.2, 142.6 16.2 C 146.6 16.2, 149.8 17.6, 152.0 20.0 Z M 144.2 37.2 C 148.4 37.2, 151.6 34.2, 151.6 30.2 C 151.6 26.2, 148.4 23.2, 144.2 23.2 C 140.0 23.2, 136.8 26.2, 136.8 30.2 C 136.8 34.2, 140.0 37.2, 144.2 37.2 Z";

/**
 * eyeta compact Eye + Play app mark derived from the signature "e".
 */
export function EyetaIcon({ className }: EyetaIconProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("size-8 shrink-0", className)}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#0F3D3E" />
      <g transform="translate(4.8, 4.8) scale(0.80)">
        <path d={EYE_E_PATH} fill="#F6F1E9" />
        <path d={PLAY_TRIANGLE_PATH} fill="#C6601F" />
      </g>
    </svg>
  );
}

interface EyetaLogoProps {
  className?: string;
  iconClassName?: string;
  wordmarkClassName?: string;
  compact?: boolean;
  subtitle?: string;
  variant?: "auto" | "light" | "dark";
  showAmharic?: boolean;
}

/**
 * Reusable eyeta brand lockup featuring the bold Eye + Play SVG wordmark.
 */
export function EyetaLogo({
  className,
  iconClassName,
  wordmarkClassName,
  compact = false,
  subtitle,
  variant = "auto",
  showAmharic = false,
}: EyetaLogoProps) {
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

  if (compact) {
    return (
      <span className={cn("inline-flex min-w-0 items-center", className)}>
        <EyetaIcon className={iconClassName} />
      </span>
    );
  }

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <span className="min-w-0 leading-tight">
        <span className="flex items-center gap-1.5">
          <svg
            viewBox="4 6 158 49"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={cn("h-7 w-auto shrink-0", wordmarkTone, wordmarkClassName)}
            role="img"
            aria-label="eyeta"
          >
            <g transform="translate(4.0, 11.4) scale(0.98)">
              <path d={EYE_E_PATH} fill="currentColor" />
              <path d={PLAY_TRIANGLE_PATH} fill="#C6601F" />
            </g>
            <path d={WORDMARK_Y_PATH} fill="currentColor" />
            <path d={WORDMARK_E_PATH} fill="currentColor" fillRule="evenodd" />
            <path d={WORDMARK_T_PATH} fill="currentColor" />
            <path d={WORDMARK_A_PATH} fill="currentColor" fillRule="evenodd" />
          </svg>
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
    </span>
  );
}
