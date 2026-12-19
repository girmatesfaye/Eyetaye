import { ModerationQueue } from "@/components/admin/moderation-queue";

export default function ModerationPage() {
  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Moderation Queue</h1>
      </div>
      <ModerationQueue />
    </div>
  );
}
