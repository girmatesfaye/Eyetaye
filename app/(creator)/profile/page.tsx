import { Suspense } from "react";
import { ProfileSettings } from "@/components/profile/profile-settings";
import { getSession } from "@/lib/auth/server";
import { getCreatorProfile } from "@/lib/profile/service";

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="py-12 text-sm text-copy-muted">Loading profile settings…</p>}>
      <ProfileContent />
    </Suspense>
  );
}

async function ProfileContent() {
  const session = await getSession();
  const profile = session?.role === "CREATOR" ? await getCreatorProfile(session.userId) : null;
  return <ProfileSettings initialProfile={profile} />;
}