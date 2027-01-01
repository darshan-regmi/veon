import { createClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/admin-auth";
import { isAllowedUploadPath } from "@/lib/upload-path";

/** Issues a one-file signed upload URL to an admin. */
export async function POST(request: Request) {
  const refused = await requireAdmin(request);
  if (refused) return refused;

  const body = await request.json().catch(() => null);
  const path: unknown = body?.path;
  if (!isAllowedUploadPath(path)) {
    return Response.json({ error: "Upload path not allowed" }, { status: 400 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return Response.json({ error: "Uploads are not configured" }, { status: 500 });
  }

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });
  const { data, error } = await supabase.storage.from("Veon").createSignedUploadUrl(path);
  if (error) return Response.json({ error: error.message }, { status: 502 });

  return Response.json({ token: data.token });
}
