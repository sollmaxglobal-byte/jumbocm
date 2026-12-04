export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      app_settings: {
        Row: {
          nowpayments_enabled: boolean;
          nowpayments_api_key: string | null;
          nowpayments_ipn_secret: string | null;
          announcement_enabled: boolean;
          announcement_link: string | null;
          announcement_link_label: string | null;
          announcement_message: string | null;
          announcement_title: string | null;
          announcement_version: number;
          auto_approve_enabled: boolean;
          auto_approve_max_amount: number | null;
          auto_withdraw_enabled: boolean;
          auto_withdraw_max_amount: number | null;
          auto_withdraw_ussd_template: string;
          cron_secret: string;
          admin_email: string | null;
          deposit_max_amount: number;
          deposit_min_amount: number;
          withdraw_max_amount: number;
          withdraw_min_amount: number;
          withdrawal_requires_investment: boolean;
          id: number;
          korapay_enabled: boolean;
          mm_webhook_secret: string | null;
          mtn_enabled: boolean;
          mtn_number: string | null;
          orange_enabled: boolean;
          orange_number: string | null;
          referral_percent: number;
          sendpulse_chat_id: string | null;
          sendpulse_embed_html: string | null;
          site_name: string;
          site_url: string | null;
          smtp_from_email: string | null;
          smtp_from_name: string | null;
          smtp_host: string | null;
          smtp_password: string | null;
          smtp_port: number | null;
          smtp_secure: boolean | null;
          smtp_user: string | null;
          tawk_property_id: string | null;
          tawk_widget_id: string | null;
          tidio_public_key: string | null;
          updated_at: string;
          ussd_pin: string | null;
          ussd_webhook_url: string | null;
          zendesk_widget_key: string | null;
          support_whatsapp: string | null;
          support_telegram: string | null;
        };
        Insert: {
          nowpayments_enabled?: boolean;
          nowpayments_api_key?: string | null;
          nowpayments_ipn_secret?: string | null;
          announcement_enabled?: boolean;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number;
          auto_approve_enabled?: boolean;
          auto_approve_max_amount?: number | null;
          auto_withdraw_enabled?: boolean;
          auto_withdraw_max_amount?: number | null;
          auto_withdraw_ussd_template?: string;
          cron_secret?: string;
          admin_email?: string | null;
          deposit_max_amount?: number;
          deposit_min_amount?: number;
          withdraw_max_amount?: number;
          withdraw_min_amount?: number;
          withdrawal_requires_investment?: boolean;
          id?: number;
          korapay_enabled?: boolean;
          mm_webhook_secret?: string | null;
          mtn_enabled?: boolean;
          mtn_number?: string | null;
          orange_enabled?: boolean;
          orange_number?: string | null;
          referral_percent?: number;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string;
          site_url?: string | null;
          smtp_from_email?: string | null;
          smtp_from_name?: string | null;
          smtp_host?: string | null;
          smtp_password?: string | null;
          smtp_port?: number | null;
          smtp_secure?: boolean | null;
          smtp_user?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
          updated_at?: string;
          ussd_pin?: string | null;
          ussd_webhook_url?: string | null;
          zendesk_widget_key?: string | null;
          support_whatsapp?: string | null;
          support_telegram?: string | null;
        };
        Update: {
          nowpayments_enabled?: boolean;
          nowpayments_api_key?: string | null;
          nowpayments_ipn_secret?: string | null;
          announcement_enabled?: boolean;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number;
          auto_approve_enabled?: boolean;
          auto_approve_max_amount?: number | null;
          auto_withdraw_enabled?: boolean;
          auto_withdraw_max_amount?: number | null;
          auto_withdraw_ussd_template?: string;
          cron_secret?: string;
          admin_email?: string | null;
          deposit_max_amount?: number;
          deposit_min_amount?: number;
          withdraw_max_amount?: number;
          withdraw_min_amount?: number;
          withdrawal_requires_investment?: boolean;
          id?: number;
          korapay_enabled?: boolean;
          mm_webhook_secret?: string | null;
          mtn_enabled?: boolean;
          mtn_number?: string | null;
          orange_enabled?: boolean;
          orange_number?: string | null;
          referral_percent?: number;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string;
          site_url?: string | null;
          smtp_from_email?: string | null;
          smtp_from_name?: string | null;
          smtp_host?: string | null;
          smtp_password?: string | null;
          smtp_port?: number | null;
          smtp_secure?: boolean | null;
          smtp_user?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
          updated_at?: string;
          ussd_pin?: string | null;
          ussd_webhook_url?: string | null;
          zendesk_widget_key?: string | null;
          support_whatsapp?: string | null;
          support_telegram?: string | null;
        };
        Relationships: [];
      };
      deposits: {
        Row: {
          admin_note: string | null;
          amount: number;
          auto_approved_at: string | null;
          auto_note: string | null;
          created_at: string;
          gateway: string | null;
          gateway_ref: string | null;
          gateway_status: string | null;
          id: string;
          matched_message_id: string | null;
          ocr_amount: number | null;
          ocr_payer: string | null;
          ocr_raw: Json | null;
          ocr_txn_id: string | null;
          ocr_txn_id_norm: string | null;
          payer_phone: string | null;
          payment_method_id: string | null;
          proof_url: string | null;
          reference: string | null;
          reviewed_at: string | null;
          status: Database["public"]["Enums"]["deposit_status"];
          user_id: string;
        };
        Insert: {
          admin_note?: string | null;
          amount: number;
          auto_approved_at?: string | null;
          auto_note?: string | null;
          created_at?: string;
          gateway?: string | null;
          gateway_ref?: string | null;
          gateway_status?: string | null;
          id?: string;
          matched_message_id?: string | null;
          ocr_amount?: number | null;
          ocr_payer?: string | null;
          ocr_raw?: Json | null;
          ocr_txn_id?: string | null;
          ocr_txn_id_norm?: string | null;
          payer_phone?: string | null;
          payment_method_id?: string | null;
          proof_url?: string | null;
          reference?: string | null;
          reviewed_at?: string | null;
          status?: Database["public"]["Enums"]["deposit_status"];
          user_id: string;
        };
        Update: {
          admin_note?: string | null;
          amount?: number;
          auto_approved_at?: string | null;
          auto_note?: string | null;
          created_at?: string;
          gateway?: string | null;
          gateway_ref?: string | null;
          gateway_status?: string | null;
          id?: string;
          matched_message_id?: string | null;
          ocr_amount?: number | null;
          ocr_payer?: string | null;
          ocr_raw?: Json | null;
          ocr_txn_id?: string | null;
          ocr_txn_id_norm?: string | null;
          payer_phone?: string | null;
          payment_method_id?: string | null;
          proof_url?: string | null;
          reference?: string | null;
          reviewed_at?: string | null;
          status?: Database["public"]["Enums"]["deposit_status"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "deposits_matched_message_id_fkey";
            columns: ["matched_message_id"];
            isOneToOne: false;
            referencedRelation: "mm_messages";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deposits_payment_method_id_fkey";
            columns: ["payment_method_id"];
            isOneToOne: false;
            referencedRelation: "payment_methods";
            referencedColumns: ["id"];
          },
        ];
      };
      email_logs: {
        Row: {
          created_at: string;
          error: string | null;
          id: string;
          recipient: string;
          status: string;
          subject: string | null;
          template_key: string | null;
        };
        Insert: {
          created_at?: string;
          error?: string | null;
          id?: string;
          recipient: string;
          status: string;
          subject?: string | null;
          template_key?: string | null;
        };
        Update: {
          created_at?: string;
          error?: string | null;
          id?: string;
          recipient?: string;
          status?: string;
          subject?: string | null;
          template_key?: string | null;
        };
        Relationships: [];
      };
      email_templates: {
        Row: {
          enabled: boolean;
          html_body: string;
          html_body_fr: string | null;
          key: string;
          name: string;
          subject: string;
          subject_fr: string | null;
          updated_at: string;
        };
        Insert: {
          enabled?: boolean;
          html_body: string;
          html_body_fr?: string | null;
          key: string;
          name: string;
          subject: string;
          subject_fr?: string | null;
          updated_at?: string;
        };
        Update: {
          enabled?: boolean;
          html_body?: string;
          html_body_fr?: string | null;
          key?: string;
          name?: string;
          subject?: string;
          subject_fr?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      group_calls: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          note: string;
          room: string;
          scheduled_at: string;
          title: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          note?: string;
          room: string;
          scheduled_at: string;
          title?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          note?: string;
          room?: string;
          scheduled_at?: string;
          title?: string;
        };
        Relationships: [];
      };
      group_messages: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          kind: string;
          sender_id: string;
          sender_name: string;
          sender_role: string;
        };
        Insert: {
          body?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          sender_id: string;
          sender_name?: string;
          sender_role?: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          sender_id?: string;
          sender_name?: string;
          sender_role?: string;
        };
        Relationships: [];
      };
      investments: {
        Row: {
          amount: number;
          daily_roi_percent: number;
          duration_days: number;
          end_date: string;
          id: string;
          is_paused: boolean;
          last_payout_at: string | null;
          plan_id: string;
          start_date: string;
          status: Database["public"]["Enums"]["investment_status"];
          total_earned: number;
          user_id: string;
        };
        Insert: {
          amount: number;
          daily_roi_percent: number;
          duration_days: number;
          end_date: string;
          id?: string;
          is_paused?: boolean;
          last_payout_at?: string | null;
          plan_id: string;
          start_date?: string;
          status?: Database["public"]["Enums"]["investment_status"];
          total_earned?: number;
          user_id: string;
        };
        Update: {
          amount?: number;
          daily_roi_percent?: number;
          duration_days?: number;
          end_date?: string;
          id?: string;
          is_paused?: boolean;
          last_payout_at?: string | null;
          plan_id?: string;
          start_date?: string;
          status?: Database["public"]["Enums"]["investment_status"];
          total_earned?: number;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "investments_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      mm_messages: {
        Row: {
          amount: number | null;
          created_at: string;
          id: string;
          matched_at: string | null;
          matched_deposit_id: string | null;
          payer_number: string | null;
          raw_text: string;
          received_at: string;
          sender: string | null;
          txn_id: string | null;
          txn_id_norm: string | null;
        };
        Insert: {
          amount?: number | null;
          created_at?: string;
          id?: string;
          matched_at?: string | null;
          matched_deposit_id?: string | null;
          payer_number?: string | null;
          raw_text: string;
          received_at?: string;
          sender?: string | null;
          txn_id?: string | null;
          txn_id_norm?: string | null;
        };
        Update: {
          amount?: number | null;
          created_at?: string;
          id?: string;
          matched_at?: string | null;
          matched_deposit_id?: string | null;
          payer_number?: string | null;
          raw_text?: string;
          received_at?: string;
          sender?: string | null;
          txn_id?: string | null;
          txn_id_norm?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "mm_messages_matched_deposit_id_fkey";
            columns: ["matched_deposit_id"];
            isOneToOne: false;
            referencedRelation: "deposits";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_methods: {
        Row: {
          account_name: string | null;
          account_number: string | null;
          active: boolean;
          created_at: string;
          id: string;
          instructions: string | null;
          label: string;
          scope: string;
          type: Database["public"]["Enums"]["payment_method_type"];
        };
        Insert: {
          account_name?: string | null;
          account_number?: string | null;
          active?: boolean;
          created_at?: string;
          id?: string;
          instructions?: string | null;
          label: string;
          scope?: string;
          type: Database["public"]["Enums"]["payment_method_type"];
        };
        Update: {
          account_name?: string | null;
          account_number?: string | null;
          active?: boolean;
          created_at?: string;
          id?: string;
          instructions?: string | null;
          label?: string;
          scope?: string;
          type?: Database["public"]["Enums"]["payment_method_type"];
        };
        Relationships: [];
      };
      payout_accounts: {
        Row: {
          account_name: string;
          account_number: string;
          created_at: string;
          id: string;
          is_default: boolean;
          method: string;
          user_id: string;
        };
        Insert: {
          account_name: string;
          account_number: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          method: string;
          user_id: string;
        };
        Update: {
          account_name?: string;
          account_number?: string;
          created_at?: string;
          id?: string;
          is_default?: boolean;
          method?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      plans: {
        Row: {
          active: boolean;
          amount_type: string;
          created_at: string;
          daily_roi_percent: number;
          description: string | null;
          duration_days: number;
          fixed_amount: number;
          fixed_daily_profit: number;
          id: string;
          max_amount: number;
          min_amount: number;
          name: string;
          payout_frequency: string;
          profit_type: string;
        };
        Insert: {
          active?: boolean;
          amount_type?: string;
          created_at?: string;
          daily_roi_percent: number;
          description?: string | null;
          duration_days: number;
          fixed_amount?: number;
          fixed_daily_profit?: number;
          id?: string;
          max_amount: number;
          min_amount: number;
          name: string;
          payout_frequency?: string;
          profit_type?: string;
        };
        Update: {
          active?: boolean;
          amount_type?: string;
          created_at?: string;
          daily_roi_percent?: number;
          description?: string | null;
          duration_days?: number;
          fixed_amount?: number;
          fixed_daily_profit?: number;
          id?: string;
          max_amount?: number;
          min_amount?: number;
          name?: string;
          payout_frequency?: string;
          profit_type?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          balance: number;
          created_at: string;
          full_name: string | null;
          id: string;
          is_suspended: boolean;
          kyc_status: string;
          phone: string | null;
          preferred_language: string;
          referral_code: string | null;
          referral_earnings: number;
          referred_by: string | null;
          total_earned: number;
          total_invested: number;
          transfer_pin_hash: string | null;
          updated_at: string;
          withdrawal_pin_hash: string | null;
        };
        Insert: {
          balance?: number;
          created_at?: string;
          full_name?: string | null;
          id: string;
          is_suspended?: boolean;
          kyc_status?: string;
          phone?: string | null;
          preferred_language?: string;
          referral_code?: string | null;
          referral_earnings?: number;
          referred_by?: string | null;
          total_earned?: number;
          total_invested?: number;
          transfer_pin_hash?: string | null;
          updated_at?: string;
          withdrawal_pin_hash?: string | null;
        };
        Update: {
          balance?: number;
          created_at?: string;
          full_name?: string | null;
          id?: string;
          is_suspended?: boolean;
          kyc_status?: string;
          phone?: string | null;
          preferred_language?: string;
          referral_code?: string | null;
          referral_earnings?: number;
          referred_by?: string | null;
          total_earned?: number;
          total_invested?: number;
          transfer_pin_hash?: string | null;
          updated_at?: string;
          withdrawal_pin_hash?: string | null;
        };
        Relationships: [];
      };
      push_broadcasts: {
        Row: {
          audience: string;
          body: string;
          created_at: string;
          created_by: string | null;
          error: string | null;
          failed_count: number;
          id: string;
          sent_count: number;
          title: string;
          url: string | null;
        };
        Insert: {
          audience?: string;
          body: string;
          created_at?: string;
          created_by?: string | null;
          error?: string | null;
          failed_count?: number;
          id?: string;
          sent_count?: number;
          title: string;
          url?: string | null;
        };
        Update: {
          audience?: string;
          body?: string;
          created_at?: string;
          created_by?: string | null;
          error?: string | null;
          failed_count?: number;
          id?: string;
          sent_count?: number;
          title?: string;
          url?: string | null;
        };
        Relationships: [];
      };
      push_devices: {
        Row: {
          created_at: string;
          id: string;
          platform: string | null;
          token: string;
          updated_at: string;
          user_agent: string | null;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          platform?: string | null;
          token: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          platform?: string | null;
          token?: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          updated_at: string;
          user_agent: string | null;
          user_id: string;
        };
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      receipt_email_queue: {
        Row: {
          attempts: number;
          created_at: string;
          final_status: string;
          id: string;
          kind: string;
          last_error: string | null;
          ref_id: string;
          send_after: string;
          sent_at: string | null;
          user_id: string;
        };
        Insert: {
          attempts?: number;
          created_at?: string;
          final_status: string;
          id?: string;
          kind: string;
          last_error?: string | null;
          ref_id: string;
          send_after?: string;
          sent_at?: string | null;
          user_id: string;
        };
        Update: {
          attempts?: number;
          created_at?: string;
          final_status?: string;
          id?: string;
          kind?: string;
          last_error?: string | null;
          ref_id?: string;
          send_after?: string;
          sent_at?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          amount: number;
          created_at: string;
          description: string | null;
          id: string;
          ref_id: string | null;
          type: Database["public"]["Enums"]["transaction_type"];
          user_id: string;
        };
        Insert: {
          amount: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          ref_id?: string | null;
          type: Database["public"]["Enums"]["transaction_type"];
          user_id: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          description?: string | null;
          id?: string;
          ref_id?: string | null;
          type?: Database["public"]["Enums"]["transaction_type"];
          user_id?: string;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      withdrawals: {
        Row: {
          account_name: string;
          account_number: string;
          admin_note: string | null;
          amount: number;
          auto_attempts: number;
          auto_note: string | null;
          auto_state: string;
          created_at: string;
          dispatched_at: string | null;
          id: string;
          method: Database["public"]["Enums"]["payment_method_type"];
          operator_ref: string | null;
          reviewed_at: string | null;
          status: Database["public"]["Enums"]["withdrawal_status"];
          user_id: string;
        };
        Insert: {
          account_name: string;
          account_number: string;
          admin_note?: string | null;
          amount: number;
          auto_attempts?: number;
          auto_note?: string | null;
          auto_state?: string;
          created_at?: string;
          dispatched_at?: string | null;
          id?: string;
          method: Database["public"]["Enums"]["payment_method_type"];
          operator_ref?: string | null;
          reviewed_at?: string | null;
          status?: Database["public"]["Enums"]["withdrawal_status"];
          user_id: string;
        };
        Update: {
          account_name?: string;
          account_number?: string;
          admin_note?: string | null;
          amount?: number;
          auto_attempts?: number;
          auto_note?: string | null;
          auto_state?: string;
          created_at?: string;
          dispatched_at?: string | null;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method_type"];
          operator_ref?: string | null;
          reviewed_at?: string | null;
          status?: Database["public"]["Enums"]["withdrawal_status"];
          user_id?: string;
        };
        Relationships: [];
      };
      support_conversations: {
        Row: {
          created_at: string;
          id: string;
          last_message_at: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          last_message_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      support_messages: {
        Row: {
          attachment_name: string | null;
          attachment_path: string | null;
          attachment_type: string | null;
          body: string;
          conversation_id: string;
          created_at: string;
          duration_seconds: number | null;
          id: string;
          kind: string;
          read_by_admin: boolean;
          read_by_user: boolean;
          sender_id: string;
          sender_role: string;
        };
        Insert: {
          attachment_name?: string | null;
          attachment_path?: string | null;
          attachment_type?: string | null;
          body?: string;
          conversation_id: string;
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          kind?: string;
          read_by_admin?: boolean;
          read_by_user?: boolean;
          sender_id: string;
          sender_role: string;
        };
        Update: {
          attachment_name?: string | null;
          attachment_path?: string | null;
          attachment_type?: string | null;
          body?: string;
          conversation_id?: string;
          created_at?: string;
          duration_seconds?: number | null;
          id?: string;
          kind?: string;
          read_by_admin?: boolean;
          read_by_user?: boolean;
          sender_id?: string;
          sender_role?: string;
        };
        Relationships: [];
      };
      user_presence: {
        Row: {
          last_seen_at: string;
          role: string;
          user_id: string;
        };
        Insert: {
          last_seen_at?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          last_seen_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_app_settings: {
        Row: {
          announcement_enabled: boolean | null;
          announcement_link: string | null;
          announcement_link_label: string | null;
          announcement_message: string | null;
          announcement_title: string | null;
          announcement_version: number | null;
          id: number | null;
          referral_percent: number | null;
          sendpulse_chat_id: string | null;
          sendpulse_embed_html: string | null;
          site_name: string | null;
          site_url: string | null;
          tawk_property_id: string | null;
          tawk_widget_id: string | null;
          tidio_public_key: string | null;
        };
        Insert: {
          announcement_enabled?: boolean | null;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number | null;
          id?: number | null;
          referral_percent?: number | null;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string | null;
          site_url?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
        };
        Update: {
          announcement_enabled?: boolean | null;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number | null;
          id?: number | null;
          referral_percent?: number | null;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string | null;
          site_url?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
        };
        Relationships: [];
      };
      public_settings: {
        Row: {
          nowpayments_enabled: boolean | null;
          announcement_enabled: boolean | null;
          announcement_link: string | null;
          announcement_link_label: string | null;
          announcement_message: string | null;
          announcement_title: string | null;
          announcement_version: number | null;
          deposit_max_amount: number | null;
          deposit_min_amount: number | null;
          withdraw_max_amount: number | null;
          withdraw_min_amount: number | null;
          id: number | null;
          korapay_enabled: boolean | null;
          mtn_enabled: boolean | null;
          mtn_number: string | null;
          orange_enabled: boolean | null;
          orange_number: string | null;
          referral_percent: number | null;
          sendpulse_chat_id: string | null;
          sendpulse_embed_html: string | null;
          site_name: string | null;
          site_url: string | null;
          tawk_property_id: string | null;
          tawk_widget_id: string | null;
          tidio_public_key: string | null;
          zendesk_widget_key: string | null;
          support_whatsapp: string | null;
          support_telegram: string | null;
        };
        Insert: {
          nowpayments_enabled?: boolean | null;
          announcement_enabled?: boolean | null;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number | null;
          deposit_max_amount?: number | null;
          deposit_min_amount?: number | null;
          withdraw_max_amount?: number | null;
          withdraw_min_amount?: number | null;
          id?: number | null;
          korapay_enabled?: boolean | null;
          mtn_enabled?: boolean | null;
          mtn_number?: string | null;
          orange_enabled?: boolean | null;
          orange_number?: string | null;
          referral_percent?: number | null;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string | null;
          site_url?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
          zendesk_widget_key?: string | null;
          support_whatsapp?: string | null;
          support_telegram?: string | null;
        };
        Update: {
          nowpayments_enabled?: boolean | null;
          announcement_enabled?: boolean | null;
          announcement_link?: string | null;
          announcement_link_label?: string | null;
          announcement_message?: string | null;
          announcement_title?: string | null;
          announcement_version?: number | null;
          deposit_max_amount?: number | null;
          deposit_min_amount?: number | null;
          withdraw_max_amount?: number | null;
          withdraw_min_amount?: number | null;
          id?: number | null;
          korapay_enabled?: boolean | null;
          mtn_enabled?: boolean | null;
          mtn_number?: string | null;
          orange_enabled?: boolean | null;
          orange_number?: string | null;
          referral_percent?: number | null;
          sendpulse_chat_id?: string | null;
          sendpulse_embed_html?: string | null;
          site_name?: string | null;
          site_url?: string | null;
          tawk_property_id?: string | null;
          tawk_widget_id?: string | null;
          tidio_public_key?: string | null;
          zendesk_widget_key?: string | null;
          support_whatsapp?: string | null;
          support_telegram?: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      activate_investment: {
        Args: { _amount: number; _plan_id: string };
        Returns: string;
      };
      activate_investment_v2: {
        Args: { _amount: number; _plan_id: string };
        Returns: Json;
      };
      auto_approve_deposit: {
        Args: { _deposit_id: string; _message_id: string };
        Returns: Json;
      };
      can_withdraw: { Args: { _user_id: string }; Returns: boolean };
      claim_auto_withdrawal: { Args: never; Returns: Json };
      complete_auto_withdrawal: {
        Args: { _id: string; _ref?: string };
        Returns: Json;
      };
      create_transfer: {
        Args: {
          _amount: number;
          _note?: string;
          _pin: string;
          _recipient_email: string;
        };
        Returns: boolean;
      };
      create_withdrawal: {
        Args: {
          _account_name: string;
          _account_number: string;
          _amount: number;
          _method: string;
        };
        Returns: string;
      };
      distribute_profits: { Args: never; Returns: undefined };
      fail_auto_withdrawal: {
        Args: { _id: string; _note?: string };
        Returns: Json;
      };
      get_admin_user_emails: {
        Args: never;
        Returns: {
          email: string;
          id: string;
        }[];
      };
      get_app_settings_admin: {
        Args: never;
        Returns: {
          announcement_enabled: boolean;
          announcement_link: string | null;
          announcement_link_label: string | null;
          announcement_message: string | null;
          announcement_title: string | null;
          announcement_version: number;
          auto_approve_enabled: boolean;
          auto_approve_max_amount: number | null;
          auto_withdraw_enabled: boolean;
          auto_withdraw_max_amount: number | null;
          auto_withdraw_ussd_template: string;
          cron_secret: string;
          deposit_max_amount: number;
          deposit_min_amount: number;
          withdraw_max_amount: number;
          withdraw_min_amount: number;
          withdrawal_requires_investment: boolean;
          id: number;
          korapay_enabled: boolean;
          mm_webhook_secret: string | null;
          mtn_enabled: boolean;
          mtn_number: string | null;
          orange_enabled: boolean;
          orange_number: string | null;
          referral_percent: number;
          sendpulse_chat_id: string | null;
          sendpulse_embed_html: string | null;
          site_name: string;
          site_url: string | null;
          smtp_from_email: string | null;
          smtp_from_name: string | null;
          smtp_host: string | null;
          smtp_password: string | null;
          smtp_port: number | null;
          smtp_secure: boolean | null;
          smtp_user: string | null;
          tawk_property_id: string | null;
          tawk_widget_id: string | null;
          tidio_public_key: string | null;
          updated_at: string;
          zendesk_widget_key: string | null;
          support_whatsapp: string | null;
          support_telegram: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "app_settings";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      my_referrals: {
        Args: never;
        Returns: {
          full_name: string;
          invested: number;
          investment_status: string;
          joined_at: string;
          plan_name: string;
          user_id: string;
        }[];
      };
      recent_activity: {
        Args: { _limit?: number };
        Returns: {
          amount: number;
          created_at: string;
          first_name: string;
          kind: string;
        }[];
      };
      referrer_name: { Args: { _code: string }; Returns: string };
      reject_withdrawal: { Args: { _id: string }; Returns: undefined };
      reload_schema_cache: { Args: never; Returns: undefined };
      request_withdrawal: {
        Args: {
          _account_name: string;
          _account_number: string;
          _amount: number;
          _method: string;
        };
        Returns: string;
      };
      set_security_pin: {
        Args: { _kind: string; _pin: string };
        Returns: boolean;
      };
      set_transfer_pin: { Args: { _pin: string }; Returns: boolean };
      settle_gateway_deposit: {
        Args: { _gateway_ref: string; _outcome: string; _reference: string };
        Returns: Json;
      };
      settle_nowpayments_deposit: {
        Args: { _gateway_ref: string; _outcome: string; _reference: string };
        Returns: Json;
      };
    };
    Enums: {
      app_role: "admin" | "user";
      deposit_status: "pending" | "approved" | "rejected";
      investment_status: "active" | "completed" | "cancelled";
      payment_method_type: "mobile_money" | "bank_transfer" | "crypto";
      transaction_type:
        | "deposit"
        | "investment"
        | "roi"
        | "withdrawal"
        | "adjustment"
        | "profit"
        | "referral"
        | "investment_return"
        | "withdrawal_hold"
        | "withdrawal_refund";
      withdrawal_status: "pending" | "approved" | "rejected" | "paid";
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
    Enums: {
      app_role: ["admin", "user"],
      deposit_status: ["pending", "approved", "rejected"],
      investment_status: ["active", "completed", "cancelled"],
      payment_method_type: ["mobile_money", "bank_transfer", "crypto"],
      transaction_type: [
        "deposit",
        "investment",
        "roi",
        "withdrawal",
        "adjustment",
        "profit",
        "referral",
        "investment_return",
        "withdrawal_hold",
        "withdrawal_refund",
      ],
      withdrawal_status: ["pending", "approved", "rejected", "paid"],
    },
  },
} as const;
