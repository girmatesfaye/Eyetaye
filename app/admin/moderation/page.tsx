import { ModerationQueue } from "@/components/admin/moderation-queue";

export default function ModerationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-copy-primary">Moderation Queue</h1>
      </div>
      <ModerationQueue />
    </div>
  );
}
