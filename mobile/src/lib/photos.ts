import * as ImagePicker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import * as Crypto from "expo-crypto";
import { decode } from "base64-arraybuffer";
import { supabase } from "./supabase";
export async function pickPhoto() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new Error("PHOTO_PERMISSION");
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1,
    exif: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;
  if ((asset.fileSize ?? 0) > 8 * 1024 * 1024 || asset.width * asset.height > 40_000_000)
    throw new Error("PHOTO_TOO_LARGE");
  const side = Math.min(asset.width, asset.height);
  if (!side) throw new Error("PHOTO_INVALID");
  const output = await manipulateAsync(
    asset.uri,
    [
      {
        crop: {
          originX: Math.floor((asset.width - side) / 2),
          originY: Math.floor((asset.height - side) / 2),
          width: side,
          height: side,
        },
      },
      { resize: { width: 512, height: 512 } },
    ],
    { format: SaveFormat.WEBP, compress: 0.85, base64: true },
  );
  if (!output.base64) throw new Error("PHOTO_INVALID");
  const bytes = decode(output.base64);
  if (bytes.byteLength > 1024 * 1024) throw new Error("PHOTO_TOO_LARGE");
  return { uri: output.uri, bytes };
}
export async function uploadPhoto(
  bucket: "profile-photos" | "group-icons",
  uid: string,
  bytes: ArrayBuffer,
  request = Crypto.randomUUID(),
) {
  const path = `${uid}/${request}.webp`;
  const r = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { contentType: "image/webp", cacheControl: "0", upsert: false });
  if (r.error) throw r.error;
  return path;
}
export async function retirePhoto(uid: string, path: string) {
  if (!path.startsWith(uid + "/")) return false;
  const current = await supabase.from("profiles").select("avatar_path").eq("id", uid).single();
  if (current.error) return false;
  if (current.data.avatar_path === path) return true;
  const result = await supabase.storage.from("profile-photos").remove([path]);
  return !result.error;
}
export async function changeAvatar(uid: string, bytes: ArrayBuffer | null) {
  const old = await supabase.from("profiles").select("avatar_path").eq("id", uid).single();
  if (old.error) throw old.error;
  const path = bytes ? await uploadPhoto("profile-photos", uid, bytes) : null;
  const saved = await supabase
    .from("profiles")
    .update({ avatar_path: path })
    .eq("id", uid)
    .select("id")
    .single();
  if (saved.error) {
    if (path) await supabase.storage.from("profile-photos").remove([path]);
    throw saved.error;
  }
  return old.data.avatar_path && !(await retirePhoto(uid, old.data.avatar_path))
    ? old.data.avatar_path
    : null;
}
