export type PhotoStorage = {
  list: (
    folder: string,
    options: { limit: number },
  ) => Promise<{ data: { name: string; id: string | null }[] | null; error: unknown }>;
  remove: (paths: string[]) => Promise<{ error: unknown }>;
};
// The caller ID is verified by the handler; no client-selected prefix is accepted.
export async function removeAccountPhotos(storage: PhotoStorage, userId: string) {
  for (;;) {
    const page = await storage.list(userId, { limit: 100 });
    if (page.error || !page.data) return false;
    if (!page.data.length) return true;
    if (page.data.some((file) => !file.id || file.name.includes("/") || file.name === ".."))
      return false;
    const result = await storage.remove(page.data.map((file) => `${userId}/${file.name}`));
    if (result.error) return false;
    if (page.data.length < 100) return true;
  }
}
