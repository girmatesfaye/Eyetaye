import { LoaderCircle } from "lucide-react";

export function WorkspaceLoading({ label }: { label: string }) {
  return (
    <section
      role="status"
      aria-label={label}
      className="grid min-h-[55vh] place-content-center justify-items-center gap-3 text-center text-copy-muted"
    >
      <LoaderCircle className="size-7 animate-spin text-brand" aria-hidden="true" />
      <p className="text-sm font-medium">{label}</p>
    </section>
  );
}
