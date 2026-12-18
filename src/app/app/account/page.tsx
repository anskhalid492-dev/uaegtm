import { redirect } from "next/navigation";

// "My account" now lives in Settings (founder brief, 2026-12-18): profile first; sign-in and
// devices under Login & security.
export default function AccountPage() {
  redirect("/app/settings/profile");
}
