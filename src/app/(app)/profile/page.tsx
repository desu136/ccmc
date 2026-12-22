import { PasswordForm } from "@/features/account/components/password-form";
import { ProfileForm } from "@/features/account/components/profile-form";
import { getOwnerProfile } from "@/features/account/service";
import { requirePageSession } from "@/lib/auth-guard";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const ctx = await requirePageSession("account:manage");
  const profile = await getOwnerProfile(getDb(), ctx);

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <div className="rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs sm:p-6">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-stone-900">Personal information</h2>
            <p className="mt-0.5 text-sm text-stone-600">
              Update your name, email address, and optional phone number.
            </p>
          </div>
          <ProfileForm
            initialFullName={profile.fullName}
            initialEmail={profile.email}
            initialPhone={profile.phone}
          />
        </div>

        <div
          id="password"
          className="scroll-mt-24 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs sm:p-6"
        >
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-stone-900">Change password</h2>
            <p className="mt-0.5 text-sm text-stone-600">
              Confirm your current password to set a new one. Other active sessions will be signed
              out automatically.
            </p>
          </div>
          <PasswordForm />
        </div>
      </div>
    </section>
  );
}
