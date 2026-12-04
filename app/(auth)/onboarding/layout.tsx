import type { ReactNode } from "react";

export default function OnboardingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background px-4 py-12">
      <div className="flex w-full max-w-2xl flex-col items-center justify-center">{children}</div>
    </div>
  );
}

