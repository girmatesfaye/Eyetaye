import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const loadingContainerVariants = cva("", {
  variants: {
    variant: {
      inline: "inline-flex items-center justify-center gap-2 align-middle",
      section:
        "flex min-h-48 w-full flex-col items-center justify-center gap-3 text-center text-copy-muted",
      page: "grid min-h-[55vh] w-full place-content-center justify-items-center gap-3.5 text-center text-copy-muted",
    },
  },
  defaultVariants: {
    variant: "inline",
  },
});

const spinnerSizeVariants = cva("relative inline-flex shrink-0 items-center justify-center", {
  variants: {
    size: {
      xs: "size-3.5",
      sm: "size-4",
      md: "size-6",
      lg: "size-9",
    },
  },
  defaultVariants: {
    size: "sm",
  },
});

export interface LoadingProps
  extends React.ComponentProps<"span">,
    VariantProps<typeof loadingContainerVariants>,
    VariantProps<typeof spinnerSizeVariants> {
  label?: string;
}

function Loading({
  className,
  variant = "inline",
  size,
  label,
  ...props
}: LoadingProps) {
  const resolvedSize =
    size ?? (variant === "page" ? "lg" : variant === "section" ? "md" : "sm");
  const isCompact = resolvedSize === "xs" || resolvedSize === "sm";

  return (
    <span
      data-slot="loading"
      data-variant={variant}
      data-size={resolvedSize}
      role={props["aria-hidden"] ? undefined : "status"}
      aria-label={
        props["aria-hidden"] ? undefined : (props["aria-label"] ?? label ?? "Loading")
      }
      className={cn(loadingContainerVariants({ variant }), className)}
      {...props}
    >
      <span className={spinnerSizeVariants({ size: resolvedSize })} aria-hidden="true">
        {isCompact ? (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="size-full animate-spin"
          >
            <circle
              cx="12"
              cy="12"
              r="9.5"
              stroke="currentColor"
              strokeOpacity="0.2"
              strokeWidth="2.5"
            />
            <path
              d="M12 2.5a9.5 9.5 0 0 1 9.5 9.5"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        ) : (
          <>
            <span
              className="absolute inset-0 rounded-full bg-brand/10 blur-[2px] animate-pulse"
            />
            <svg viewBox="0 0 40 40" fill="none" className="relative size-full">
              <circle
                cx="20"
                cy="20"
                r="16.5"
                className="stroke-brand/15"
                strokeWidth="2.75"
              />
              <circle
                cx="20"
                cy="20"
                r="16.5"
                className="origin-center animate-spin stroke-brand"
                strokeWidth="2.75"
                strokeLinecap="round"
                strokeDasharray="62 104"
              />
              <circle
                cx="20"
                cy="20"
                r="10.5"
                className="origin-center animate-[spin_1.4s_linear_infinite_reverse] stroke-gold"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeDasharray="28 66"
              />
              <circle cx="20" cy="20" r="2.25" className="fill-brand/80 animate-pulse" />
            </svg>
          </>
        )}
      </span>
      {label ? (
        <span
          className={cn(
            "font-medium",
            variant === "inline" ? "text-inherit" : "text-sm text-copy-muted"
          )}
        >
          {label}
        </span>
      ) : null}
    </span>
  );
}

export { Loading, loadingContainerVariants, spinnerSizeVariants };

