import { supabase } from "@/integrations/supabase/client";
import { t } from "@/i18n";

export const AVATAR_BUCKET = "profile-photos";
export function validateAvatar(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error(t("Elige una imagen JPG, PNG o WebP."));
  if (!file.size || file.size > 8 * 1024 * 1024)
    throw new Error(t("La foto debe ocupar como máximo 8 MB."));
}
// Re-encoding removes EXIF metadata and bounds the stored image dimensions.
export async function prepareAvatar(file: File): Promise<Blob> {
  validateAvatar(file);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side || image.naturalWidth * image.naturalHeight > 40_000_000)
      throw new Error(t("No se pudo leer la foto. Prueba con otra imagen."));
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context) throw new Error(t("No se pudo preparar la foto."));
    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      512,
      512,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.85),
    );
    if (!blob || blob.type !== "image/webp" || blob.size > 1024 * 1024)
      throw new Error(t("No se pudo preparar la foto."));
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function avatarForPerson(id: string) {
  const { data, error } = await supabase
    .from("profiles")
    .select("avatar_path")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data?.avatar_path) return null;
  const result = await supabase.storage.from(AVATAR_BUCKET).createSignedUrl(data.avatar_path, 120);
  if (result.error) throw result.error;
  return result.data.signedUrl;
}
export async function cleanupAvatarFile(userId: string, path: string) {
  if (!path.startsWith(`${userId}/`)) return false;
  const current = await supabase.from("profiles").select("avatar_path").eq("id", userId).single();
  if (current.error) return false;
  if (current.data.avatar_path === path) return true;
  const result = await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  return !result.error;
}
export async function saveAvatar(userId: string, file: File | null) {
  // Read the authoritative path before replacing it, rather than trusting local state.
  const previous = await supabase.from("profiles").select("avatar_path").eq("id", userId).single();
  if (previous.error) throw previous.error;
  let next: string | null = null;
  if (file) {
    const blob = await prepareAvatar(file);
    next = `${userId}/${crypto.randomUUID()}.webp`;
    const upload = await supabase.storage
      .from(AVATAR_BUCKET)
      .upload(next, blob, { contentType: "image/webp", cacheControl: "0", upsert: false });
    if (upload.error) throw upload.error;
  }
  const saved = await supabase
    .from("profiles")
    .update({ avatar_path: next })
    .eq("id", userId)
    .select("id")
    .single();
  if (saved.error) {
    if (next) await supabase.storage.from(AVATAR_BUCKET).remove([next]);
    throw saved.error;
  }
  // Only retire the previously committed photo. Concurrent uploads use new keys.
  const old = previous.data.avatar_path;
  return { pendingRemoval: old && !(await cleanupAvatarFile(userId, old)) ? old : null };
}
