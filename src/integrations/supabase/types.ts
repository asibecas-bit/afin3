export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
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
          id: string;
          recipient_id: string;
          group_id: string;
          kind: string;
          event_id: string;
          created_at: string;
          read_at: string | null;
        };
        Insert: {
          id?: string;
          recipient_id: string;
          group_id: string;
          kind: string;
          event_id: string;
          created_at?: string;
          read_at?: string | null;
        };
        Update: {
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
          created_at: string;
          plan: string;
          status: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          plan?: string;
          status?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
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
      groups: {
        Row: {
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
          content: string;
          created_at: string;
          group_id: string;
          id: string;
          is_system: boolean;
          user_id: string | null;
        };
        Insert: {
          content: string;
          created_at?: string;
          group_id: string;
          id?: string;
          is_system?: boolean;
          user_id?: string | null;
        };
        Update: {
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
          created_at: string;
          display_name: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          display_name?: string;
          id: string;
        };
        Update: {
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
