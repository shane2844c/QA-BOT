import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, getAdminSessionToken, isAdminPasswordConfigured } from "@/src/lib/admin-auth";

export async function GET() {
  if (!isAdminPasswordConfigured()) {
    return Response.json({ authenticated: false, configured: false }, { status: 503 });
  }

  const cookieStore = await cookies();
  const token = getAdminSessionToken();
  const authenticated = Boolean(token && cookieStore.get(ADMIN_SESSION_COOKIE)?.value === token);
  return Response.json({ authenticated, configured: true });
}

export async function POST(request: Request) {
  if (!isAdminPasswordConfigured()) {
    return Response.json({ error: "Admin password is not configured on the server." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const password = typeof body === "object" && body !== null && "password" in body
    ? String((body as { password: unknown }).password)
    : "";

  if (password !== process.env.QA_ADMIN_PASSWORD) {
    return Response.json({ error: "Incorrect password." }, { status: 401 });
  }

  const token = getAdminSessionToken();
  if (!token) {
    return Response.json({ error: "Admin password is not configured on the server." }, { status: 503 });
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  return Response.json({ authenticated: true });
}

export async function DELETE() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  return Response.json({ authenticated: false });
}
