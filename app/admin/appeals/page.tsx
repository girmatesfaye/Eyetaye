import { AppealsQueue } from "@/components/admin/appeals-queue";

export default function AdminAppealsPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Appeals</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review creator appeals. Overrule to approve the clip, or uphold the original rejection.
        </p>
      </div>
      <AppealsQueue />
    </div>
  );
}
