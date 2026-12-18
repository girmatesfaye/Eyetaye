import { Loading } from "@/components/ui/loading";

export function WorkspaceLoading({ label }: { label: string }) {
  return <Loading variant="page" label={label} />;
}
