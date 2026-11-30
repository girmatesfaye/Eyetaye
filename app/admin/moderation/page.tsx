import { ModerationQueue } from "@/components/admin/moderation-queue";

export default function ModerationPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Moderation Queue</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Review submitted clips. Approve to track, or reject with a written reason.
        </p>
      </div>
      <ModerationQueue />
    </div>
  );
}
