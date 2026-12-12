import { clearSessionCookie } from "@/lib/admin/auth/session";
import { isSameOrigin } from "@/lib/admin/auth/verify";

export const dynamic = "force-dynamic";

// Clears the admin session cookie, then returns to the sign-in page.
export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) {
    return Response.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(null, {
    status: 303,
    headers: { Location: "/admin/login", "Set-Cookie": clearSessionCookie(), "Cache-Control": "no-store" },
  });
}
