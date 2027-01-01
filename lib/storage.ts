import { adminFetch } from "./admin-fetch";
import { supabase } from "./supabase";

const BUCKET = "Veon";

export async function uploadImage(file: File, path: string): Promise<string> {
  const res = await adminFetch("/api/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path }),
  });
  const body: { token?: string; error?: string } = await res.json().catch(() => ({}));
  if (!res.ok || !body.token) throw new Error(body.error ?? "Upload was refused");

  const { error } = await supabase.storage
    .from(BUCKET)
    .uploadToSignedUrl(path, body.token, file);

  if (error) throw new Error(error.message);

  const {
    data: { publicUrl },
  } = supabase.storage.from(BUCKET).getPublicUrl(path);

  return publicUrl;
}

export async function deleteImage(path: string): Promise<void> {
  await supabase.storage.from(BUCKET).remove([path]);
}

export const uploadFile = uploadImage;
