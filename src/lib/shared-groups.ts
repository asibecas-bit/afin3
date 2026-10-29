import { t } from "@/i18n";
export type SharedMembership = {
  user_id: string;
  group_id: string;
  groups: {
    name: string;
    interests?: { slug?: string } | null;
  } | null;
};
export type SharedConnection = {
  userId: string;
  displayName: string;
  groups: {
    id: string;
    name: string;
    slug?: string;
  }[];
};
/** Work only within the viewer's memberships, even if an upstream result contains extra rows. */
export function sharedGroupsByPerson(
  viewerId: string,
  ownGroupIds: Set<string>,
  memberships: SharedMembership[],
) {
  const people = new Map<
    string,
    Map<
      string,
      {
        id: string;
        name: string;
        slug?: string;
      }
    >
  >();
  for (const row of memberships) {
    if (row.user_id === viewerId || !ownGroupIds.has(row.group_id) || !row.groups) continue;
    const groups = people.get(row.user_id) ?? new Map();
    groups.set(row.group_id, {
      id: row.group_id,
      name: row.groups.name,
      ...(row.groups.interests?.slug ? { slug: row.groups.interests.slug } : {}),
    });
    people.set(row.user_id, groups);
  }
  return new Map([...people].filter(([, groups]) => groups.size >= 2));
}
export function sharedConnections(
  people: ReturnType<typeof sharedGroupsByPerson>,
  profiles: {
    id: string;
    display_name: string;
  }[],
): SharedConnection[] {
  return profiles
    .flatMap((p) => {
      const groups = people.get(p.id);
      return groups
        ? [
            {
              userId: p.id,
              displayName: p.display_name,
              groups: [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, "es")),
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        b.groups.length - a.groups.length ||
        a.displayName.localeCompare(b.displayName, "es") ||
        a.userId.localeCompare(b.userId),
    );
}
/** Page membership rows so Premium accounts and large groups are not silently truncated. */
export async function allRows<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: unknown;
  }>,
  size = 500,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const result = await page(from, from + size - 1);
    if (result.error) throw result.error;
    if (!result.data) throw new Error(t("No se pudo consultar la participación en grupos."));
    rows.push(...result.data);
    if (result.data.length < size) return rows;
  }
}
