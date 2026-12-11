export function BrandOnboardingProgress({ step }: { step: 1 | 2 }) {
  return (
    <nav aria-label="Brand account setup">
      <ol className="grid grid-cols-2 gap-4">
        <li
          aria-current={step === 1 ? "step" : undefined}
          className={`border-t-2 pt-2 text-sm font-medium ${
            step >= 1 ? "border-primary text-primary" : "border-border text-muted-foreground"
          }`}
        >
          1. Your details
        </li>
        <li
          aria-current={step === 2 ? "step" : undefined}
          className={`border-t-2 pt-2 text-sm font-medium ${
            step >= 2 ? "border-primary text-primary" : "border-border text-muted-foreground"
          }`}
        >
          2. Company profile
        </li>
      </ol>
    </nav>
  );
}
