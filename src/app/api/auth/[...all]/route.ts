// Customer authentication endpoints (Better Auth, C-38). Admin auth lives under /api/admin.
import { getAuth } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

async function handle(request: Request) {
  const auth = await getAuth(new URL(request.url).origin);
  if (!auth) return Response.json({ error: "Customer sign-in isn't set up in this environment." }, { status: 503 });
  return auth.handler(request);
}

export { handle as GET, handle as POST };
