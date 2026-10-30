// Data-only contract shared with the guarded web administration RPCs.
export type AdminRow = {
  id: string;
  email?: string;
  display_name?: string;
  verified?: boolean;
  groups?: number;
  groups_active?: number;
  groups_forming?: number;
  name?: string;
  description?: string;
  slug?: string;
  visibility?: string;
  members?: number;
  interested?: number;
  participant_names?: string[];
  state?: "active" | "forming" | "inactive";
  creator?: string | null;
  created_at: string;
};
export type AdminCatalog = { items: AdminRow[]; total: number };
