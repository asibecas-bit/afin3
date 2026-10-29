export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      user_blocks: {
        Row: { blocker_id: string; blocked_id: string; blocked_name: string; created_at: string };
        Insert: {
          blocker_id: string;
          blocked_id: string;
          blocked_name: string;
          created_at?: string;
        };
        Update: {
          blocker_id?: string;
          blocked_id?: string;
          blocked_name?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          group_id: string;
          created_by: string | null;
          title: string;
          description: string;
          starts_at: string;
          place: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          created_by?: string | null;
          title: string;
          description?: string;
          starts_at: string;
          place: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          created_by?: string | null;
          title?: string;
          description?: string;
          starts_at?: string;
          place?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activities_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          actor_id: string | null;
          id: string;
          recipient_id: string;
          group_id: string;
          kind: string;
          event_id: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          actor_id?: string | null;
          id?: string;
          recipient_id: string;
          group_id: string;
          kind: string;
          event_id: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
          actor_id?: string | null;
          id?: string;
          recipient_id?: string;
          group_id?: string;
          kind?: string;
          event_id?: string;
          created_at?: string;
          read_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      location_preferences: {
        Row: {
          user_id: string;
          participation: string;
          country_code: string | null;
          region: string | null;
          city: string | null;
        };
        Insert: {
          user_id: string;
          participation: string;
          country_code?: string | null;
          region?: string | null;
          city?: string | null;
        };
        Update: {
          user_id?: string;
          participation?: string;
          country_code?: string | null;
          region?: string | null;
          city?: string | null;
        };
        Relationships: [];
      };
      account_subscriptions: {
        Row: {
          access_source: string;
          created_at: string;
          plan: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          access_source?: string;
          created_at?: string;
          plan?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          access_source?: string;
          created_at?: string;
          plan?: string;
          status?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      group_members: {
        Row: {
          group_id: string;
          joined_at: string;
          user_id: string;
        };
        Insert: {
          group_id: string;
          joined_at?: string;
          user_id: string;
        };
        Update: {
          group_id?: string;
          joined_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      landing_groups: {
        Row: { id: string; name: string; emoji: string; slug: string; created_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      groups: {
        Row: {
          is_active: boolean;
          visibility: string;
          icon_path: string | null;
          meeting_mode: string;
          country_code: string | null;
          region: string | null;
          city: string | null;
          created_at: string;
          description: string;
          id: string;
          interest_id: string;
          name: string;
        };
        Insert: {
          visibility?: string;
          icon_path?: string | null;
          meeting_mode?: string;
          country_code?: string | null;
          region?: string | null;
          city?: string | null;
          created_at?: string;
          description: string;
          id?: string;
          interest_id: string;
          name: string;
        };
        Update: {
          visibility?: string;
          icon_path?: string | null;
          meeting_mode?: string;
          country_code?: string | null;
          region?: string | null;
          city?: string | null;
          created_at?: string;
          description?: string;
          id?: string;
          interest_id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "groups_interest_id_fkey";
            columns: ["interest_id"];
            isOneToOne: true;
            referencedRelation: "interests";
            referencedColumns: ["id"];
          },
        ];
      };
      interests: {
        Row: {
          category: string;
          created_at: string;
          description: string;
          emoji: string;
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          category: string;
          created_at?: string;
          description: string;
          emoji: string;
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          category?: string;
          created_at?: string;
          description?: string;
          emoji?: string;
          id?: string;
          name?: string;
          slug?: string;
        };
        Relationships: [];
      };
      messages: {
        Row: {
          removed_at: string | null;
          content: string;
          created_at: string;
          group_id: string;
          id: string;
          is_system: boolean;
          user_id: string | null;
        };
        Insert: {
          removed_at?: string | null;
          content: string;
          created_at?: string;
          group_id: string;
          id?: string;
          is_system?: boolean;
          user_id?: string | null;
        };
        Update: {
          removed_at?: string | null;
          content?: string;
          created_at?: string;
          group_id?: string;
          id?: string;
          is_system?: boolean;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "messages_group_id_fkey";
            columns: ["group_id"];
            isOneToOne: false;
            referencedRelation: "groups";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          availability: string[];
          interest_tags: string[];
          looking_for: string[];
          created_at: string;
          display_name: string;
          id: string;
        };
        Insert: {
          avatar_path?: string | null;
          availability?: string[];
          interest_tags?: string[];
          looking_for?: string[];
          created_at?: string;
          display_name?: string;
          id: string;
        };
        Update: {
          avatar_path?: string | null;
          availability?: string[];
          interest_tags?: string[];
          looking_for?: string[];
          created_at?: string;
          display_name?: string;
          id?: string;
        };
        Relationships: [];
      };
      user_interests: {
        Row: {
          created_at: string;
          interest_id: string;
          reaction: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          interest_id: string;
          reaction: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          interest_id?: string;
          reaction?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "user_interests_interest_id_fkey";
            columns: ["interest_id"];
            isOneToOne: false;
            referencedRelation: "interests";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_group_with_options: {
        Args: {
          p_request_id: string;
          p_name: string;
          p_description: string;
          p_category: string;
          p_mode: string;
          p_country_code: string | null;
          p_region: string | null;
          p_city: string | null;
          p_visibility: string;
          p_icon_path: string | null;
        };
        Returns: string;
      };
      group_invite_admin: { Args: { p_group: string }; Returns: boolean };
      create_group_invitation: { Args: { p_group: string }; Returns: Json };
      accept_group_invitation: { Args: { p_token: string }; Returns: string };
      group_invitations: { Args: { p_group: string }; Returns: Json };
      revoke_group_invitation: { Args: { p_id: string }; Returns: boolean };
      admin_access: { Args: Record<PropertyKey, never>; Returns: boolean };
      admin_groups_catalog: {
        Args: { p_search: string; p_offset: number; p_state: string };
        Returns: Json;
      };
      admin_catalog: {
        Args: { p_kind: string; p_search: string; p_offset: number };
        Returns: Json;
      };

      launch_plans_available: { Args: Record<PropertyKey, never>; Returns: boolean };
      choose_free_launch_plan: { Args: { p_plan: string }; Returns: string };
      group_creator: {
        Args: { p_group: string };
        Returns: { kind: string; display_name: string | null; is_self: boolean }[];
      };
      create_group_poll: {
        Args: { p_id: string; p_group: string; p_question: string; p_options: string[] };
        Returns: string;
      };
      vote_group_poll: { Args: { p_poll: string; p_option: number | null }; Returns: undefined };
      close_group_poll: { Args: { p_poll: string }; Returns: undefined };
      group_polls: { Args: { p_group: string; p_offset?: number }; Returns: Json };

      moderation_bans: {
        Args: { p_offset: number };
        Returns: {
          group_id: string;
          user_id: string;
          group_name: string;
          target_name: string;
          created_at: string;
        }[];
      };
      lift_group_ban: { Args: { p_group: string; p_target: string }; Returns: boolean };
      has_blocked: { Args: { p_target: string }; Returns: boolean };
      set_user_block: { Args: { p_target: string; p_block: boolean }; Returns: boolean };
      moderation_access: { Args: never; Returns: boolean };
      group_moderation_access: { Args: { p_group: string }; Returns: boolean };
      report_user: {
        Args: {
          p_group: string;
          p_target: string | null;
          p_message: string | null;
          p_reason: string;
          p_details: string;
        };
        Returns: string;
      };
      my_safety_reports: {
        Args: never;
        Returns: {
          id: string;
          group_name: string;
          reason: string;
          status: string;
          created_at: string;
        }[];
      };
      moderation_reports: {
        Args: { p_status: string; p_offset: number };
        Returns: {
          id: string;
          target_id: string | null;
          group_id: string | null;
          message_id: string | null;
          group_name: string;
          target_name: string;
          message_snapshot: string | null;
          reason: string;
          details: string;
          status: string;
          created_at: string;
        }[];
      };
      review_safety_report: {
        Args: { p_report: string; p_action: string; p_notes: string };
        Returns: boolean;
      };
      can_delete_custom_group: { Args: { p_group_id: string }; Returns: boolean };
      delete_custom_group: {
        Args: { p_group_id: string; p_confirmation: string };
        Returns: boolean;
      };
      create_custom_group: {
        Args: {
          p_request_id: string;
          p_name: string;
          p_description: string;
          p_category: string;
          p_mode: string;
          p_country_code: string | null;
          p_region: string | null;
          p_city: string | null;
        };
        Returns: string;
      };
      location_interest_matches: {
        Args: never;
        Returns: { interest_id: string; local_people: number; online_people: number }[];
      };
      group_member_counts: {
        Args: never;
        Returns: {
          group_id: string;
          members: number;
        }[];
      };
      group_threshold: { Args: never; Returns: number };
      interest_like_counts: {
        Args: never;
        Returns: {
          interest_id: string;
          likes: number;
        }[];
      };
      is_group_member: {
        Args: { _group_id: string; _user_id: string };
        Returns: boolean;
      };
      shares_group_with: {
        Args: { _other: string; _viewer: string };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
