export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      account_categories: {
        Row: {
          account_id: string;
          category_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          category_id: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          category_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "account_categories_account_id_user_id_fkey";
            columns: ["account_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "account_categories_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      accounts: {
        Row: {
          archived: boolean;
          created_at: string;
          id: string;
          initial_balance_cents: number;
          monthly_amount_cents: number | null;
          name: string;
          renewal_day: number | null;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          created_at?: string;
          id?: string;
          initial_balance_cents?: number;
          monthly_amount_cents?: number | null;
          name: string;
          renewal_day?: number | null;
          type: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          created_at?: string;
          id?: string;
          initial_balance_cents?: number;
          monthly_amount_cents?: number | null;
          name?: string;
          renewal_day?: number | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      api_token_hits: {
        Row: {
          hits: number;
          minute: string;
          token_id: string;
        };
        ComputedFields: never;
        Insert: {
          hits?: number;
          minute: string;
          token_id: string;
        };
        Update: {
          hits?: number;
          minute?: string;
          token_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "api_token_hits_token_id_fkey";
            columns: ["token_id"];
            isOneToOne: false;
            referencedRelation: "api_tokens";
            referencedColumns: ["id"];
          },
        ];
      };
      api_tokens: {
        Row: {
          created_at: string;
          id: string;
          last_used_at: string | null;
          name: string;
          revoked_at: string | null;
          token_hash: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          name?: string;
          revoked_at?: string | null;
          token_hash: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_used_at?: string | null;
          name?: string;
          revoked_at?: string | null;
          token_hash?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      budgets: {
        Row: {
          category_id: string;
          created_at: string;
          id: string;
          limit_cents: number;
          period_type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          id?: string;
          limit_cents: number;
          period_type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          id?: string;
          limit_cents?: number;
          period_type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      categories: {
        Row: {
          archived: boolean;
          color_index: number;
          created_at: string;
          icon: string | null;
          id: string;
          kind: string;
          name: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          color_index?: number;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind: string;
          name: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          color_index?: number;
          created_at?: string;
          icon?: string | null;
          id?: string;
          kind?: string;
          name?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      goal_contributions: {
        Row: {
          amount_cents: number;
          contributed_at: string;
          created_at: string;
          goal_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          contributed_at?: string;
          created_at?: string;
          goal_id: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          amount_cents?: number;
          contributed_at?: string;
          created_at?: string;
          goal_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "goal_contributions_goal_id_user_id_fkey";
            columns: ["goal_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "goals";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      goals: {
        Row: {
          archived: boolean;
          created_at: string;
          id: string;
          name: string;
          target_cents: number;
          target_date: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          target_cents: number;
          target_date: string;
          user_id?: string;
        };
        Update: {
          archived?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          target_cents?: number;
          target_date?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      habit_categories: {
        Row: {
          category_id: string;
          habit_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          habit_id: string;
          user_id?: string;
        };
        Update: {
          category_id?: string;
          habit_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habit_categories_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "habit_categories_habit_id_user_id_fkey";
            columns: ["habit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      habit_logs: {
        Row: {
          created_at: string;
          date: string;
          done: boolean;
          habit_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          done?: boolean;
          habit_id: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          done?: boolean;
          habit_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_user_id_fkey";
            columns: ["habit_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "habits";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      habits: {
        Row: {
          active: boolean;
          created_at: string;
          id: string;
          name: string;
          sort_order: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name: string;
          sort_order?: number;
          user_id?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          id?: string;
          name?: string;
          sort_order?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      invite_codes: {
        Row: {
          active: boolean;
          code_hash: string;
          created_at: string;
          id: string;
          note: string | null;
        };
        Insert: {
          active?: boolean;
          code_hash: string;
          created_at?: string;
          id?: string;
          note?: string | null;
        };
        Update: {
          active?: boolean;
          code_hash?: string;
          created_at?: string;
          id?: string;
          note?: string | null;
        };
        Relationships: [];
      };
      login_attempts: {
        Row: {
          attempted_at: string;
          email: string;
          id: number;
          success: boolean;
        };
        ComputedFields: never;
        Insert: {
          attempted_at?: string;
          email: string;
          id?: never;
          success: boolean;
        };
        Update: {
          attempted_at?: string;
          email?: string;
          id?: never;
          success?: boolean;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          ant_threshold_cents: number;
          created_at: string;
          default_account_id: string | null;
          default_period: string;
          display_name: string | null;
          onboarded_at: string | null;
          onboarding_step: number;
          period_budget_cents: number | null;
          private_on_open: boolean;
          theme: string;
          ticker_paused: boolean;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          ant_threshold_cents?: number;
          created_at?: string;
          default_account_id?: string | null;
          default_period?: string;
          display_name?: string | null;
          onboarded_at?: string | null;
          onboarding_step?: number;
          period_budget_cents?: number | null;
          private_on_open?: boolean;
          theme?: string;
          ticker_paused?: boolean;
          user_id?: string;
        };
        Update: {
          ant_threshold_cents?: number;
          created_at?: string;
          default_account_id?: string | null;
          default_period?: string;
          display_name?: string | null;
          onboarded_at?: string | null;
          onboarding_step?: number;
          period_budget_cents?: number | null;
          private_on_open?: boolean;
          theme?: string;
          ticker_paused?: boolean;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_default_account_id_user_id_fkey";
            columns: ["default_account_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      scheduled_occurrences: {
        Row: {
          amount_cents: number;
          created_at: string;
          due_date: string;
          id: string;
          scheduled_payment_id: string;
          status: string;
          transaction_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          due_date: string;
          id?: string;
          scheduled_payment_id: string;
          status?: string;
          transaction_id?: string | null;
          user_id?: string;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          due_date?: string;
          id?: string;
          scheduled_payment_id?: string;
          status?: string;
          transaction_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scheduled_occurrences_scheduled_payment_id_user_id_fkey";
            columns: ["scheduled_payment_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "scheduled_payments";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "scheduled_occurrences_transaction_id_user_id_fkey";
            columns: ["transaction_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "transactions";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      scheduled_payments: {
        Row: {
          account_id: string;
          amount_cents: number;
          category_id: string;
          created_at: string;
          days: number[];
          generated_through: string;
          id: string;
          installments_paid_before: number | null;
          installments_total: number | null;
          kind: string;
          mode: string;
          name: string;
          starts_on: string;
          status: string;
          total_cents: number | null;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount_cents: number;
          category_id: string;
          created_at?: string;
          days: number[];
          generated_through: string;
          id?: string;
          installments_paid_before?: number | null;
          installments_total?: number | null;
          kind: string;
          mode?: string;
          name: string;
          starts_on?: string;
          status?: string;
          total_cents?: number | null;
          type: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount_cents?: number;
          category_id?: string;
          created_at?: string;
          days?: number[];
          generated_through?: string;
          id?: string;
          installments_paid_before?: number | null;
          installments_total?: number | null;
          kind?: string;
          mode?: string;
          name?: string;
          starts_on?: string;
          status?: string;
          total_cents?: number | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "scheduled_payments_account_id_user_id_fkey";
            columns: ["account_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "scheduled_payments_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      transactions: {
        Row: {
          account_id: string;
          amount_cents: number;
          category_id: string;
          created_at: string;
          id: string;
          idempotency_key: string | null;
          kind: string;
          note: string | null;
          occurred_at: string;
          source: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount_cents: number;
          category_id: string;
          created_at?: string;
          id?: string;
          idempotency_key?: string | null;
          kind: string;
          note?: string | null;
          occurred_at?: string;
          source?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount_cents?: number;
          category_id?: string;
          created_at?: string;
          id?: string;
          idempotency_key?: string | null;
          kind?: string;
          note?: string | null;
          occurred_at?: string;
          source?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_user_id_fkey";
            columns: ["account_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "accounts";
            referencedColumns: ["id", "user_id"];
          },
          {
            foreignKeyName: "transactions_category_id_user_id_fkey";
            columns: ["category_id", "user_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id", "user_id"];
          },
        ];
      };
      ui_prefs: {
        Row: {
          minimized: string[];
          screen: string;
          updated_at: string;
          user_id: string;
          window_order: string[];
        };
        ComputedFields: never;
        Insert: {
          minimized?: string[];
          screen: string;
          updated_at?: string;
          user_id?: string;
          window_order?: string[];
        };
        Update: {
          minimized?: string[];
          screen?: string;
          updated_at?: string;
          user_id?: string;
          window_order?: string[];
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      apply_category_template: {
        Args: { p_expenses: string[]; p_incomes: string[] };
        Returns: undefined;
      };
      capture_options: { Args: { p_token_hash: string }; Returns: Json };
      capture_transaction: {
        Args: {
          p_account?: string;
          p_amount_cents: number;
          p_category: string;
          p_idempotency_key: string;
          p_note: string;
          p_occurred_at?: string;
          p_token_hash: string;
        };
        Returns: Json;
      };
      cancel_scheduled_payment: { Args: { p_id: string }; Returns: undefined };
      clear_login_failures: { Args: Record<PropertyKey, never>; Returns: undefined };
      delete_scheduled_payment: { Args: { p_id: string }; Returns: undefined };
      habit_streak: { Args: { p_habit_id: string; p_today?: string }; Returns: number };
      generate_scheduled_occurrences: {
        Args: { p_today: string; p_user_id?: string };
        Returns: number;
      };
      login_failures_count: { Args: { p_email: string }; Returns: number };
      login_locked_until: { Args: { p_email: string }; Returns: string };
      period_bounds: {
        Args: { d: string; period_type: string };
        Returns: {
          end_date: string;
          start_date: string;
        }[];
      };
      pause_scheduled_payment: { Args: { p_id: string }; Returns: undefined };
      pay_scheduled_occurrence: {
        Args: { p_amount_cents?: number | null; p_occurrence_id: string };
        Returns: Json;
      };
      record_login_failure: { Args: { p_email: string }; Returns: undefined };
      resume_scheduled_payment: { Args: { p_id: string }; Returns: undefined };
      save_account: {
        Args: {
          p_category_ids: string[];
          p_id: string;
          p_initial_balance_cents: number;
          p_monthly_amount_cents: number;
          p_name: string;
          p_renewal_day: number;
          p_type: string;
        };
        Returns: string;
      };
      save_habit: {
        Args: { p_category_ids: string[]; p_id: string; p_name: string };
        Returns: string;
      };
      save_scheduled_payment: {
        Args: {
          p_account_id: string;
          p_amount_cents: number;
          p_category_id: string;
          p_days: number[];
          p_id: string | null;
          p_installments_paid_before: number | null;
          p_installments_total: number | null;
          p_kind: string;
          p_mode: string;
          p_name: string;
          p_starts_on: string;
          p_total_cents: number | null;
          p_type: string;
        };
        Returns: string;
      };
      skip_scheduled_occurrence: { Args: { p_occurrence_id: string }; Returns: undefined };
      scheduled_due_dates: {
        Args: { p_days: number[]; p_from: string; p_to: string };
        Returns: string[];
      };
      voucher_allowed_names: { Args: { p_account_id: string }; Returns: string };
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
