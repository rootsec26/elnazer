export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      access_code_verifications: {
        Row: {
          attempted_by_email: string | null
          attempted_by_id: string | null
          code: string
          code_id: string | null
          content_id: string | null
          content_type: string | null
          created_at: string | null
          failure_reason: string | null
          id: string
          ip_address: string | null
          user_agent: string | null
          was_successful: boolean
        }
        Insert: {
          attempted_by_email?: string | null
          attempted_by_id?: string | null
          code: string
          code_id?: string | null
          content_id?: string | null
          content_type?: string | null
          created_at?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          was_successful: boolean
        }
        Update: {
          attempted_by_email?: string | null
          attempted_by_id?: string | null
          code?: string
          code_id?: string | null
          content_id?: string | null
          content_type?: string | null
          created_at?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: string | null
          user_agent?: string | null
          was_successful?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "access_code_verifications_attempted_by_id_fkey"
            columns: ["attempted_by_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "access_code_verifications_attempted_by_id_fkey"
            columns: ["attempted_by_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "access_code_verifications_code_id_fkey"
            columns: ["code_id"]
            isOneToOne: false
            referencedRelation: "access_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      access_codes: {
        Row: {
          batch_id: string | null
          code: string
          content_id: string
          content_type: string
          course_id: string | null
          created_at: string | null
          current_uses: number | null
          expires_at: string | null
          first_used_at: string | null
          generated_at: string | null
          generated_by: string | null
          id: string
          is_active: boolean | null
          last_used_at: string | null
          level_id: string | null
          max_uses: number | null
          notes: string | null
          student_email: string
          student_id: string | null
          student_name: string | null
          unit_id: string | null
          updated_at: string | null
          use_history: Json | null
        }
        Insert: {
          batch_id?: string | null
          code: string
          content_id: string
          content_type: string
          course_id?: string | null
          created_at?: string | null
          current_uses?: number | null
          expires_at?: string | null
          first_used_at?: string | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          level_id?: string | null
          max_uses?: number | null
          notes?: string | null
          student_email: string
          student_id?: string | null
          student_name?: string | null
          unit_id?: string | null
          updated_at?: string | null
          use_history?: Json | null
        }
        Update: {
          batch_id?: string | null
          code?: string
          content_id?: string
          content_type?: string
          course_id?: string | null
          created_at?: string | null
          current_uses?: number | null
          expires_at?: string | null
          first_used_at?: string | null
          generated_at?: string | null
          generated_by?: string | null
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          level_id?: string | null
          max_uses?: number | null
          notes?: string | null
          student_email?: string
          student_id?: string | null
          student_name?: string | null
          unit_id?: string | null
          updated_at?: string | null
          use_history?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "access_codes_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "access_codes_generated_by_fkey"
            columns: ["generated_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "access_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "access_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      account_logout_tracking: {
        Row: {
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          logout_at: string | null
          logout_reason: string | null
          student_id: string
        }
        Insert: {
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          logout_at?: string | null
          logout_reason?: string | null
          student_id: string
        }
        Update: {
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          logout_at?: string | null
          logout_reason?: string | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_logout_tracking_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "account_logout_tracking_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      achievements: {
        Row: {
          condition_type: string
          condition_value: number
          created_at: string | null
          description: string
          icon: string | null
          id: string
          name: string
          points_reward: number | null
        }
        Insert: {
          condition_type: string
          condition_value: number
          created_at?: string | null
          description: string
          icon?: string | null
          id?: string
          name: string
          points_reward?: number | null
        }
        Update: {
          condition_type?: string
          condition_value?: number
          created_at?: string | null
          description?: string
          icon?: string | null
          id?: string
          name?: string
          points_reward?: number | null
        }
        Relationships: []
      }
      admin_action_verifications: {
        Row: {
          action_type: string
          admin_id: string
          created_at: string | null
          id: string
          ip_address: unknown
          target_id: string | null
          target_type: string | null
          totp_code: string | null
          verified_at: string | null
          was_verified: boolean | null
        }
        Insert: {
          action_type: string
          admin_id: string
          created_at?: string | null
          id?: string
          ip_address?: unknown
          target_id?: string | null
          target_type?: string | null
          totp_code?: string | null
          verified_at?: string | null
          was_verified?: boolean | null
        }
        Update: {
          action_type?: string
          admin_id?: string
          created_at?: string | null
          id?: string
          ip_address?: unknown
          target_id?: string | null
          target_type?: string | null
          totp_code?: string | null
          verified_at?: string | null
          was_verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_action_verifications_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_action_verifications_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_audit_trail: {
        Row: {
          action_description: string
          action_type: string
          admin_email: string | null
          admin_id: string
          changes_summary: string | null
          confirmation_text: string | null
          created_at: string | null
          id: string
          ip_address: unknown
          new_state: Json | null
          previous_state: Json | null
          session_id: string | null
          target_id: string | null
          target_identifier: string | null
          target_type: string
          user_agent: string | null
        }
        Insert: {
          action_description: string
          action_type: string
          admin_email?: string | null
          admin_id: string
          changes_summary?: string | null
          confirmation_text?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          new_state?: Json | null
          previous_state?: Json | null
          session_id?: string | null
          target_id?: string | null
          target_identifier?: string | null
          target_type: string
          user_agent?: string | null
        }
        Update: {
          action_description?: string
          action_type?: string
          admin_email?: string | null
          admin_id?: string
          changes_summary?: string | null
          confirmation_text?: string | null
          created_at?: string | null
          id?: string
          ip_address?: unknown
          new_state?: Json | null
          previous_state?: Json | null
          session_id?: string | null
          target_id?: string | null
          target_identifier?: string | null
          target_type?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_trail_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_audit_trail_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string | null
          custom_permissions: Json | null
          email: string
          expires_at: string
          id: string
          invitation_token: string
          invited_by: string | null
          invited_by_email: string | null
          invited_role: string
          notes: string | null
          status: string
          updated_at: string | null
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string | null
          custom_permissions?: Json | null
          email: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string | null
          invited_by_email?: string | null
          invited_role?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string | null
          custom_permissions?: Json | null
          email?: string
          expires_at?: string
          id?: string
          invitation_token?: string
          invited_by?: string | null
          invited_by_email?: string | null
          invited_role?: string
          notes?: string | null
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_notes_encrypted: {
        Row: {
          admin_id: string
          encrypted_at: string | null
          id: string
          note_encrypted: string
          target_id: string
          target_type: string
        }
        Insert: {
          admin_id: string
          encrypted_at?: string | null
          id?: string
          note_encrypted: string
          target_id: string
          target_type: string
        }
        Update: {
          admin_id?: string
          encrypted_at?: string | null
          id?: string
          note_encrypted?: string
          target_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_notes_encrypted_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_notes_encrypted_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_secure_mode: {
        Row: {
          admin_id: string
          created_at: string | null
          id: string
          is_enabled: boolean | null
          last_verified_at: string | null
          totp_secret: string | null
          updated_at: string | null
          verification_window: string | null
        }
        Insert: {
          admin_id: string
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_verified_at?: string | null
          totp_secret?: string | null
          updated_at?: string | null
          verification_window?: string | null
        }
        Update: {
          admin_id?: string
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_verified_at?: string | null
          totp_secret?: string | null
          updated_at?: string | null
          verification_window?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_secure_mode_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_secure_mode_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_sessions: {
        Row: {
          admin_id: string
          created_at: string | null
          expires_at: string
          id: string
          ip_address: unknown
          is_active: boolean | null
          last_active_at: string | null
          session_token: string
          user_agent: string | null
        }
        Insert: {
          admin_id: string
          created_at?: string | null
          expires_at: string
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          last_active_at?: string | null
          session_token: string
          user_agent?: string | null
        }
        Update: {
          admin_id?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          last_active_at?: string | null
          session_token?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_sessions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_sessions_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_student_notes: {
        Row: {
          admin_id: string
          created_at: string
          id: string
          note: string
          student_id: string
          updated_at: string
        }
        Insert: {
          admin_id: string
          created_at?: string
          id?: string
          note: string
          student_id: string
          updated_at?: string
        }
        Update: {
          admin_id?: string
          created_at?: string
          id?: string
          note?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_student_notes_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_student_notes_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_student_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admin_student_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admins: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          is_active: boolean | null
          permissions: Json | null
          role: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          role?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          is_active?: boolean | null
          permissions?: Json | null
          role?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admins_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ai_monitoring_alerts: {
        Row: {
          acknowledged_at: string | null
          alert_type: string
          created_at: string | null
          id: string
          is_acknowledged: boolean | null
          message: string
          metadata: Json | null
          session_id: string
          severity: string
          user_id: string | null
        }
        Insert: {
          acknowledged_at?: string | null
          alert_type: string
          created_at?: string | null
          id?: string
          is_acknowledged?: boolean | null
          message: string
          metadata?: Json | null
          session_id: string
          severity: string
          user_id?: string | null
        }
        Update: {
          acknowledged_at?: string | null
          alert_type?: string
          created_at?: string | null
          id?: string
          is_acknowledged?: boolean | null
          message?: string
          metadata?: Json | null
          session_id?: string
          severity?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_monitoring_alerts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_monitoring_alerts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ai_monitoring_logs: {
        Row: {
          created_at: string | null
          detected_person_count: number | null
          dominant_emotion: string | null
          emotion_distribution: Json | null
          emotion_snapshots: Json | null
          engagement_history: Json | null
          engagement_score: number | null
          gaze_away_count: number | null
          gaze_away_total_seconds: number | null
          id: string
          is_completed: boolean | null
          is_exam_session: boolean | null
          last_gaze_away_at: string | null
          last_person_count_at: string | null
          last_phone_detected_at: string | null
          person_count_violations: number | null
          phone_detected_count: number | null
          quiz_id: string | null
          raw_data: Json | null
          session_duration_seconds: number | null
          session_end_at: string | null
          session_id: string
          session_start_at: string | null
          updated_at: string | null
          user_id: string | null
          video_id: string | null
          violations_count: number | null
        }
        Insert: {
          created_at?: string | null
          detected_person_count?: number | null
          dominant_emotion?: string | null
          emotion_distribution?: Json | null
          emotion_snapshots?: Json | null
          engagement_history?: Json | null
          engagement_score?: number | null
          gaze_away_count?: number | null
          gaze_away_total_seconds?: number | null
          id?: string
          is_completed?: boolean | null
          is_exam_session?: boolean | null
          last_gaze_away_at?: string | null
          last_person_count_at?: string | null
          last_phone_detected_at?: string | null
          person_count_violations?: number | null
          phone_detected_count?: number | null
          quiz_id?: string | null
          raw_data?: Json | null
          session_duration_seconds?: number | null
          session_end_at?: string | null
          session_id: string
          session_start_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          video_id?: string | null
          violations_count?: number | null
        }
        Update: {
          created_at?: string | null
          detected_person_count?: number | null
          dominant_emotion?: string | null
          emotion_distribution?: Json | null
          emotion_snapshots?: Json | null
          engagement_history?: Json | null
          engagement_score?: number | null
          gaze_away_count?: number | null
          gaze_away_total_seconds?: number | null
          id?: string
          is_completed?: boolean | null
          is_exam_session?: boolean | null
          last_gaze_away_at?: string | null
          last_person_count_at?: string | null
          last_phone_detected_at?: string | null
          person_count_violations?: number | null
          phone_detected_count?: number | null
          quiz_id?: string | null
          raw_data?: Json | null
          session_duration_seconds?: number | null
          session_end_at?: string | null
          session_id?: string
          session_start_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          video_id?: string | null
          violations_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_monitoring_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "ai_monitoring_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      ai_summaries: {
        Row: {
          chat_id: string | null
          created_at: string | null
          id: string
          important_messages: Json | null
          last_message_id: string | null
          summary_content: string | null
          updated_at: string | null
        }
        Insert: {
          chat_id?: string | null
          created_at?: string | null
          id?: string
          important_messages?: Json | null
          last_message_id?: string | null
          summary_content?: string | null
          updated_at?: string | null
        }
        Update: {
          chat_id?: string | null
          created_at?: string | null
          id?: string
          important_messages?: Json | null
          last_message_id?: string | null
          summary_content?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_summaries_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_summaries_last_message_id_fkey"
            columns: ["last_message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      analytics: {
        Row: {
          action_type: string
          content_id: string | null
          content_type: string
          created_at: string | null
          id: string
          metadata: Json | null
          user_id: string | null
        }
        Insert: {
          action_type: string
          content_id?: string | null
          content_type: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          content_id?: string | null
          content_type?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "analytics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "analytics_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      announcements: {
        Row: {
          content: string
          created_at: string | null
          id: string
          unit_id: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          unit_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          unit_id?: string | null
        }
        Relationships: []
      }
      api_rate_limits: {
        Row: {
          attempt_count: number | null
          blocked_until: string | null
          created_at: string | null
          endpoint: string
          id: string
          identifier: string
          window_start: string | null
        }
        Insert: {
          attempt_count?: number | null
          blocked_until?: string | null
          created_at?: string | null
          endpoint: string
          id?: string
          identifier: string
          window_start?: string | null
        }
        Update: {
          attempt_count?: number | null
          blocked_until?: string | null
          created_at?: string | null
          endpoint?: string
          id?: string
          identifier?: string
          window_start?: string | null
        }
        Relationships: []
      }
      appeals: {
        Row: {
          appeal_type: string | null
          content_id: string | null
          content_title: string | null
          content_type: string
          created_at: string | null
          created_by: string | null
          description: string | null
          id: string
          reason: string
          reviewed_by: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          appeal_type?: string | null
          content_id?: string | null
          content_title?: string | null
          content_type: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          reason: string
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          appeal_type?: string | null
          content_id?: string | null
          content_title?: string | null
          content_type?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          id?: string
          reason?: string
          reviewed_by?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appeals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "appeals_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "appeals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "appeals_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "appeals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appeals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_messages: {
        Row: {
          ai_model_used: string | null
          assistant_response: string
          created_at: string | null
          id: string
          metadata: Json | null
          response_time_ms: number | null
          session_id: string | null
          updated_at: string | null
          user_id: string | null
          user_message: string
        }
        Insert: {
          ai_model_used?: string | null
          assistant_response: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          response_time_ms?: number | null
          session_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          user_message: string
        }
        Update: {
          ai_model_used?: string | null
          assistant_response?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          response_time_ms?: number | null
          session_id?: string | null
          updated_at?: string | null
          user_id?: string | null
          user_message?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "assistant_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string | null
          data_after: Json | null
          data_before: Json | null
          id: string
          ip_address: unknown
          record_id: string | null
          session_id: string | null
          table_name: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          action: string
          created_at?: string | null
          data_after?: Json | null
          data_before?: Json | null
          id?: string
          ip_address?: unknown
          record_id?: string | null
          session_id?: string | null
          table_name: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          action?: string
          created_at?: string | null
          data_after?: Json | null
          data_before?: Json | null
          id?: string
          ip_address?: unknown
          record_id?: string | null
          session_id?: string | null
          table_name?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          changed_data: Json
          id: string
          operation_name: string
          timestamp: string | null
          user_id: string
        }
        Insert: {
          changed_data: Json
          id?: string
          operation_name: string
          timestamp?: string | null
          user_id: string
        }
        Update: {
          changed_data?: Json
          id?: string
          operation_name?: string
          timestamp?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "audit_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      aura_ai_calls: {
        Row: {
          created_at: string
          id: string
          kind: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          user_id?: string | null
        }
        Relationships: []
      }
      aura_flags: {
        Row: {
          created_at: string
          details: Json
          flag_type: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          session_id: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          details?: Json
          flag_type: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          details?: Json
          flag_type?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aura_flags_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "aura_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_free_conversations: {
        Row: {
          archived: boolean
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          archived?: boolean
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_free_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "aura_free_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      aura_free_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_free_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "aura_free_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_free_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "aura_free_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      aura_lesson_specs: {
        Row: {
          badge_id: string | null
          challenge_bank: Json
          common_misconceptions: Json
          created_at: string
          exceptions: Json
          good_examples: Json
          id: string
          is_approved: boolean
          key_concepts: Json
          level: string
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          rules: Json
          source: string
          title: string
          updated_at: string
        }
        Insert: {
          badge_id?: string | null
          challenge_bank?: Json
          common_misconceptions?: Json
          created_at?: string
          exceptions?: Json
          good_examples?: Json
          id?: string
          is_approved?: boolean
          key_concepts?: Json
          level?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rules?: Json
          source?: string
          title: string
          updated_at?: string
        }
        Update: {
          badge_id?: string | null
          challenge_bank?: Json
          common_misconceptions?: Json
          created_at?: string
          exceptions?: Json
          good_examples?: Json
          id?: string
          is_approved?: boolean
          key_concepts?: Json
          level?: string
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          rules?: Json
          source?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_lesson_specs_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_lesson_specs_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "student_badges_detail"
            referencedColumns: ["badge_id"]
          },
        ]
      }
      aura_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string
          user_id: string
        }
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "aura_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "aura_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      aura_sessions: {
        Row: {
          created_at: string
          id: string
          lesson_id: string
          mode: string
          persona: string
          round_count: number
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          lesson_id: string
          mode?: string
          persona: string
          round_count?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lesson_id?: string
          mode?: string
          persona?: string
          round_count?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_sessions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "aura_lesson_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "aura_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      aura_settings: {
        Row: {
          enabled: boolean
          global_daily_ai_calls_cap: number
          id: boolean
          updated_at: string
          updated_by: string | null
          voice_enabled: boolean
        }
        Insert: {
          enabled?: boolean
          global_daily_ai_calls_cap?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
          voice_enabled?: boolean
        }
        Update: {
          enabled?: boolean
          global_daily_ai_calls_cap?: number
          id?: boolean
          updated_at?: string
          updated_by?: string | null
          voice_enabled?: boolean
        }
        Relationships: []
      }
      aura_turn_analysis: {
        Row: {
          analysis: Json
          created_at: string
          id: string
          message_id: string | null
          session_id: string
        }
        Insert: {
          analysis: Json
          created_at?: string
          id?: string
          message_id?: string | null
          session_id: string
        }
        Update: {
          analysis?: Json
          created_at?: string
          id?: string
          message_id?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_turn_analysis_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "aura_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_turn_analysis_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "aura_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      aura_user_pauses: {
        Row: {
          created_at: string
          paused_until: string
          reason: string
          user_id: string
        }
        Insert: {
          created_at?: string
          paused_until: string
          reason?: string
          user_id: string
        }
        Update: {
          created_at?: string
          paused_until?: string
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      aura_verdicts: {
        Row: {
          badge_awarded: boolean
          created_at: string
          feedback: Json
          id: string
          lesson_id: string
          overall: number
          scores: Json
          session_id: string
          unresolved_critical: Json
          user_id: string
        }
        Insert: {
          badge_awarded?: boolean
          created_at?: string
          feedback?: Json
          id?: string
          lesson_id: string
          overall: number
          scores?: Json
          session_id: string
          unresolved_critical?: Json
          user_id: string
        }
        Update: {
          badge_awarded?: boolean
          created_at?: string
          feedback?: Json
          id?: string
          lesson_id?: string
          overall?: number
          scores?: Json
          session_id?: string
          unresolved_critical?: Json
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aura_verdicts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "aura_lesson_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_verdicts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "aura_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aura_verdicts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "aura_verdicts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      backup_configs: {
        Row: {
          backup_name: string
          backup_type: string
          created_at: string | null
          created_by: string | null
          frequency: string
          id: string
          is_active: boolean | null
          last_backup_at: string | null
          next_backup_at: string | null
          retention_days: number | null
          tables_to_backup: string[]
          updated_at: string | null
        }
        Insert: {
          backup_name: string
          backup_type?: string
          created_at?: string | null
          created_by?: string | null
          frequency?: string
          id?: string
          is_active?: boolean | null
          last_backup_at?: string | null
          next_backup_at?: string | null
          retention_days?: number | null
          tables_to_backup?: string[]
          updated_at?: string | null
        }
        Update: {
          backup_name?: string
          backup_type?: string
          created_at?: string | null
          created_by?: string | null
          frequency?: string
          id?: string
          is_active?: boolean | null
          last_backup_at?: string | null
          next_backup_at?: string | null
          retention_days?: number | null
          tables_to_backup?: string[]
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "backup_configs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "backup_configs_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      badges: {
        Row: {
          category: string
          color: string
          created_at: string | null
          criteria_type: string
          criteria_value: number
          description: string
          icon: string
          id: string
          is_active: boolean | null
          name: string
          points_reward: number
          rarity: string
        }
        Insert: {
          category?: string
          color?: string
          created_at?: string | null
          criteria_type: string
          criteria_value: number
          description: string
          icon?: string
          id?: string
          is_active?: boolean | null
          name: string
          points_reward?: number
          rarity?: string
        }
        Update: {
          category?: string
          color?: string
          created_at?: string | null
          criteria_type?: string
          criteria_value?: number
          description?: string
          icon?: string
          id?: string
          is_active?: boolean | null
          name?: string
          points_reward?: number
          rarity?: string
        }
        Relationships: []
      }
      bandwidth_usage: {
        Row: {
          bytes_transferred: number
          cached: boolean | null
          content_id: string
          content_type: string
          edge_location: string | null
          id: string
          quality: string | null
          recorded_at: string | null
          user_id: string | null
        }
        Insert: {
          bytes_transferred: number
          cached?: boolean | null
          content_id: string
          content_type: string
          edge_location?: string | null
          id?: string
          quality?: string | null
          recorded_at?: string | null
          user_id?: string | null
        }
        Update: {
          bytes_transferred?: number
          cached?: boolean | null
          content_id?: string
          content_type?: string
          edge_location?: string | null
          id?: string
          quality?: string | null
          recorded_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bandwidth_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bandwidth_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      bookings: {
        Row: {
          content_details: string
          created_at: string
          email: string
          id: string
          name: string
          status: string
          subject: string
          whatsapp: string
        }
        Insert: {
          content_details: string
          created_at?: string
          email: string
          id?: string
          name: string
          status?: string
          subject: string
          whatsapp: string
        }
        Update: {
          content_details?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          status?: string
          subject?: string
          whatsapp?: string
        }
        Relationships: []
      }
      captcha_nonces: {
        Row: {
          created_at: string
          expires_at: string
          nonce: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          nonce: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          nonce?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string | null
          created_at: string | null
          id: string
          role: string | null
          user_id: string | null
        }
        Insert: {
          content?: string | null
          created_at?: string | null
          id?: string
          role?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string | null
          created_at?: string | null
          id?: string
          role?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "chat_messages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      chat_participants: {
        Row: {
          chat_id: string
          joined_at: string | null
          user_id: string
        }
        Insert: {
          chat_id: string
          joined_at?: string | null
          user_id: string
        }
        Update: {
          chat_id?: string
          joined_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_participants_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "chat_participants_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      chats: {
        Row: {
          created_at: string | null
          created_by: string | null
          id: string
          name: string | null
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          name?: string | null
          type?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          id?: string
          name?: string | null
          type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chats_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "chats_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      content_access_settings: {
        Row: {
          code_required_for: string | null
          content_id: string
          content_title: string | null
          content_type: string
          course_name: string | null
          created_at: string | null
          default_expiry_days: number | null
          default_max_uses: number | null
          id: string
          requires_code: boolean | null
          unit_name: string | null
          updated_at: string | null
        }
        Insert: {
          code_required_for?: string | null
          content_id: string
          content_title?: string | null
          content_type: string
          course_name?: string | null
          created_at?: string | null
          default_expiry_days?: number | null
          default_max_uses?: number | null
          id?: string
          requires_code?: boolean | null
          unit_name?: string | null
          updated_at?: string | null
        }
        Update: {
          code_required_for?: string | null
          content_id?: string
          content_title?: string | null
          content_type?: string
          course_name?: string | null
          created_at?: string | null
          default_expiry_days?: number | null
          default_max_uses?: number | null
          id?: string
          requires_code?: boolean | null
          unit_name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      content_delivery_policies: {
        Row: {
          allowed_qualities: string[] | null
          content_id: string
          content_type: string
          created_at: string | null
          download_allowed: boolean | null
          geo_restriction: string[] | null
          id: string
          max_concurrent_streams: number | null
          require_signed_url: boolean | null
          require_watermark: boolean | null
          updated_at: string | null
        }
        Insert: {
          allowed_qualities?: string[] | null
          content_id: string
          content_type: string
          created_at?: string | null
          download_allowed?: boolean | null
          geo_restriction?: string[] | null
          id?: string
          max_concurrent_streams?: number | null
          require_signed_url?: boolean | null
          require_watermark?: boolean | null
          updated_at?: string | null
        }
        Update: {
          allowed_qualities?: string[] | null
          content_id?: string
          content_type?: string
          created_at?: string | null
          download_allowed?: boolean | null
          geo_restriction?: string[] | null
          id?: string
          max_concurrent_streams?: number | null
          require_signed_url?: boolean | null
          require_watermark?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      content_items: {
        Row: {
          course_id: string | null
          created_at: string | null
          description: string | null
          id: string
          image_url: string | null
          order_index: number
          title: string
          type: string
          unit_id: number
          updated_at: string | null
          url: string | null
        }
        Insert: {
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          order_index?: number
          title: string
          type: string
          unit_id: number
          updated_at?: string | null
          url?: string | null
        }
        Update: {
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          order_index?: number
          title?: string
          type?: string
          unit_id?: number
          updated_at?: string | null
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "content_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_items_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "content_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      content_progress: {
        Row: {
          completed_at: string | null
          completion_percentage: number | null
          content_id: string
          content_type: string
          course_id: string
          created_at: string | null
          id: string
          is_completed: boolean | null
          quiz_score: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          completion_percentage?: number | null
          content_id: string
          content_type: string
          course_id: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          quiz_score?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completion_percentage?: number | null
          content_id?: string
          content_type?: string
          course_id?: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          quiz_score?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "content_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "content_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      course_access_codes: {
        Row: {
          code: string
          course_id: string
          created_at: string | null
          device_id: string | null
          expires_at: string | null
          id: string
          is_used: boolean | null
          used_at: string | null
          used_by: string | null
          used_by_email: string | null
        }
        Insert: {
          code: string
          course_id: string
          created_at?: string | null
          device_id?: string | null
          expires_at?: string | null
          id?: string
          is_used?: boolean | null
          used_at?: string | null
          used_by?: string | null
          used_by_email?: string | null
        }
        Update: {
          code?: string
          course_id?: string
          created_at?: string | null
          device_id?: string | null
          expires_at?: string | null
          id?: string
          is_used?: boolean | null
          used_at?: string | null
          used_by?: string | null
          used_by_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_access_codes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_access_codes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "course_access_codes_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "course_access_codes_used_by_fkey"
            columns: ["used_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      course_enrollment_progress: {
        Row: {
          enrolled_at: string | null
          id: string
          student_id: string | null
        }
        Insert: {
          enrolled_at?: string | null
          id?: string
          student_id?: string | null
        }
        Update: {
          enrolled_at?: string | null
          id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollment_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "course_enrollment_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      course_files: {
        Row: {
          course_id: string
          created_at: string | null
          description: string | null
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          image_url: string | null
          order_index: number | null
          secondary_level: string | null
          system: string
          title: string
          unit_name: string | null
        }
        Insert: {
          course_id: string
          created_at?: string | null
          description?: string | null
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          image_url?: string | null
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          title: string
          unit_name?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string | null
          description?: string | null
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          image_url?: string | null
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          title?: string
          unit_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_files_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_files_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
        ]
      }
      course_summaries: {
        Row: {
          content: string
          course_id: string
          created_at: string | null
          id: string
          order_index: number | null
          secondary_level: string | null
          system: string
          title: string
          unit_name: string | null
        }
        Insert: {
          content: string
          course_id: string
          created_at?: string | null
          id?: string
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          title: string
          unit_name?: string | null
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string | null
          id?: string
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          title?: string
          unit_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_summaries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_summaries_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
        ]
      }
      course_videos: {
        Row: {
          course_id: string
          created_at: string | null
          description: string | null
          difficulty_level: string | null
          duration: number | null
          id: string
          image_url: string | null
          language: string
          lecture_code_id: string | null
          order_index: number | null
          secondary_level: string | null
          system: string
          thumbnail_url: string | null
          title: string
          unit_name: string | null
          video_url: string
        }
        Insert: {
          course_id: string
          created_at?: string | null
          description?: string | null
          difficulty_level?: string | null
          duration?: number | null
          id?: string
          image_url?: string | null
          language?: string
          lecture_code_id?: string | null
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          thumbnail_url?: string | null
          title: string
          unit_name?: string | null
          video_url: string
        }
        Update: {
          course_id?: string
          created_at?: string | null
          description?: string | null
          difficulty_level?: string | null
          duration?: number | null
          id?: string
          image_url?: string | null
          language?: string
          lecture_code_id?: string | null
          order_index?: number | null
          secondary_level?: string | null
          system?: string
          thumbnail_url?: string | null
          title?: string
          unit_name?: string | null
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
        ]
      }
      courses: {
        Row: {
          academic_level: string | null
          course_image: string | null
          created_at: string | null
          description: string | null
          id: string
          instructor_id: string
          is_published: boolean | null
          price: number | null
          system: string
          title: string
          updated_at: string | null
        }
        Insert: {
          academic_level?: string | null
          course_image?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          instructor_id: string
          is_published?: boolean | null
          price?: number | null
          system?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          academic_level?: string | null
          course_image?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          instructor_id?: string
          is_published?: boolean | null
          price?: number | null
          system?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courses_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "courses_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      critical_action_definitions: {
        Row: {
          action_label: string
          action_type: string
          confirmation_template: string
          created_at: string | null
          description: string | null
          id: string
          is_enabled: boolean | null
          risk_level: string | null
        }
        Insert: {
          action_label: string
          action_type: string
          confirmation_template: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          risk_level?: string | null
        }
        Update: {
          action_label?: string
          action_type?: string
          confirmation_template?: string
          created_at?: string | null
          description?: string | null
          id?: string
          is_enabled?: boolean | null
          risk_level?: string | null
        }
        Relationships: []
      }
      desktop_auth_codes: {
        Row: {
          code: string
          code_challenge: string
          created_at: string
          expires_at: string
          session_data: Json
          user_id: string | null
        }
        Insert: {
          code: string
          code_challenge: string
          created_at?: string
          expires_at: string
          session_data: Json
          user_id?: string | null
        }
        Update: {
          code?: string
          code_challenge?: string
          created_at?: string
          expires_at?: string
          session_data?: Json
          user_id?: string | null
        }
        Relationships: []
      }
      device_fingerprints: {
        Row: {
          created_at: string | null
          device_info: Json | null
          fingerprint_hash: string
          id: string
          ip_address: unknown
          is_trusted: boolean | null
          last_seen_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_info?: Json | null
          fingerprint_hash: string
          id?: string
          ip_address?: unknown
          is_trusted?: boolean | null
          last_seen_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_info?: Json | null
          fingerprint_hash?: string
          id?: string
          ip_address?: unknown
          is_trusted?: boolean | null
          last_seen_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_fingerprints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "device_fingerprints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      device_switch_tracking: {
        Row: {
          device_fingerprint: string
          first_seen_at: string | null
          id: string
          ip_address: string | null
          is_current_device: boolean | null
          last_seen_at: string | null
          student_id: string
          switch_count: number | null
        }
        Insert: {
          device_fingerprint: string
          first_seen_at?: string | null
          id?: string
          ip_address?: string | null
          is_current_device?: boolean | null
          last_seen_at?: string | null
          student_id: string
          switch_count?: number | null
        }
        Update: {
          device_fingerprint?: string
          first_seen_at?: string | null
          id?: string
          ip_address?: string | null
          is_current_device?: boolean | null
          last_seen_at?: string | null
          student_id?: string
          switch_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "device_switch_tracking_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "device_switch_tracking_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      earnings: {
        Row: {
          amount: number
          course_name: string
          created_at: string
          id: string
          payment_method: string
          student_id: string | null
          student_name: string
          transaction_id: string | null
        }
        Insert: {
          amount: number
          course_name: string
          created_at?: string
          id?: string
          payment_method: string
          student_id?: string | null
          student_name: string
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          course_name?: string
          created_at?: string
          id?: string
          payment_method?: string
          student_id?: string | null
          student_name?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "earnings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "earnings_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      enrollments: {
        Row: {
          course_id: string
          created_at: string | null
          id: string
          payment_screenshot_url: string | null
          status: string
          student_id: string
          updated_at: string | null
        }
        Insert: {
          course_id: string
          created_at?: string | null
          id?: string
          payment_screenshot_url?: string | null
          status?: string
          student_id: string
          updated_at?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string | null
          id?: string
          payment_screenshot_url?: string | null
          status?: string
          student_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      exhausted_api_keys: {
        Row: {
          api_key: string
          exhausted_at: string
          id: string
          user_id: string | null
        }
        Insert: {
          api_key: string
          exhausted_at?: string
          id?: string
          user_id?: string | null
        }
        Update: {
          api_key?: string
          exhausted_at?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      gamification_activity: {
        Row: {
          activity_type: string
          created_at: string | null
          description: string
          id: string
          metadata: Json | null
          points_change: number | null
          student_id: string
        }
        Insert: {
          activity_type: string
          created_at?: string | null
          description: string
          id?: string
          metadata?: Json | null
          points_change?: number | null
          student_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string | null
          description?: string
          id?: string
          metadata?: Json | null
          points_change?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gamification_activity_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "gamification_activity_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      global_banner: {
        Row: {
          author_name: string | null
          id: number
          is_active: boolean
          message: string
          updated_at: string
        }
        Insert: {
          author_name?: string | null
          id?: number
          is_active?: boolean
          message?: string
          updated_at?: string
        }
        Update: {
          author_name?: string | null
          id?: number
          is_active?: boolean
          message?: string
          updated_at?: string
        }
        Relationships: []
      }
      glossary_examples: {
        Row: {
          context_type: string | null
          created_at: string | null
          difficulty_level: string | null
          example_text: string
          highlight_end: number | null
          highlight_start: number | null
          id: string
          source_content_id: string | null
          source_title: string | null
          term_id: string
          translation: string | null
        }
        Insert: {
          context_type?: string | null
          created_at?: string | null
          difficulty_level?: string | null
          example_text: string
          highlight_end?: number | null
          highlight_start?: number | null
          id?: string
          source_content_id?: string | null
          source_title?: string | null
          term_id: string
          translation?: string | null
        }
        Update: {
          context_type?: string | null
          created_at?: string | null
          difficulty_level?: string | null
          example_text?: string
          highlight_end?: number | null
          highlight_start?: number | null
          id?: string
          source_content_id?: string | null
          source_title?: string | null
          term_id?: string
          translation?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "glossary_examples_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "glossary_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      glossary_relations: {
        Row: {
          created_at: string | null
          id: string
          related_term_id: string
          relation_type: string
          term_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          related_term_id: string
          relation_type: string
          term_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          related_term_id?: string
          relation_type?: string
          term_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "glossary_relations_related_term_id_fkey"
            columns: ["related_term_id"]
            isOneToOne: false
            referencedRelation: "glossary_terms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "glossary_relations_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "glossary_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      glossary_terms: {
        Row: {
          audio_url: string | null
          category: string | null
          created_at: string | null
          definition: string
          difficulty_level: string | null
          id: string
          is_active: boolean | null
          part_of_speech: string | null
          phonetic_spelling: string | null
          related_terms: string[] | null
          search_count: number | null
          tags: string[] | null
          term: string
          term_lower: string | null
          updated_at: string | null
        }
        Insert: {
          audio_url?: string | null
          category?: string | null
          created_at?: string | null
          definition: string
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          part_of_speech?: string | null
          phonetic_spelling?: string | null
          related_terms?: string[] | null
          search_count?: number | null
          tags?: string[] | null
          term: string
          term_lower?: string | null
          updated_at?: string | null
        }
        Update: {
          audio_url?: string | null
          category?: string | null
          created_at?: string | null
          definition?: string
          difficulty_level?: string | null
          id?: string
          is_active?: boolean | null
          part_of_speech?: string | null
          phonetic_spelling?: string | null
          related_terms?: string[] | null
          search_count?: number | null
          tags?: string[] | null
          term?: string
          term_lower?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      grades: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          order_index: number
          slug: string
          system: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          order_index: number
          slug: string
          system?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          order_index?: number
          slug?: string
          system?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      guardians: {
        Row: {
          created_at: string | null
          email: string | null
          full_name: string
          guardian_number: string
          id: string
          is_active: boolean | null
          phone: string | null
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          full_name: string
          guardian_number: string
          id?: string
          is_active?: boolean | null
          phone?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          full_name?: string
          guardian_number?: string
          id?: string
          is_active?: boolean | null
          phone?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      leaderboard_cache: {
        Row: {
          all_time_rank: number | null
          all_time_score: number | null
          avatar_url: string | null
          badges_count: number | null
          current_streak: number | null
          display_name: string | null
          id: string
          level: number | null
          monthly_rank: number | null
          monthly_score: number | null
          student_id: string
          total_points: number | null
          updated_at: string | null
          weekly_rank: number | null
          weekly_score: number | null
        }
        Insert: {
          all_time_rank?: number | null
          all_time_score?: number | null
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          id?: string
          level?: number | null
          monthly_rank?: number | null
          monthly_score?: number | null
          student_id: string
          total_points?: number | null
          updated_at?: string | null
          weekly_rank?: number | null
          weekly_score?: number | null
        }
        Update: {
          all_time_rank?: number | null
          all_time_score?: number | null
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          id?: string
          level?: number | null
          monthly_rank?: number | null
          monthly_score?: number | null
          student_id?: string
          total_points?: number | null
          updated_at?: string | null
          weekly_rank?: number | null
          weekly_score?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      leaderboard_entries: {
        Row: {
          created_at: string | null
          engagement_points: number
          exam_score: number
          id: string
          period_end: string
          period_start: string
          period_type: string
          quizzes_taken: number
          rank: number
          streak_days: number
          student_id: string
          study_hours: number
          total_score: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          engagement_points?: number
          exam_score?: number
          id?: string
          period_end: string
          period_start: string
          period_type: string
          quizzes_taken?: number
          rank: number
          streak_days?: number
          student_id: string
          study_hours?: number
          total_score?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          engagement_points?: number
          exam_score?: number
          id?: string
          period_end?: string
          period_start?: string
          period_type?: string
          quizzes_taken?: number
          rank?: number
          streak_days?: number
          student_id?: string
          study_hours?: number
          total_score?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "leaderboard_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      lecture_access_logs: {
        Row: {
          access_type: string
          accessed_at: string | null
          code_used: string | null
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          lecture_id: string
          student_id: string
          user_agent: string | null
        }
        Insert: {
          access_type: string
          accessed_at?: string | null
          code_used?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          lecture_id: string
          student_id: string
          user_agent?: string | null
        }
        Update: {
          access_type?: string
          accessed_at?: string | null
          code_used?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          lecture_id?: string
          student_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lecture_access_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_access_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      lecture_code_attempts: {
        Row: {
          attempt_at: string | null
          attempted_code: string
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          is_correct: boolean | null
          lecture_code_id: string | null
          lecture_id: string
          student_id: string
        }
        Insert: {
          attempt_at?: string | null
          attempted_code: string
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          is_correct?: boolean | null
          lecture_code_id?: string | null
          lecture_id: string
          student_id: string
        }
        Update: {
          attempt_at?: string | null
          attempted_code?: string
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          is_correct?: boolean | null
          lecture_code_id?: string | null
          lecture_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lecture_code_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_code_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      lecture_codes: {
        Row: {
          created_at: string | null
          created_by: string | null
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          is_used: boolean | null
          lecture_code_id: string | null
          lecture_id: string
          student_id: string
          unique_code: string
          used_at: string | null
          violation_detected: boolean | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          is_used?: boolean | null
          lecture_code_id?: string | null
          lecture_id: string
          student_id: string
          unique_code: string
          used_at?: string | null
          violation_detected?: boolean | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          is_used?: boolean | null
          lecture_code_id?: string | null
          lecture_id?: string
          student_id?: string
          unique_code?: string
          used_at?: string | null
          violation_detected?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "lecture_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      lecture_progress: {
        Row: {
          completed_at: string | null
          content_type: string
          course_id: string
          created_at: string | null
          id: string
          is_completed: boolean | null
          last_watched_at: string | null
          progress_percentage: number | null
          student_id: string
          summary_id: string | null
          total_duration: number | null
          updated_at: string | null
          video_id: string | null
          watched_duration: number | null
        }
        Insert: {
          completed_at?: string | null
          content_type: string
          course_id: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          last_watched_at?: string | null
          progress_percentage?: number | null
          student_id: string
          summary_id?: string | null
          total_duration?: number | null
          updated_at?: string | null
          video_id?: string | null
          watched_duration?: number | null
        }
        Update: {
          completed_at?: string | null
          content_type?: string
          course_id?: string
          created_at?: string | null
          id?: string
          is_completed?: boolean | null
          last_watched_at?: string | null
          progress_percentage?: number | null
          student_id?: string
          summary_id?: string | null
          total_duration?: number | null
          updated_at?: string | null
          video_id?: string | null
          watched_duration?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lecture_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lecture_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "lecture_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_progress_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "course_summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lecture_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "course_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lecture_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["video_id"]
          },
        ]
      }
      lecture_violations: {
        Row: {
          attempted_code: string
          ban_applied: boolean | null
          ban_duration_days: number | null
          banned_until: string
          created_at: string | null
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          lecture_id: string
          offender_student_id: string
          victim_student_id: string
        }
        Insert: {
          attempted_code: string
          ban_applied?: boolean | null
          ban_duration_days?: number | null
          banned_until: string
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          lecture_id: string
          offender_student_id: string
          victim_student_id: string
        }
        Update: {
          attempted_code?: string
          ban_applied?: boolean | null
          ban_duration_days?: number | null
          banned_until?: string
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          lecture_id?: string
          offender_student_id?: string
          victim_student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lecture_violations_offender_student_id_fkey"
            columns: ["offender_student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_violations_offender_student_id_fkey"
            columns: ["offender_student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_violations_victim_student_id_fkey"
            columns: ["victim_student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "lecture_violations_victim_student_id_fkey"
            columns: ["victim_student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempt_type: string
          city: string | null
          country: string | null
          created_at: string | null
          device_fingerprint: string | null
          device_info: Json | null
          email: string | null
          failure_reason: string | null
          id: string
          ip_address: unknown
          is_brute_force_attempt: boolean | null
          is_new_device: boolean | null
          is_new_location: boolean | null
          is_unusual_time: boolean | null
          latitude: number | null
          longitude: number | null
          risk_score: number | null
          time_since_last_login: number | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          attempt_type: string
          city?: string | null
          country?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          device_info?: Json | null
          email?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: unknown
          is_brute_force_attempt?: boolean | null
          is_new_device?: boolean | null
          is_new_location?: boolean | null
          is_unusual_time?: boolean | null
          latitude?: number | null
          longitude?: number | null
          risk_score?: number | null
          time_since_last_login?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          attempt_type?: string
          city?: string | null
          country?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          device_info?: Json | null
          email?: string | null
          failure_reason?: string | null
          id?: string
          ip_address?: unknown
          is_brute_force_attempt?: boolean | null
          is_new_device?: boolean | null
          is_new_location?: boolean | null
          is_unusual_time?: boolean | null
          latitude?: number | null
          longitude?: number | null
          risk_score?: number | null
          time_since_last_login?: number | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "login_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "login_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      messages: {
        Row: {
          chat_id: string
          content: string
          created_at: string | null
          id: string
          sender_id: string | null
          updated_at: string | null
        }
        Insert: {
          chat_id: string
          content: string
          created_at?: string | null
          id?: string
          sender_id?: string | null
          updated_at?: string | null
        }
        Update: {
          chat_id?: string
          content?: string
          created_at?: string | null
          id?: string
          sender_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_chat_id_fkey"
            columns: ["chat_id"]
            isOneToOne: false
            referencedRelation: "chats"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      news: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          custom_category: string | null
          department: string | null
          file_url: string | null
          id: string
          image_urls: string[] | null
          is_active: boolean | null
          priority: number
          subject: string | null
          title: string
          type: string
          updated_at: string | null
          year: string | null
        }
        Insert: {
          content: string
          created_at?: string | null
          created_by?: string | null
          custom_category?: string | null
          department?: string | null
          file_url?: string | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          priority?: number
          subject?: string | null
          title: string
          type?: string
          updated_at?: string | null
          year?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          custom_category?: string | null
          department?: string | null
          file_url?: string | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          priority?: number
          subject?: string | null
          title?: string
          type?: string
          updated_at?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "news_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "news_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notification_batches: {
        Row: {
          batch_name: string | null
          completed_at: string | null
          created_at: string | null
          failed_count: number | null
          id: string
          message_template: string
          notification_type: string
          sent_by: string | null
          sent_count: number | null
          started_at: string | null
          status: string | null
          target_audience: string
          target_course_id: string | null
          title_template: string
          total_recipients: number | null
        }
        Insert: {
          batch_name?: string | null
          completed_at?: string | null
          created_at?: string | null
          failed_count?: number | null
          id?: string
          message_template: string
          notification_type: string
          sent_by?: string | null
          sent_count?: number | null
          started_at?: string | null
          status?: string | null
          target_audience: string
          target_course_id?: string | null
          title_template: string
          total_recipients?: number | null
        }
        Update: {
          batch_name?: string | null
          completed_at?: string | null
          created_at?: string | null
          failed_count?: number | null
          id?: string
          message_template?: string
          notification_type?: string
          sent_by?: string | null
          sent_count?: number | null
          started_at?: string | null
          status?: string | null
          target_audience?: string
          target_course_id?: string | null
          title_template?: string
          total_recipients?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_batches_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notification_batches_sent_by_fkey"
            columns: ["sent_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notification_device_tokens: {
        Row: {
          created_at: string | null
          device_name: string | null
          device_token: string
          device_type: string
          id: string
          is_active: boolean | null
          last_used_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_name?: string | null
          device_token: string
          device_type: string
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_name?: string | null
          device_token?: string
          device_type?: string
          id?: string
          is_active?: boolean | null
          last_used_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_device_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notification_device_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          created_at: string | null
          email_appeal_update: boolean | null
          email_course_enrollment: boolean | null
          email_new_news: boolean | null
          email_new_quiz: boolean | null
          email_new_summary: boolean | null
          email_quiz_reminder: boolean | null
          email_secret_room_code: boolean | null
          email_system_update: boolean | null
          id: string
          in_app_enabled: boolean | null
          push_appeal_update: boolean | null
          push_course_enrollment: boolean | null
          push_new_news: boolean | null
          push_new_quiz: boolean | null
          push_new_summary: boolean | null
          push_quiz_reminder: boolean | null
          push_secret_room_code: boolean | null
          push_system_update: boolean | null
          quiet_hours_enabled: boolean | null
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          sound_enabled: boolean | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          email_appeal_update?: boolean | null
          email_course_enrollment?: boolean | null
          email_new_news?: boolean | null
          email_new_quiz?: boolean | null
          email_new_summary?: boolean | null
          email_quiz_reminder?: boolean | null
          email_secret_room_code?: boolean | null
          email_system_update?: boolean | null
          id?: string
          in_app_enabled?: boolean | null
          push_appeal_update?: boolean | null
          push_course_enrollment?: boolean | null
          push_new_news?: boolean | null
          push_new_quiz?: boolean | null
          push_new_summary?: boolean | null
          push_quiz_reminder?: boolean | null
          push_secret_room_code?: boolean | null
          push_system_update?: boolean | null
          quiet_hours_enabled?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sound_enabled?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          email_appeal_update?: boolean | null
          email_course_enrollment?: boolean | null
          email_new_news?: boolean | null
          email_new_quiz?: boolean | null
          email_new_summary?: boolean | null
          email_quiz_reminder?: boolean | null
          email_secret_room_code?: boolean | null
          email_system_update?: boolean | null
          id?: string
          in_app_enabled?: boolean | null
          push_appeal_update?: boolean | null
          push_course_enrollment?: boolean | null
          push_new_news?: boolean | null
          push_new_quiz?: boolean | null
          push_new_summary?: boolean | null
          push_quiz_reminder?: boolean | null
          push_secret_room_code?: boolean | null
          push_system_update?: boolean | null
          quiet_hours_enabled?: boolean | null
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          sound_enabled?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          action_type: string | null
          action_url: string | null
          created_at: string | null
          expires_at: string | null
          icon_type: string | null
          id: string
          image_url: string | null
          is_read: boolean | null
          message: string
          priority: string | null
          read: boolean | null
          read_at: string | null
          related_content_id: string | null
          related_content_title: string | null
          related_content_type: string | null
          related_id: string | null
          related_type: string | null
          sender_id: string | null
          sender_name: string | null
          sender_role: string | null
          student_email: string | null
          title: string
          type: string
          updated_at: string | null
          user_email: string
          user_id: string
        }
        Insert: {
          action_type?: string | null
          action_url?: string | null
          created_at?: string | null
          expires_at?: string | null
          icon_type?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          message: string
          priority?: string | null
          read?: boolean | null
          read_at?: string | null
          related_content_id?: string | null
          related_content_title?: string | null
          related_content_type?: string | null
          related_id?: string | null
          related_type?: string | null
          sender_id?: string | null
          sender_name?: string | null
          sender_role?: string | null
          student_email?: string | null
          title: string
          type?: string
          updated_at?: string | null
          user_email?: string
          user_id: string
        }
        Update: {
          action_type?: string | null
          action_url?: string | null
          created_at?: string | null
          expires_at?: string | null
          icon_type?: string | null
          id?: string
          image_url?: string | null
          is_read?: boolean | null
          message?: string
          priority?: string | null
          read?: boolean | null
          read_at?: string | null
          related_content_id?: string | null
          related_content_title?: string | null
          related_content_type?: string | null
          related_id?: string | null
          related_type?: string | null
          sender_id?: string | null
          sender_name?: string | null
          sender_role?: string | null
          student_email?: string | null
          title?: string
          type?: string
          updated_at?: string | null
          user_email?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      parent_profiles: {
        Row: {
          created_at: string
          id: string
          parent_name: string
          student_email: string
        }
        Insert: {
          created_at?: string
          id: string
          parent_name: string
          student_email: string
        }
        Update: {
          created_at?: string
          id?: string
          parent_name?: string
          student_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "parent_profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      parent_report_links: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          label: string | null
          last_viewed_at: string | null
          revoked_at: string | null
          student_id: string
          token_hash: string
          view_count: number
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          label?: string | null
          last_viewed_at?: string | null
          revoked_at?: string | null
          student_id: string
          token_hash: string
          view_count?: number
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          label?: string | null
          last_viewed_at?: string | null
          revoked_at?: string | null
          student_id?: string
          token_hash?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "parent_report_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "parent_report_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      password_history: {
        Row: {
          changed_reason: string | null
          created_at: string | null
          id: string
          password_hash: string
          user_id: string
        }
        Insert: {
          changed_reason?: string | null
          created_at?: string | null
          id?: string
          password_hash: string
          user_id: string
        }
        Update: {
          changed_reason?: string | null
          created_at?: string | null
          id?: string
          password_hash?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "password_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "password_history_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      password_reset_tokens: {
        Row: {
          created_at: string | null
          email: string
          expires_at: string
          id: string
          token: string
          updated_at: string | null
          used_at: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          token: string
          updated_at?: string | null
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          token?: string
          updated_at?: string | null
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "password_reset_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "password_reset_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      payment_requests: {
        Row: {
          admin_note: string | null
          amount: number
          course_id: string
          created_at: string | null
          id: string
          notes: string | null
          proof_image_path: string
          reviewed_at: string | null
          reviewed_by: string | null
          sender_phone: string | null
          status: string
          user_id: string
        }
        Insert: {
          admin_note?: string | null
          amount: number
          course_id: string
          created_at?: string | null
          id?: string
          notes?: string | null
          proof_image_path: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_phone?: string | null
          status?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          amount?: number
          course_id?: string
          created_at?: string | null
          id?: string
          notes?: string | null
          proof_image_path?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          sender_phone?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_requests_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "payment_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "payment_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "payment_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "payment_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      platform_stats: {
        Row: {
          active_users: number | null
          created_at: string | null
          file_downloads: number | null
          id: string
          new_users: number | null
          quiz_attempts: number | null
          stat_date: string
          total_courses: number | null
          total_quizzes: number | null
          total_summaries: number | null
          total_users: number | null
          video_views: number | null
        }
        Insert: {
          active_users?: number | null
          created_at?: string | null
          file_downloads?: number | null
          id?: string
          new_users?: number | null
          quiz_attempts?: number | null
          stat_date?: string
          total_courses?: number | null
          total_quizzes?: number | null
          total_summaries?: number | null
          total_users?: number | null
          video_views?: number | null
        }
        Update: {
          active_users?: number | null
          created_at?: string | null
          file_downloads?: number | null
          id?: string
          new_users?: number | null
          quiz_attempts?: number | null
          stat_date?: string
          total_courses?: number | null
          total_quizzes?: number | null
          total_summaries?: number | null
          total_users?: number | null
          video_views?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          academic_level: string | null
          academic_system: string
          academic_year: string | null
          active_device_id: string | null
          avatar_url: string | null
          certificates: Json
          created_at: string | null
          device_count: number | null
          display_name: string | null
          email: string | null
          full_name: string | null
          id: string
          is_banned: boolean | null
          level: number | null
          phone: string | null
          points: number | null
          role: string | null
          streak_days: number | null
          updated_at: string | null
          username: string | null
        }
        Insert: {
          academic_level?: string | null
          academic_system?: string
          academic_year?: string | null
          active_device_id?: string | null
          avatar_url?: string | null
          certificates?: Json
          created_at?: string | null
          device_count?: number | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          is_banned?: boolean | null
          level?: number | null
          phone?: string | null
          points?: number | null
          role?: string | null
          streak_days?: number | null
          updated_at?: string | null
          username?: string | null
        }
        Update: {
          academic_level?: string | null
          academic_system?: string
          academic_year?: string | null
          active_device_id?: string | null
          avatar_url?: string | null
          certificates?: Json
          created_at?: string | null
          device_count?: number | null
          display_name?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          is_banned?: boolean | null
          level?: number | null
          phone?: string | null
          points?: number | null
          role?: string | null
          streak_days?: number | null
          updated_at?: string | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: Json | null
          cheat_violations: number | null
          completed_at: string | null
          correct_answers: number | null
          created_at: string
          finished_at: string | null
          id: string
          percentage: number | null
          percentage_score: number | null
          quiz_id: string
          score: number | null
          started_at: string | null
          status: string | null
          time_taken: number | null
          time_taken_seconds: number | null
          total_marks: number | null
          total_questions: number | null
          user_id: string
          wrong_answers: number | null
        }
        Insert: {
          answers?: Json | null
          cheat_violations?: number | null
          completed_at?: string | null
          correct_answers?: number | null
          created_at?: string
          finished_at?: string | null
          id?: string
          percentage?: number | null
          percentage_score?: number | null
          quiz_id: string
          score?: number | null
          started_at?: string | null
          status?: string | null
          time_taken?: number | null
          time_taken_seconds?: number | null
          total_marks?: number | null
          total_questions?: number | null
          user_id: string
          wrong_answers?: number | null
        }
        Update: {
          answers?: Json | null
          cheat_violations?: number | null
          completed_at?: string | null
          correct_answers?: number | null
          created_at?: string
          finished_at?: string | null
          id?: string
          percentage?: number | null
          percentage_score?: number | null
          quiz_id?: string
          score?: number | null
          started_at?: string | null
          status?: string | null
          time_taken?: number | null
          time_taken_seconds?: number | null
          total_marks?: number | null
          total_questions?: number | null
          user_id?: string
          wrong_answers?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quiz_performance_stats"
            referencedColumns: ["quiz_id"]
          },
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes_with_ratings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quiz_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_display_settings: {
        Row: {
          allow_review: boolean | null
          anti_cheat_disable_copy: boolean | null
          anti_cheat_tab_switch_limit: number | null
          created_at: string | null
          disable_copy: boolean | null
          quiz_id: string
          results_released: boolean | null
          results_visibility_mode: string | null
          results_visible_at: string | null
          review_allowed: boolean | null
          send_notification_on_release: boolean | null
          show_correct_answers: boolean | null
          show_full_answers: boolean | null
          show_score: boolean | null
          show_score_only: boolean | null
          shuffle_options: boolean | null
          shuffle_questions: boolean | null
          time_limit_enabled: boolean | null
          time_limit_minutes: number | null
          total_time_allowed: number | null
          updated_at: string | null
        }
        Insert: {
          allow_review?: boolean | null
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          created_at?: string | null
          disable_copy?: boolean | null
          quiz_id: string
          results_released?: boolean | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          review_allowed?: boolean | null
          send_notification_on_release?: boolean | null
          show_correct_answers?: boolean | null
          show_full_answers?: boolean | null
          show_score?: boolean | null
          show_score_only?: boolean | null
          shuffle_options?: boolean | null
          shuffle_questions?: boolean | null
          time_limit_enabled?: boolean | null
          time_limit_minutes?: number | null
          total_time_allowed?: number | null
          updated_at?: string | null
        }
        Update: {
          allow_review?: boolean | null
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          created_at?: string | null
          disable_copy?: boolean | null
          quiz_id?: string
          results_released?: boolean | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          review_allowed?: boolean | null
          send_notification_on_release?: boolean | null
          show_correct_answers?: boolean | null
          show_full_answers?: boolean | null
          show_score?: boolean | null
          show_score_only?: boolean | null
          shuffle_options?: boolean | null
          shuffle_questions?: boolean | null
          time_limit_enabled?: boolean | null
          time_limit_minutes?: number | null
          total_time_allowed?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      quiz_questions: {
        Row: {
          correct_answer: string | null
          correct_option: string | null
          created_at: string | null
          explanation: string | null
          id: string
          image_url: string | null
          options: string[]
          order_index: number | null
          points: number
          question_text: string
          quiz_id: string
          updated_at: string | null
        }
        Insert: {
          correct_answer?: string | null
          correct_option?: string | null
          created_at?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          options: string[]
          order_index?: number | null
          points?: number
          question_text: string
          quiz_id: string
          updated_at?: string | null
        }
        Update: {
          correct_answer?: string | null
          correct_option?: string | null
          created_at?: string | null
          explanation?: string | null
          id?: string
          image_url?: string | null
          options?: string[]
          order_index?: number | null
          points?: number
          question_text?: string
          quiz_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quiz_performance_stats"
            referencedColumns: ["quiz_id"]
          },
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes_with_ratings"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_results: {
        Row: {
          answers: Json | null
          created_at: string | null
          id: string
          quiz_id: string | null
          score: number | null
          student_id: string | null
          total_questions: number | null
        }
        Insert: {
          answers?: Json | null
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          score?: number | null
          student_id?: string | null
          total_questions?: number | null
        }
        Update: {
          answers?: Json | null
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          score?: number | null
          student_id?: string | null
          total_questions?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_results_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quiz_performance_stats"
            referencedColumns: ["quiz_id"]
          },
          {
            foreignKeyName: "quiz_results_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_results_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes_with_ratings"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          anti_cheat_disable_copy: boolean | null
          anti_cheat_tab_switch_limit: number | null
          attempts_allowed: number | null
          course_id: string | null
          created_at: string | null
          created_by: string | null
          delete_at: string | null
          department: string | null
          description: string | null
          duration_minutes: number
          duration_seconds: number | null
          end_date: string | null
          expires_at: string | null
          grade_id: string | null
          id: string
          image_url: string | null
          is_approved: boolean | null
          is_published: boolean | null
          level: string | null
          max_attempts: number | null
          passing_marks: number
          passing_score: number | null
          randomize_questions: boolean | null
          results_released: boolean | null
          results_visibility_mode: string | null
          results_visible_at: string | null
          secondary_level: string | null
          show_answers: boolean | null
          show_full_answers: boolean | null
          show_score_only: boolean | null
          shuffle_questions: boolean | null
          source_type: string | null
          start_date: string | null
          status: string | null
          subject: string | null
          summary_id: string | null
          system: string
          title: string
          total_marks: number
          unit_id: string | null
          unit_name: string | null
          updated_at: string | null
          user_id: string | null
          year: string | null
        }
        Insert: {
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          attempts_allowed?: number | null
          course_id?: string | null
          created_at?: string | null
          created_by?: string | null
          delete_at?: string | null
          department?: string | null
          description?: string | null
          duration_minutes?: number
          duration_seconds?: number | null
          end_date?: string | null
          expires_at?: string | null
          grade_id?: string | null
          id?: string
          image_url?: string | null
          is_approved?: boolean | null
          is_published?: boolean | null
          level?: string | null
          max_attempts?: number | null
          passing_marks?: number
          passing_score?: number | null
          randomize_questions?: boolean | null
          results_released?: boolean | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          secondary_level?: string | null
          show_answers?: boolean | null
          show_full_answers?: boolean | null
          show_score_only?: boolean | null
          shuffle_questions?: boolean | null
          source_type?: string | null
          start_date?: string | null
          status?: string | null
          subject?: string | null
          summary_id?: string | null
          system?: string
          title: string
          total_marks?: number
          unit_id?: string | null
          unit_name?: string | null
          updated_at?: string | null
          user_id?: string | null
          year?: string | null
        }
        Update: {
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          attempts_allowed?: number | null
          course_id?: string | null
          created_at?: string | null
          created_by?: string | null
          delete_at?: string | null
          department?: string | null
          description?: string | null
          duration_minutes?: number
          duration_seconds?: number | null
          end_date?: string | null
          expires_at?: string | null
          grade_id?: string | null
          id?: string
          image_url?: string | null
          is_approved?: boolean | null
          is_published?: boolean | null
          level?: string | null
          max_attempts?: number | null
          passing_marks?: number
          passing_score?: number | null
          randomize_questions?: boolean | null
          results_released?: boolean | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          secondary_level?: string | null
          show_answers?: boolean | null
          show_full_answers?: boolean | null
          show_score_only?: boolean | null
          shuffle_questions?: boolean | null
          source_type?: string | null
          start_date?: string | null
          status?: string | null
          subject?: string | null
          summary_id?: string | null
          system?: string
          title?: string
          total_marks?: number
          unit_id?: string | null
          unit_name?: string | null
          updated_at?: string | null
          user_id?: string | null
          year?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "quizzes_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries_with_ratings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quizzes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      rate_limit_logs: {
        Row: {
          attempted_at: string | null
          endpoint: string
          id: string
          ip_address: string
        }
        Insert: {
          attempted_at?: string | null
          endpoint: string
          id?: string
          ip_address: string
        }
        Update: {
          attempted_at?: string | null
          endpoint?: string
          id?: string
          ip_address?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number | null
          created_at: string | null
          expires_at: string
          id: number
          key: string
          updated_at: string | null
        }
        Insert: {
          count?: number | null
          created_at?: string | null
          expires_at: string
          id?: number
          key: string
          updated_at?: string | null
        }
        Update: {
          count?: number | null
          created_at?: string | null
          expires_at?: string
          id?: number
          key?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      registration_logs: {
        Row: {
          created_at: string | null
          email: string | null
          error_message: string | null
          id: string
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          email?: string | null
          error_message?: string | null
          id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string | null
          error_message?: string | null
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      review_details: {
        Row: {
          created_at: string | null
          id: string
          quiz_id: string | null
          rating: number | null
          review_text: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          rating?: number | null
          review_text?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          rating?: number | null
          review_text?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_details_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quiz_performance_stats"
            referencedColumns: ["quiz_id"]
          },
          {
            foreignKeyName: "review_details_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_details_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes_with_ratings"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          content: string
          course_id: string | null
          created_at: string | null
          id: string
          quiz_id: string | null
          rating: number
          summary_id: string | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          content: string
          course_id?: string | null
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          rating: number
          summary_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string
          course_id?: string | null
          created_at?: string | null
          id?: string
          quiz_id?: string | null
          rating?: number
          summary_id?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "reviews_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries_with_ratings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_daily_secrets: {
        Row: {
          created_at: string | null
          created_by: string | null
          example_sentence: string | null
          id: string
          meaning_ar: string
          note: string | null
          phrase: string
          reveal_date: string
          status: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          example_sentence?: string | null
          id?: string
          meaning_ar: string
          note?: string | null
          phrase: string
          reveal_date: string
          status?: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          example_sentence?: string | null
          id?: string
          meaning_ar?: string
          note?: string | null
          phrase?: string
          reveal_date?: string
          status?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_daily_secrets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_daily_secrets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_documents: {
        Row: {
          academic_year: string
          created_at: string | null
          created_by: string | null
          id: string
          pdf_url: string
          subtitle: string | null
          title: string
        }
        Insert: {
          academic_year: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          pdf_url: string
          subtitle?: string | null
          title: string
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          pdf_url?: string
          subtitle?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_documents_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_flashcards: {
        Row: {
          academic_year: string
          created_at: string | null
          created_by: string | null
          definition: string
          example_sentence: string | null
          id: string
          word: string
        }
        Insert: {
          academic_year: string
          created_at?: string | null
          created_by?: string | null
          definition: string
          example_sentence?: string | null
          id?: string
          word: string
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          created_by?: string | null
          definition?: string
          example_sentence?: string | null
          id?: string
          word?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_flashcards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_flashcards_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_quizzes: {
        Row: {
          academic_year: string
          correct_answer: string
          created_at: string | null
          created_by: string | null
          id: string
          option_a: string
          option_b: string
          option_c: string | null
          option_d: string | null
          points_rewarded: number | null
          question_text: string
          title: string
        }
        Insert: {
          academic_year: string
          correct_answer: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          option_a: string
          option_b: string
          option_c?: string | null
          option_d?: string | null
          points_rewarded?: number | null
          question_text: string
          title: string
        }
        Update: {
          academic_year?: string
          correct_answer?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          option_a?: string
          option_b?: string
          option_c?: string | null
          option_d?: string | null
          points_rewarded?: number | null
          question_text?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_quizzes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_quizzes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_card_texts: {
        Row: {
          body: string
          card_key: string
          title: string
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          body: string
          card_key: string
          title: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          body?: string
          card_key?: string
          title?: string
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_card_texts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_card_texts_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_codes: {
        Row: {
          academic_year: string | null
          code: string
          created_at: string
          created_by: string | null
          id: string
          is_used: boolean
          student_email: string | null
          student_id: string | null
          student_name: string | null
          used_at: string | null
          used_by_student_id: string | null
        }
        Insert: {
          academic_year?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_used?: boolean
          student_email?: string | null
          student_id?: string | null
          student_name?: string | null
          used_at?: string | null
          used_by_student_id?: string | null
        }
        Update: {
          academic_year?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_used?: boolean
          student_email?: string | null
          student_id?: string | null
          student_name?: string | null
          used_at?: string | null
          used_by_student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_codes_academic_year_fkey"
            columns: ["academic_year"]
            isOneToOne: false
            referencedRelation: "secret_room_settings"
            referencedColumns: ["academic_year"]
          },
          {
            foreignKeyName: "secret_room_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_codes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_codes_used_by_student_id_fkey"
            columns: ["used_by_student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_codes_used_by_student_id_fkey"
            columns: ["used_by_student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_content: {
        Row: {
          content_data: Json | null
          content_type: string
          content_url: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          title: string
          updated_at: string | null
          visible_only_to: string[] | null
        }
        Insert: {
          content_data?: Json | null
          content_type: string
          content_url?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          title: string
          updated_at?: string | null
          visible_only_to?: string[] | null
        }
        Update: {
          content_data?: Json | null
          content_type?: string
          content_url?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          title?: string
          updated_at?: string | null
          visible_only_to?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_content_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_content_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_entries: {
        Row: {
          code: string
          code_id: string | null
          content_viewed: string[] | null
          created_at: string | null
          device_fingerprint: string | null
          entered_at: string | null
          id: string
          ip_address: string | null
          session_duration_minutes: number | null
          student_email: string
          student_id: string | null
          student_name: string | null
          user_agent: string | null
        }
        Insert: {
          code: string
          code_id?: string | null
          content_viewed?: string[] | null
          created_at?: string | null
          device_fingerprint?: string | null
          entered_at?: string | null
          id?: string
          ip_address?: string | null
          session_duration_minutes?: number | null
          student_email: string
          student_id?: string | null
          student_name?: string | null
          user_agent?: string | null
        }
        Update: {
          code?: string
          code_id?: string | null
          content_viewed?: string[] | null
          created_at?: string | null
          device_fingerprint?: string | null
          entered_at?: string | null
          id?: string
          ip_address?: string | null
          session_duration_minutes?: number | null
          student_email?: string
          student_id?: string | null
          student_name?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_entries_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_quiz_answers: {
        Row: {
          content_id: string
          correct_answer: string
          created_at: string
          updated_at: string
        }
        Insert: {
          content_id: string
          correct_answer: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          content_id?: string
          correct_answer?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_quiz_answers_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: true
            referencedRelation: "secret_room_content"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_room_quiz_attempts: {
        Row: {
          content_id: string
          created_at: string
          id: string
          is_correct: boolean
          points_earned: number
          selected_option: string
          student_id: string
        }
        Insert: {
          content_id: string
          created_at?: string
          id?: string
          is_correct: boolean
          points_earned?: number
          selected_option: string
          student_id: string
        }
        Update: {
          content_id?: string
          created_at?: string
          id?: string
          is_correct?: boolean
          points_earned?: number
          selected_option?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_room_quiz_attempts_content_id_fkey"
            columns: ["content_id"]
            isOneToOne: false
            referencedRelation: "secret_room_content"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "secret_room_quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_room_quiz_attempts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_room_settings: {
        Row: {
          academic_year: string
          access_password: string
          created_at: string
          updated_at: string
        }
        Insert: {
          academic_year: string
          access_password: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          academic_year?: string
          access_password?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      secret_tips: {
        Row: {
          academic_year: string
          content: string
          created_at: string | null
          created_by: string | null
          id: string
          priority_level: string | null
          title: string
        }
        Insert: {
          academic_year: string
          content: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          priority_level?: string | null
          title: string
        }
        Update: {
          academic_year?: string
          content?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          priority_level?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_tips_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_tips_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_vault_items: {
        Row: {
          content_text: string | null
          content_type: string
          content_url: string | null
          cover_image_url: string | null
          created_at: string | null
          created_by: string | null
          description: string | null
          display_order: number | null
          id: string
          status: string
          title: string
          updated_at: string | null
        }
        Insert: {
          content_text?: string | null
          content_type: string
          content_url?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          status?: string
          title: string
          updated_at?: string | null
        }
        Update: {
          content_text?: string | null
          content_type?: string
          content_url?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          status?: string
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "secret_vault_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_vault_items_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      secret_videos: {
        Row: {
          academic_year: string
          created_at: string | null
          created_by: string | null
          description: string | null
          duration_mins: number | null
          id: string
          title: string
          video_url: string
        }
        Insert: {
          academic_year: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          duration_mins?: number | null
          id?: string
          title: string
          video_url: string
        }
        Update: {
          academic_year?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          duration_mins?: number | null
          id?: string
          title?: string
          video_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_videos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "secret_videos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      security_alerts: {
        Row: {
          alert_type: string
          created_at: string | null
          description: string
          details: Json | null
          device_info: Json | null
          id: string
          ip_address: unknown
          is_resolved: boolean | null
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          title: string
          updated_at: string | null
          user_email: string | null
          user_id: string | null
        }
        Insert: {
          alert_type: string
          created_at?: string | null
          description: string
          details?: Json | null
          device_info?: Json | null
          id?: string
          ip_address?: unknown
          is_resolved?: boolean | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity: string
          title: string
          updated_at?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          alert_type?: string
          created_at?: string | null
          description?: string
          details?: Json | null
          device_info?: Json | null
          id?: string
          ip_address?: unknown
          is_resolved?: boolean | null
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          title?: string
          updated_at?: string | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_alerts_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_alerts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_alerts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      security_audit_logs: {
        Row: {
          action: string
          auth_user_id: string | null
          created_at: string | null
          id: string
          ip_address: string | null
          table_name: string | null
        }
        Insert: {
          action: string
          auth_user_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          table_name?: string | null
        }
        Update: {
          action?: string
          auth_user_id?: string | null
          created_at?: string | null
          id?: string
          ip_address?: string | null
          table_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_audit_logs_auth_user_id_fkey"
            columns: ["auth_user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_audit_logs_auth_user_id_fkey"
            columns: ["auth_user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      security_bans: {
        Row: {
          auto_ban: boolean | null
          banned_at: string | null
          created_at: string | null
          evidence: Json | null
          expires_at: string | null
          hwid: string | null
          id: string
          ip_address: unknown
          reason: string
          threat_score: number | null
          user_id: string | null
        }
        Insert: {
          auto_ban?: boolean | null
          banned_at?: string | null
          created_at?: string | null
          evidence?: Json | null
          expires_at?: string | null
          hwid?: string | null
          id?: string
          ip_address?: unknown
          reason: string
          threat_score?: number | null
          user_id?: string | null
        }
        Update: {
          auto_ban?: boolean | null
          banned_at?: string | null
          created_at?: string | null
          evidence?: Json | null
          expires_at?: string | null
          hwid?: string | null
          id?: string
          ip_address?: unknown
          reason?: string
          threat_score?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      security_events: {
        Row: {
          action: string | null
          created_at: string | null
          details: Json | null
          event_type: string | null
          id: string
          ip_address: unknown
          method: string | null
          path: string | null
          reason: string | null
          request_id: string | null
          risk_score: number | null
          timestamp: string | null
          user_id: string | null
        }
        Insert: {
          action?: string | null
          created_at?: string | null
          details?: Json | null
          event_type?: string | null
          id?: string
          ip_address?: unknown
          method?: string | null
          path?: string | null
          reason?: string | null
          request_id?: string | null
          risk_score?: number | null
          timestamp?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string | null
          created_at?: string | null
          details?: Json | null
          event_type?: string | null
          id?: string
          ip_address?: unknown
          method?: string | null
          path?: string | null
          reason?: string | null
          request_id?: string | null
          risk_score?: number | null
          timestamp?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      security_threats: {
        Row: {
          id: string
          ip_address: unknown
          pattern_matched: string | null
          request_path: string | null
          threat_type: string
          timestamp: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          id?: string
          ip_address?: unknown
          pattern_matched?: string | null
          request_path?: string | null
          threat_type: string
          timestamp?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          id?: string
          ip_address?: unknown
          pattern_matched?: string | null
          request_path?: string | null
          threat_type?: string
          timestamp?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "security_threats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "security_threats_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shard_config: {
        Row: {
          connection_string: string
          created_at: string | null
          id: number
          is_active: boolean | null
          region: string
          shard_id: number
          shard_name: string
          student_range_end: string
          student_range_start: string
          updated_at: string | null
        }
        Insert: {
          connection_string: string
          created_at?: string | null
          id?: number
          is_active?: boolean | null
          region: string
          shard_id: number
          shard_name: string
          student_range_end: string
          student_range_start: string
          updated_at?: string | null
        }
        Update: {
          connection_string?: string
          created_at?: string | null
          id?: number
          is_active?: boolean | null
          region?: string
          shard_id?: number
          shard_name?: string
          student_range_end?: string
          student_range_start?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      shard_health: {
        Row: {
          active_connections: number | null
          checked_at: string | null
          cpu_usage_percent: number | null
          disk_usage_percent: number | null
          error_count: number | null
          id: number
          is_healthy: boolean | null
          latency_ms: number | null
          memory_usage_percent: number | null
          shard_id: number | null
        }
        Insert: {
          active_connections?: number | null
          checked_at?: string | null
          cpu_usage_percent?: number | null
          disk_usage_percent?: number | null
          error_count?: number | null
          id?: number
          is_healthy?: boolean | null
          latency_ms?: number | null
          memory_usage_percent?: number | null
          shard_id?: number | null
        }
        Update: {
          active_connections?: number | null
          checked_at?: string | null
          cpu_usage_percent?: number | null
          disk_usage_percent?: number | null
          error_count?: number | null
          id?: number
          is_healthy?: boolean | null
          latency_ms?: number | null
          memory_usage_percent?: number | null
          shard_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shard_health_shard_id_fkey"
            columns: ["shard_id"]
            isOneToOne: false
            referencedRelation: "shard_config"
            referencedColumns: ["shard_id"]
          },
        ]
      }
      shard_pool_config: {
        Row: {
          created_at: string | null
          id: number
          max_client_conn: number | null
          pool_size: number | null
          reserve_pool_size: number | null
          reserve_pool_timeout: number | null
          server_idle_timeout: number | null
          server_lifetime: number | null
          shard_id: number | null
        }
        Insert: {
          created_at?: string | null
          id?: number
          max_client_conn?: number | null
          pool_size?: number | null
          reserve_pool_size?: number | null
          reserve_pool_timeout?: number | null
          server_idle_timeout?: number | null
          server_lifetime?: number | null
          shard_id?: number | null
        }
        Update: {
          created_at?: string | null
          id?: number
          max_client_conn?: number | null
          pool_size?: number | null
          reserve_pool_size?: number | null
          reserve_pool_timeout?: number | null
          server_idle_timeout?: number | null
          server_lifetime?: number | null
          shard_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shard_pool_config_shard_id_fkey"
            columns: ["shard_id"]
            isOneToOne: false
            referencedRelation: "shard_config"
            referencedColumns: ["shard_id"]
          },
        ]
      }
      sharded_quiz_results_template: {
        Row: {
          answers: Json
          cheating_detected: boolean | null
          completed_at: string | null
          created_at: string | null
          id: string
          max_score: number
          quiz_id: string
          score: number
          shard_id: number
          started_at: string
          time_spent_seconds: number | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          answers: Json
          cheating_detected?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          max_score: number
          quiz_id: string
          score: number
          shard_id?: number
          started_at: string
          time_spent_seconds?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          answers?: Json
          cheating_detected?: boolean | null
          completed_at?: string | null
          created_at?: string | null
          id?: string
          max_score?: number
          quiz_id?: string
          score?: number
          shard_id?: number
          started_at?: string
          time_spent_seconds?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      signed_url_ip_mismatches: {
        Row: {
          actual_ip: unknown
          detected_at: string | null
          expected_ip: unknown
          id: string
          resolved: boolean | null
          severity: string | null
          token: string | null
          user_id: string | null
        }
        Insert: {
          actual_ip: unknown
          detected_at?: string | null
          expected_ip: unknown
          id?: string
          resolved?: boolean | null
          severity?: string | null
          token?: string | null
          user_id?: string | null
        }
        Update: {
          actual_ip?: unknown
          detected_at?: string | null
          expected_ip?: unknown
          id?: string
          resolved?: boolean | null
          severity?: string | null
          token?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signed_url_ip_mismatches_token_fkey"
            columns: ["token"]
            isOneToOne: false
            referencedRelation: "active_signed_urls"
            referencedColumns: ["token"]
          },
          {
            foreignKeyName: "signed_url_ip_mismatches_token_fkey"
            columns: ["token"]
            isOneToOne: false
            referencedRelation: "signed_url_tokens"
            referencedColumns: ["token"]
          },
          {
            foreignKeyName: "signed_url_ip_mismatches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "signed_url_ip_mismatches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      signed_url_tokens: {
        Row: {
          content_id: string
          content_type: string
          created_at: string | null
          expires_at: string
          id: string
          ip_address: unknown
          quality: string | null
          token: string
          used: boolean | null
          used_at: string | null
          user_id: string | null
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string | null
          expires_at: string
          id?: string
          ip_address: unknown
          quality?: string | null
          token: string
          used?: boolean | null
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          ip_address?: unknown
          quality?: string | null
          token?: string
          used?: boolean | null
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signed_url_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "signed_url_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      stage_cards: {
        Row: {
          badge_text_ar: string
          badge_text_en: string
          created_at: string
          description_ar: string
          description_en: string
          id: string
          image_alt_ar: string
          image_alt_en: string
          image_object_position: string
          image_url: string | null
          is_active: boolean
          name_ar: string
          name_en: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          badge_text_ar?: string
          badge_text_en?: string
          created_at?: string
          description_ar?: string
          description_en?: string
          id: string
          image_alt_ar?: string
          image_alt_en?: string
          image_object_position?: string
          image_url?: string | null
          is_active?: boolean
          name_ar: string
          name_en?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          badge_text_ar?: string
          badge_text_en?: string
          created_at?: string
          description_ar?: string
          description_en?: string
          id?: string
          image_alt_ar?: string
          image_alt_en?: string
          image_object_position?: string
          image_url?: string | null
          is_active?: boolean
          name_ar?: string
          name_en?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      student_achievements: {
        Row: {
          achievement_id: string
          earned_at: string | null
          id: string
          student_id: string
        }
        Insert: {
          achievement_id: string
          earned_at?: string | null
          id?: string
          student_id: string
        }
        Update: {
          achievement_id?: string
          earned_at?: string | null
          id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_achievements_achievement_id_fkey"
            columns: ["achievement_id"]
            isOneToOne: false
            referencedRelation: "achievements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_achievements_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_activity_logs: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          student_id: string | null
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          student_id?: string | null
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          student_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_activity_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_activity_logs_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_analytics: {
        Row: {
          id: string
          last_calculated: string | null
          overall_grade: number | null
          risk_level: string | null
          risk_score: number | null
          strong_topics: Json | null
          student_id: string | null
          teacher_id: string | null
          trend_direction: string | null
          trend_percentage: number | null
          weak_topics: Json | null
        }
        Insert: {
          id?: string
          last_calculated?: string | null
          overall_grade?: number | null
          risk_level?: string | null
          risk_score?: number | null
          strong_topics?: Json | null
          student_id?: string | null
          teacher_id?: string | null
          trend_direction?: string | null
          trend_percentage?: number | null
          weak_topics?: Json | null
        }
        Update: {
          id?: string
          last_calculated?: string | null
          overall_grade?: number | null
          risk_level?: string | null
          risk_score?: number | null
          strong_topics?: Json | null
          student_id?: string | null
          teacher_id?: string | null
          trend_direction?: string | null
          trend_percentage?: number | null
          weak_topics?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_badges: {
        Row: {
          badge_id: string
          earned_at: string | null
          id: string
          notified: boolean | null
          student_id: string
        }
        Insert: {
          badge_id: string
          earned_at?: string | null
          id?: string
          notified?: boolean | null
          student_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string | null
          id?: string
          notified?: boolean | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "student_badges_detail"
            referencedColumns: ["badge_id"]
          },
          {
            foreignKeyName: "student_badges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_badges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_bans: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          ban_duration_days: number | null
          ban_expires_at: string | null
          ban_reason: string
          ban_type: string
          banned_at: string | null
          banned_by: string | null
          created_at: string | null
          device_fingerprint: string | null
          expires_at: string | null
          id: string
          ip_address: string | null
          is_active: boolean | null
          lifted_at: string | null
          lifted_by: string | null
          max_violations: number | null
          metadata: Json | null
          student_id: string
          updated_at: string | null
          violation_count: number | null
        }
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          ban_duration_days?: number | null
          ban_expires_at?: string | null
          ban_reason: string
          ban_type: string
          banned_at?: string | null
          banned_by?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          lifted_at?: string | null
          lifted_by?: string | null
          max_violations?: number | null
          metadata?: Json | null
          student_id: string
          updated_at?: string | null
          violation_count?: number | null
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          ban_duration_days?: number | null
          ban_expires_at?: string | null
          ban_reason?: string
          ban_type?: string
          banned_at?: string | null
          banned_by?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string | null
          is_active?: boolean | null
          lifted_at?: string | null
          lifted_by?: string | null
          max_violations?: number | null
          metadata?: Json | null
          student_id?: string
          updated_at?: string | null
          violation_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_bans_banned_by_fkey"
            columns: ["banned_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_bans_banned_by_fkey"
            columns: ["banned_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_bans_lifted_by_fkey"
            columns: ["lifted_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_bans_lifted_by_fkey"
            columns: ["lifted_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_bans_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_bans_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_bans_encrypted: {
        Row: {
          admin_notes_encrypted: string | null
          ban_reason_encrypted: string | null
          encrypted_at: string | null
          id: string
        }
        Insert: {
          admin_notes_encrypted?: string | null
          ban_reason_encrypted?: string | null
          encrypted_at?: string | null
          id: string
        }
        Update: {
          admin_notes_encrypted?: string | null
          ban_reason_encrypted?: string | null
          encrypted_at?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_bans_encrypted_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "student_bans"
            referencedColumns: ["id"]
          },
        ]
      }
      student_details: {
        Row: {
          academic_level: string | null
          created_at: string | null
          department: string | null
          guardian_id: string | null
          guardian_number: string | null
          id: string
          is_active: boolean | null
          student_number: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          academic_level?: string | null
          created_at?: string | null
          department?: string | null
          guardian_id?: string | null
          guardian_number?: string | null
          id?: string
          is_active?: boolean | null
          student_number: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          academic_level?: string | null
          created_at?: string | null
          department?: string | null
          guardian_id?: string | null
          guardian_number?: string | null
          id?: string
          is_active?: boolean | null
          student_number?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_details_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_details_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_glossary_history: {
        Row: {
          id: string
          is_favorite: boolean | null
          last_viewed_at: string | null
          notes: string | null
          searched_at: string | null
          student_id: string
          term_id: string
          viewed_count: number | null
        }
        Insert: {
          id?: string
          is_favorite?: boolean | null
          last_viewed_at?: string | null
          notes?: string | null
          searched_at?: string | null
          student_id: string
          term_id: string
          viewed_count?: number | null
        }
        Update: {
          id?: string
          is_favorite?: boolean | null
          last_viewed_at?: string | null
          notes?: string | null
          searched_at?: string | null
          student_id?: string
          term_id?: string
          viewed_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_glossary_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_glossary_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_glossary_history_term_id_fkey"
            columns: ["term_id"]
            isOneToOne: false
            referencedRelation: "glossary_terms"
            referencedColumns: ["id"]
          },
        ]
      }
      student_mistakes: {
        Row: {
          created_at: string | null
          id: string
          question_id: string
          quiz_id: string | null
          resolved: boolean | null
          their_answer: number
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          question_id: string
          quiz_id?: string | null
          resolved?: boolean | null
          their_answer: number
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          question_id?: string
          quiz_id?: string | null
          resolved?: boolean | null
          their_answer?: number
          user_id?: string
        }
        Relationships: []
      }
      student_notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          student_id: string
          title: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          student_id: string
          title: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          student_id?: string
          title?: string
        }
        Relationships: []
      }
      student_profiles: {
        Row: {
          academic_level: string | null
          created_at: string | null
          first_name: string | null
          last_name: string | null
          parent_phone: string | null
          secondary_level: string | null
          student_phone: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          academic_level?: string | null
          created_at?: string | null
          first_name?: string | null
          last_name?: string | null
          parent_phone?: string | null
          secondary_level?: string | null
          student_phone?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          academic_level?: string | null
          created_at?: string | null
          first_name?: string | null
          last_name?: string | null
          parent_phone?: string | null
          secondary_level?: string | null
          student_phone?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_profiles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_recommendations: {
        Row: {
          created_at: string | null
          id: string
          is_helpful: boolean | null
          is_viewed: boolean | null
          match_score: number | null
          reason: string
          student_id: string | null
          teacher_id: string | null
          video_id: string | null
          viewed_at: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_helpful?: boolean | null
          is_viewed?: boolean | null
          match_score?: number | null
          reason: string
          student_id?: string | null
          teacher_id?: string | null
          video_id?: string | null
          viewed_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_helpful?: boolean | null
          is_viewed?: boolean | null
          match_score?: number | null
          reason?: string
          student_id?: string | null
          teacher_id?: string | null
          video_id?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "course_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_recommendations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["video_id"]
          },
        ]
      }
      student_terms_acceptance: {
        Row: {
          accepted_at: string | null
          device_fingerprint: string | null
          id: string
          ip_address: string | null
          student_id: string
          terms_version: string
          user_agent: string | null
        }
        Insert: {
          accepted_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          student_id: string
          terms_version?: string
          user_agent?: string | null
        }
        Update: {
          accepted_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: string | null
          student_id?: string
          terms_version?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_terms_acceptance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_terms_acceptance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      subjects: {
        Row: {
          created_at: string | null
          id: string
          name: string
          show_on_home: boolean | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          name: string
          show_on_home?: boolean | null
        }
        Update: {
          created_at?: string | null
          id?: string
          name?: string
          show_on_home?: boolean | null
        }
        Relationships: []
      }
      summaries: {
        Row: {
          content: string
          contributor_name: string | null
          created_at: string | null
          department: string
          id: string
          pdf_url: string | null
          status: string
          subject: string
          system: string
          title: string
          updated_at: string | null
          user_id: string | null
          year: string
        }
        Insert: {
          content: string
          contributor_name?: string | null
          created_at?: string | null
          department: string
          id?: string
          pdf_url?: string | null
          status?: string
          subject: string
          system?: string
          title: string
          updated_at?: string | null
          user_id?: string | null
          year: string
        }
        Update: {
          content?: string
          contributor_name?: string | null
          created_at?: string | null
          department?: string
          id?: string
          pdf_url?: string | null
          status?: string
          subject?: string
          system?: string
          title?: string
          updated_at?: string | null
          user_id?: string | null
          year?: string
        }
        Relationships: [
          {
            foreignKeyName: "summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      super_admin_audit_log: {
        Row: {
          action: string
          admin_id: string
          created_at: string | null
          entity_id: string | null
          entity_type: string
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          user_agent: string | null
        }
        Insert: {
          action: string
          admin_id: string
          created_at?: string | null
          entity_id?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "super_admin_audit_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "super_admin_audit_log_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      super_admin_settings: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          is_public: boolean | null
          setting_key: string
          setting_type: string
          setting_value: string | null
          updated_at: string | null
          updated_by: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          setting_key: string
          setting_type?: string
          setting_value?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          is_public?: boolean | null
          setting_key?: string
          setting_type?: string
          setting_value?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "super_admin_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "super_admin_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      system_logs: {
        Row: {
          created_at: string | null
          endpoint: string | null
          id: string
          level: string
          message: string
          metadata: Json | null
          request_id: string | null
          status_code: number | null
        }
        Insert: {
          created_at?: string | null
          endpoint?: string | null
          id?: string
          level: string
          message: string
          metadata?: Json | null
          request_id?: string | null
          status_code?: number | null
        }
        Update: {
          created_at?: string | null
          endpoint?: string | null
          id?: string
          level?: string
          message?: string
          metadata?: Json | null
          request_id?: string | null
          status_code?: number | null
        }
        Relationships: []
      }
      system_maintenance: {
        Row: {
          created_at: string | null
          created_by: string | null
          description: string | null
          end_time: string | null
          id: string
          is_active: boolean | null
          start_time: string
          title: string
        }
        Insert: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          start_time: string
          title: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          end_time?: string | null
          id?: string
          is_active?: boolean | null
          start_time?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_maintenance_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "system_maintenance_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string | null
          id: string
          key: string
          label: string | null
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          id?: string
          key: string
          label?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          label?: string | null
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "system_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      teacher_alerts: {
        Row: {
          created_at: string | null
          id: string
          is_dismissed: boolean | null
          is_read: boolean | null
          message: string
          severity: string | null
          student_id: string | null
          suggested_action: string | null
          teacher_id: string | null
          type: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message: string
          severity?: string | null
          student_id?: string | null
          suggested_action?: string | null
          teacher_id?: string | null
          type?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_dismissed?: boolean | null
          is_read?: boolean | null
          message?: string
          severity?: string | null
          student_id?: string | null
          suggested_action?: string | null
          teacher_id?: string | null
          type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      teacher_profile: {
        Row: {
          avatar_url: string | null
          bio_ar: string | null
          bio_en: string | null
          display_name: string
          experience_years: number | null
          hero_line1: string
          hero_line2: string
          hero_tagline: string
          id: string
          message_ar: string | null
          message_en: string | null
          photo_url: string | null
          show_stats: boolean
          social_links: Json
          tagline_ar: string | null
          tagline_en: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio_ar?: string | null
          bio_en?: string | null
          display_name?: string
          experience_years?: number | null
          hero_line1?: string
          hero_line2?: string
          hero_tagline?: string
          id?: string
          message_ar?: string | null
          message_en?: string | null
          photo_url?: string | null
          show_stats?: boolean
          social_links?: Json
          tagline_ar?: string | null
          tagline_en?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio_ar?: string | null
          bio_en?: string | null
          display_name?: string
          experience_years?: number | null
          hero_line1?: string
          hero_line2?: string
          hero_tagline?: string
          id?: string
          message_ar?: string | null
          message_en?: string | null
          photo_url?: string | null
          show_stats?: boolean
          social_links?: Json
          tagline_ar?: string | null
          tagline_en?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      unit_announcements: {
        Row: {
          announcement_type: string | null
          content: string
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          is_pinned: boolean | null
          title: string
          unit_id: string
          updated_at: string | null
        }
        Insert: {
          announcement_type?: string | null
          content: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          title: string
          unit_id: string
          updated_at?: string | null
        }
        Update: {
          announcement_type?: string | null
          content?: string
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_pinned?: boolean | null
          title?: string
          unit_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "unit_announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "unit_announcements_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      unit_files: {
        Row: {
          created_at: string | null
          description: string | null
          download_count: number | null
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          is_downloadable: boolean | null
          is_free: boolean | null
          order_index: number
          system: string
          thumbnail_url: string | null
          title: string
          unit_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          is_downloadable?: boolean | null
          is_free?: boolean | null
          order_index?: number
          system?: string
          thumbnail_url?: string | null
          title: string
          unit_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          is_downloadable?: boolean | null
          is_free?: boolean | null
          order_index?: number
          system?: string
          thumbnail_url?: string | null
          title?: string
          unit_id?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      unit_videos: {
        Row: {
          created_at: string | null
          description: string | null
          duration: number | null
          id: string
          is_free: boolean | null
          is_published: boolean | null
          order_index: number
          system: string
          thumbnail_url: string | null
          title: string
          unit_id: string
          updated_at: string | null
          video_type: string
          video_url: string
          views_count: number | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          duration?: number | null
          id?: string
          is_free?: boolean | null
          is_published?: boolean | null
          order_index?: number
          system?: string
          thumbnail_url?: string | null
          title: string
          unit_id: string
          updated_at?: string | null
          video_type: string
          video_url: string
          views_count?: number | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          duration?: number | null
          id?: string
          is_free?: boolean | null
          is_published?: boolean | null
          order_index?: number
          system?: string
          thumbnail_url?: string | null
          title?: string
          unit_id?: string
          updated_at?: string | null
          video_type?: string
          video_url?: string
          views_count?: number | null
        }
        Relationships: []
      }
      unit_vocabulary: {
        Row: {
          audio_url: string | null
          created_at: string | null
          difficulty_level: string | null
          example_sentence: string | null
          example_translation: string | null
          id: string
          meaning_arabic: string
          order_index: number
          part_of_speech: string | null
          pronunciation: string | null
          unit_id: string
          word: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string | null
          difficulty_level?: string | null
          example_sentence?: string | null
          example_translation?: string | null
          id?: string
          meaning_arabic: string
          order_index?: number
          part_of_speech?: string | null
          pronunciation?: string | null
          unit_id: string
          word: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string | null
          difficulty_level?: string | null
          example_sentence?: string | null
          example_translation?: string | null
          id?: string
          meaning_arabic?: string
          order_index?: number
          part_of_speech?: string | null
          pronunciation?: string | null
          unit_id?: string
          word?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          created_at: string | null
          description: string | null
          id: number
          level_id: number | null
          order_index: number
          secondary_level: string | null
          secondary_level_id: string | null
          system: string
          title: string | null
          unit_name: string | null
          unit_number: number | null
          updated_at: string | null
          user_id: string | null
          uuid_id: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: number
          level_id?: number | null
          order_index?: number
          secondary_level?: string | null
          secondary_level_id?: string | null
          system?: string
          title?: string | null
          unit_name?: string | null
          unit_number?: number | null
          updated_at?: string | null
          user_id?: string | null
          uuid_id?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: number
          level_id?: number | null
          order_index?: number
          secondary_level?: string | null
          secondary_level_id?: string | null
          system?: string
          title?: string | null
          unit_name?: string | null
          unit_number?: number | null
          updated_at?: string | null
          user_id?: string | null
          uuid_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "units_secondary_level_id_fkey"
            columns: ["secondary_level_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "units_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      upload_logs: {
        Row: {
          bucket: string
          completed_at: string | null
          content_type: string | null
          created_at: string | null
          file_size: number | null
          id: string
          path: string
          upload_id: string
          user_id: string | null
        }
        Insert: {
          bucket: string
          completed_at?: string | null
          content_type?: string | null
          created_at?: string | null
          file_size?: number | null
          id?: string
          path: string
          upload_id: string
          user_id?: string | null
        }
        Update: {
          bucket?: string
          completed_at?: string | null
          content_type?: string | null
          created_at?: string | null
          file_size?: number | null
          id?: string
          path?: string
          upload_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "upload_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "upload_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_2fa_attempts: {
        Row: {
          attempt_count: number | null
          attempted_at: string | null
          device_fingerprint: string | null
          id: string
          ip_address: unknown
          user_id: string
          was_successful: boolean | null
        }
        Insert: {
          attempt_count?: number | null
          attempted_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          user_id: string
          was_successful?: boolean | null
        }
        Update: {
          attempt_count?: number | null
          attempted_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          user_id?: string
          was_successful?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "user_2fa_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_2fa_attempts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_2fa_log: {
        Row: {
          created_at: string | null
          device_info: string | null
          event_type: string
          id: string
          ip_address: unknown
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_info?: string | null
          event_type: string
          id?: string
          ip_address?: unknown
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_info?: string | null
          event_type?: string
          id?: string
          ip_address?: unknown
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_2fa_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_2fa_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_2fa_settings: {
        Row: {
          backup_codes: Json | null
          created_at: string | null
          id: string
          is_enabled: boolean | null
          last_verified_at: string | null
          secret_key: string | null
          temp_5digit_code: string | null
          temp_code_expires_at: string | null
          updated_at: string | null
          user_id: string
          verified_device_fingerprint: string | null
        }
        Insert: {
          backup_codes?: Json | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_verified_at?: string | null
          secret_key?: string | null
          temp_5digit_code?: string | null
          temp_code_expires_at?: string | null
          updated_at?: string | null
          user_id: string
          verified_device_fingerprint?: string | null
        }
        Update: {
          backup_codes?: Json | null
          created_at?: string | null
          id?: string
          is_enabled?: boolean | null
          last_verified_at?: string | null
          secret_key?: string | null
          temp_5digit_code?: string | null
          temp_code_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
          verified_device_fingerprint?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_2fa_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_2fa_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_activity_log: {
        Row: {
          activity_type: string
          created_at: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          user_agent: string | null
          user_id: string
        }
        Insert: {
          activity_type: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_activity_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_content_restrictions: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          is_restricted: boolean
          restricted_by: string
          updated_at: string
          user_id: string
        }
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          is_restricted?: boolean
          restricted_by: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          is_restricted?: boolean
          restricted_by?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_content_restrictions_restricted_by_fkey"
            columns: ["restricted_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_content_restrictions_restricted_by_fkey"
            columns: ["restricted_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_content_restrictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_content_restrictions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_devices: {
        Row: {
          block_reason: string | null
          browser: string | null
          device_fingerprint: string
          device_name: string | null
          device_type: string | null
          first_seen_at: string | null
          id: string
          is_blocked: boolean | null
          is_trusted: boolean | null
          last_seen_at: string | null
          login_count: number | null
          os: string | null
          os_version: string | null
          screen_resolution: string | null
          timezone: string | null
          user_id: string
        }
        Insert: {
          block_reason?: string | null
          browser?: string | null
          device_fingerprint: string
          device_name?: string | null
          device_type?: string | null
          first_seen_at?: string | null
          id?: string
          is_blocked?: boolean | null
          is_trusted?: boolean | null
          last_seen_at?: string | null
          login_count?: number | null
          os?: string | null
          os_version?: string | null
          screen_resolution?: string | null
          timezone?: string | null
          user_id: string
        }
        Update: {
          block_reason?: string | null
          browser?: string | null
          device_fingerprint?: string
          device_name?: string | null
          device_type?: string | null
          first_seen_at?: string | null
          id?: string
          is_blocked?: boolean | null
          is_trusted?: boolean | null
          last_seen_at?: string | null
          login_count?: number | null
          os?: string | null
          os_version?: string | null
          screen_resolution?: string | null
          timezone?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_meta: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          email_confirmed_at: string | null
          id: string
          last_sign_in_at: string | null
          recovery_sent_at: string | null
          role: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email_confirmed_at?: string | null
          id: string
          last_sign_in_at?: string | null
          recovery_sent_at?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email_confirmed_at?: string | null
          id?: string
          last_sign_in_at?: string | null
          recovery_sent_at?: string | null
          role?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_meta_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_meta_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_passwords: {
        Row: {
          created_at: string | null
          id: string
          last_changed_at: string | null
          password_hint: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          last_changed_at?: string | null
          password_hint?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          last_changed_at?: string | null
          password_hint?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_passwords_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_passwords_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_progress: {
        Row: {
          id: string
          is_completed: boolean | null
          last_accessed: string | null
          last_position: number | null
          progress_percentage: number | null
          unit_id: string
          user_id: string
          video_id: string | null
        }
        Insert: {
          id?: string
          is_completed?: boolean | null
          last_accessed?: string | null
          last_position?: number | null
          progress_percentage?: number | null
          unit_id: string
          user_id: string
          video_id?: string | null
        }
        Update: {
          id?: string
          is_completed?: boolean | null
          last_accessed?: string | null
          last_position?: number | null
          progress_percentage?: number | null
          unit_id?: string
          user_id?: string
          video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "unit_videos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string | null
          device_fingerprint: string
          device_info: Json | null
          id: string
          is_active: boolean | null
          last_active_at: string | null
          session_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          device_fingerprint: string
          device_info?: Json | null
          id?: string
          is_active?: boolean | null
          last_active_at?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          device_fingerprint?: string
          device_info?: Json | null
          id?: string
          is_active?: boolean | null
          last_active_at?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_shard_migration_queue: {
        Row: {
          completed_at: string | null
          created_at: string | null
          error_message: string | null
          id: number
          source_shard: number
          started_at: string | null
          status: string | null
          target_shard: number
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: number
          source_shard: number
          started_at?: string | null
          status?: string | null
          target_shard: number
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          error_message?: string | null
          id?: number
          source_shard?: number
          started_at?: string | null
          status?: string | null
          target_shard?: number
          user_id?: string
        }
        Relationships: []
      }
      user_subscriptions: {
        Row: {
          created_at: string | null
          end_date: string | null
          grade_id: string
          id: string
          is_active: boolean | null
          payment_amount: number | null
          payment_method: string | null
          start_date: string
          subscription_type: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string | null
          end_date?: string | null
          grade_id: string
          id?: string
          is_active?: boolean | null
          payment_amount?: number | null
          payment_method?: string | null
          start_date?: string
          subscription_type?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          end_date?: string | null
          grade_id?: string
          id?: string
          is_active?: boolean | null
          payment_amount?: number | null
          payment_method?: string | null
          start_date?: string
          subscription_type?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_subscriptions_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_telemetry_logs: {
        Row: {
          context_meta: string | null
          created_at: string | null
          event_title: string
          event_type: string
          id: number
          user_id: string | null
        }
        Insert: {
          context_meta?: string | null
          created_at?: string | null
          event_title: string
          event_type: string
          id?: number
          user_id?: string | null
        }
        Update: {
          context_meta?: string | null
          created_at?: string | null
          event_title?: string
          event_type?: string
          id?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_telemetry_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_telemetry_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      user_violation_bans: {
        Row: {
          ban_duration_minutes: number
          ban_end_at: string
          ban_reason: string
          ban_start_at: string | null
          ban_type: string
          created_at: string | null
          id: string
          is_active: boolean | null
          lifted_at: string | null
          lifted_by: string | null
          metadata: Json | null
          user_id: string | null
          violation_count: number | null
        }
        Insert: {
          ban_duration_minutes: number
          ban_end_at: string
          ban_reason: string
          ban_start_at?: string | null
          ban_type: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          lifted_at?: string | null
          lifted_by?: string | null
          metadata?: Json | null
          user_id?: string | null
          violation_count?: number | null
        }
        Update: {
          ban_duration_minutes?: number
          ban_end_at?: string
          ban_reason?: string
          ban_start_at?: string | null
          ban_type?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          lifted_at?: string | null
          lifted_by?: string | null
          metadata?: Json | null
          user_id?: string | null
          violation_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_violation_bans_lifted_by_fkey"
            columns: ["lifted_by"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_violation_bans_lifted_by_fkey"
            columns: ["lifted_by"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_violation_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "user_violation_bans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_access_logs: {
        Row: {
          accessed_at: string | null
          city: string | null
          completed_watch: boolean | null
          content_id: string
          content_type: string
          country: string | null
          id: string
          ip_address: unknown
          quality: string | null
          token: string | null
          user_agent: string | null
          user_id: string | null
          watch_duration_seconds: number | null
        }
        Insert: {
          accessed_at?: string | null
          city?: string | null
          completed_watch?: boolean | null
          content_id: string
          content_type: string
          country?: string | null
          id?: string
          ip_address: unknown
          quality?: string | null
          token?: string | null
          user_agent?: string | null
          user_id?: string | null
          watch_duration_seconds?: number | null
        }
        Update: {
          accessed_at?: string | null
          city?: string | null
          completed_watch?: boolean | null
          content_id?: string
          content_type?: string
          country?: string | null
          id?: string
          ip_address?: unknown
          quality?: string | null
          token?: string | null
          user_agent?: string | null
          user_id?: string | null
          watch_duration_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_access_logs_token_fkey"
            columns: ["token"]
            isOneToOne: false
            referencedRelation: "active_signed_urls"
            referencedColumns: ["token"]
          },
          {
            foreignKeyName: "video_access_logs_token_fkey"
            columns: ["token"]
            isOneToOne: false
            referencedRelation: "signed_url_tokens"
            referencedColumns: ["token"]
          },
          {
            foreignKeyName: "video_access_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_access_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_engagement_reports: {
        Row: {
          actual_watch_time_seconds: number | null
          average_engagement_score: number | null
          confusing_moments: Json | null
          course_id: string | null
          created_at: string | null
          dominant_emotion: string | null
          emotion_breakdown: Json | null
          gaze_away_incidents: number | null
          id: string
          is_processed: boolean | null
          max_engagement_score: number | null
          min_engagement_score: number | null
          pause_count: number | null
          processed_at: string | null
          session_id: string
          total_gaze_away_seconds: number | null
          total_watch_time_seconds: number | null
          updated_at: string | null
          user_id: string | null
          video_id: string
          violation_details: Json | null
          violations_count: number | null
        }
        Insert: {
          actual_watch_time_seconds?: number | null
          average_engagement_score?: number | null
          confusing_moments?: Json | null
          course_id?: string | null
          created_at?: string | null
          dominant_emotion?: string | null
          emotion_breakdown?: Json | null
          gaze_away_incidents?: number | null
          id?: string
          is_processed?: boolean | null
          max_engagement_score?: number | null
          min_engagement_score?: number | null
          pause_count?: number | null
          processed_at?: string | null
          session_id: string
          total_gaze_away_seconds?: number | null
          total_watch_time_seconds?: number | null
          updated_at?: string | null
          user_id?: string | null
          video_id: string
          violation_details?: Json | null
          violations_count?: number | null
        }
        Update: {
          actual_watch_time_seconds?: number | null
          average_engagement_score?: number | null
          confusing_moments?: Json | null
          course_id?: string | null
          created_at?: string | null
          dominant_emotion?: string | null
          emotion_breakdown?: Json | null
          gaze_away_incidents?: number | null
          id?: string
          is_processed?: boolean | null
          max_engagement_score?: number | null
          min_engagement_score?: number | null
          pause_count?: number | null
          processed_at?: string | null
          session_id?: string
          total_gaze_away_seconds?: number | null
          total_watch_time_seconds?: number | null
          updated_at?: string | null
          user_id?: string | null
          video_id?: string
          violation_details?: Json | null
          violations_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_engagement_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_engagement_reports_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_note_links: {
        Row: {
          created_at: string | null
          id: string
          link_type: string | null
          source_note_id: string
          target_note_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          link_type?: string | null
          source_note_id: string
          target_note_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          link_type?: string | null
          source_note_id?: string
          target_note_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_note_links_source_note_id_fkey"
            columns: ["source_note_id"]
            isOneToOne: false
            referencedRelation: "video_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_links_source_note_id_fkey"
            columns: ["source_note_id"]
            isOneToOne: false
            referencedRelation: "video_notes_with_reactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_links_target_note_id_fkey"
            columns: ["target_note_id"]
            isOneToOne: false
            referencedRelation: "video_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_links_target_note_id_fkey"
            columns: ["target_note_id"]
            isOneToOne: false
            referencedRelation: "video_notes_with_reactions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_note_reactions: {
        Row: {
          created_at: string | null
          id: string
          note_id: string
          reaction_type: string
          student_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          note_id: string
          reaction_type: string
          student_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          note_id?: string
          reaction_type?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_note_reactions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "video_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_reactions_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "video_notes_with_reactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_reactions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_note_reactions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_note_tags: {
        Row: {
          created_at: string | null
          id: string
          note_id: string
          tag: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          note_id: string
          tag: string
        }
        Update: {
          created_at?: string | null
          id?: string
          note_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_note_tags_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "video_notes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_note_tags_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "video_notes_with_reactions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_notes: {
        Row: {
          chapter_id: string | null
          chapter_name: string | null
          color_tag: string | null
          course_id: string | null
          course_name: string | null
          created_at: string | null
          id: string
          is_important: boolean | null
          is_pinned: boolean | null
          is_public: boolean | null
          note_text: string
          note_title: string | null
          student_id: string
          timestamp_formatted: string | null
          timestamp_seconds: number
          updated_at: string | null
          video_id: string
          video_title: string
          viewed_count: number | null
        }
        Insert: {
          chapter_id?: string | null
          chapter_name?: string | null
          color_tag?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string | null
          id?: string
          is_important?: boolean | null
          is_pinned?: boolean | null
          is_public?: boolean | null
          note_text: string
          note_title?: string | null
          student_id: string
          timestamp_formatted?: string | null
          timestamp_seconds: number
          updated_at?: string | null
          video_id: string
          video_title: string
          viewed_count?: number | null
        }
        Update: {
          chapter_id?: string | null
          chapter_name?: string | null
          color_tag?: string | null
          course_id?: string | null
          course_name?: string | null
          created_at?: string | null
          id?: string
          is_important?: boolean | null
          is_pinned?: boolean | null
          is_public?: boolean | null
          note_text?: string
          note_title?: string | null
          student_id?: string
          timestamp_formatted?: string | null
          timestamp_seconds?: number
          updated_at?: string | null
          video_id?: string
          video_title?: string
          viewed_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_progress: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string | null
          duration_seconds: number | null
          id: string
          is_completed: boolean | null
          last_watched_at: string | null
          progress_seconds: number | null
          updated_at: string | null
          user_id: string
          video_id: string
          watch_count: number | null
        }
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          is_completed?: boolean | null
          last_watched_at?: string | null
          progress_seconds?: number | null
          updated_at?: string | null
          user_id: string
          video_id: string
          watch_count?: number | null
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string | null
          duration_seconds?: number | null
          id?: string
          is_completed?: boolean | null
          last_watched_at?: string | null
          progress_seconds?: number | null
          updated_at?: string | null
          user_id?: string
          video_id?: string
          watch_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "video_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_progress_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "course_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_progress_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["video_id"]
          },
        ]
      }
      video_watermarks: {
        Row: {
          background_color: string | null
          created_at: string | null
          font_size: number | null
          id: string
          text_color: string | null
          user_id: string | null
          video_id: string
          watermark_opacity: number | null
          watermark_position: string | null
          watermark_text: string
        }
        Insert: {
          background_color?: string | null
          created_at?: string | null
          font_size?: number | null
          id?: string
          text_color?: string | null
          user_id?: string | null
          video_id: string
          watermark_opacity?: number | null
          watermark_position?: string | null
          watermark_text: string
        }
        Update: {
          background_color?: string | null
          created_at?: string | null
          font_size?: number | null
          id?: string
          text_color?: string | null
          user_id?: string | null
          video_id?: string
          watermark_opacity?: number | null
          watermark_position?: string | null
          watermark_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_watermarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_watermarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      vocabulary: {
        Row: {
          audio_url: string | null
          created_at: string | null
          example_sentence: string | null
          id: string
          meaning_arabic: string
          order_index: number | null
          phonetic: string | null
          secondary_level: string
          unit_name: string
          updated_at: string | null
          word: string
        }
        Insert: {
          audio_url?: string | null
          created_at?: string | null
          example_sentence?: string | null
          id?: string
          meaning_arabic: string
          order_index?: number | null
          phonetic?: string | null
          secondary_level: string
          unit_name: string
          updated_at?: string | null
          word: string
        }
        Update: {
          audio_url?: string | null
          created_at?: string | null
          example_sentence?: string | null
          id?: string
          meaning_arabic?: string
          order_index?: number | null
          phonetic?: string | null
          secondary_level?: string
          unit_name?: string
          updated_at?: string | null
          word?: string
        }
        Relationships: []
      }
      watermark_sessions: {
        Row: {
          course_id: string | null
          created_at: string | null
          device_fingerprint: string | null
          id: string
          ip_address: unknown
          is_active: boolean | null
          session_end: string | null
          session_start: string | null
          updated_at: string | null
          user_id: string
          video_id: string
          watermark_config: Json | null
          watermark_text: string
        }
        Insert: {
          course_id?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          session_end?: string | null
          session_start?: string | null
          updated_at?: string | null
          user_id: string
          video_id: string
          watermark_config?: Json | null
          watermark_text: string
        }
        Update: {
          course_id?: string | null
          created_at?: string | null
          device_fingerprint?: string | null
          id?: string
          ip_address?: unknown
          is_active?: boolean | null
          session_end?: string | null
          session_start?: string | null
          updated_at?: string | null
          user_id?: string
          video_id?: string
          watermark_config?: Json | null
          watermark_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "watermark_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "watermark_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Views: {
      active_signed_urls: {
        Row: {
          content_id: string | null
          content_type: string | null
          expires_at: string | null
          ip_address: unknown
          time_remaining: string | null
          token: string | null
          user_id: string | null
        }
        Insert: {
          content_id?: string | null
          content_type?: string | null
          expires_at?: string | null
          ip_address?: unknown
          time_remaining?: never
          token?: string | null
          user_id?: string | null
        }
        Update: {
          content_id?: string | null
          content_type?: string | null
          expires_at?: string | null
          ip_address?: unknown
          time_remaining?: never
          token?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signed_url_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "signed_url_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_list_view: {
        Row: {
          admin_since: string | null
          email: string | null
          first_name: string | null
          id: string | null
          last_name: string | null
          last_sign_in_at: string | null
          role: string | null
          updated_at: string | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      all_time_leaderboard: {
        Row: {
          avatar_url: string | null
          badges_count: number | null
          display_name: string | null
          level: number | null
          rank: number | null
          score: number | null
          student_id: string | null
          total_points: number | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          badges_count?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          total_points?: number | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          badges_count?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          total_points?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      all_users_view: {
        Row: {
          academic_level: string | null
          available_resolution: string | null
          browser: string | null
          client_lang: string | null
          color_depth: string | null
          cpu_cores: number | null
          device_memory: number | null
          device_pixel_ratio: number | null
          device_type: string | null
          email: string | null
          first_name: string | null
          gpu_renderer: string | null
          ip_address: string | null
          ip_city: string | null
          ip_isp: string | null
          ip_region: string | null
          is_admin: boolean | null
          is_email_confirmed: boolean | null
          is_protected_super_admin: boolean | null
          last_name: string | null
          last_sign_in_at: string | null
          network_effective_type: string | null
          os: string | null
          phone: string | null
          registered_at: string | null
          screen_resolution: string | null
          timezone: string | null
          user_agent: string | null
          user_id: string | null
          user_role: string | null
        }
        Relationships: []
      }
      content_analytics: {
        Row: {
          clicks_count: number | null
          content_id: string | null
          content_type: string | null
          last_updated: string | null
          unique_views_count: number | null
          views_count: number | null
        }
        Relationships: []
      }
      daily_bandwidth_stats: {
        Row: {
          avg_bytes_per_request: number | null
          content_type: string | null
          date: string | null
          quality: string | null
          request_count: number | null
          total_bytes: number | null
        }
        Relationships: []
      }
      high_risk_students: {
        Row: {
          id: string | null
          last_calculated: string | null
          overall_grade: number | null
          risk_level: string | null
          risk_score: number | null
          strong_topics: Json | null
          student_email: string | null
          student_id: string | null
          student_name: string | null
          teacher_id: string | null
          trend_direction: string | null
          trend_percentage: number | null
          weak_topics: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      monthly_leaderboard: {
        Row: {
          avatar_url: string | null
          badges_count: number | null
          current_streak: number | null
          display_name: string | null
          level: number | null
          rank: number | null
          score: number | null
          student_id: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      public_profiles_safe: {
        Row: {
          academic_level: string | null
          avatar_url: string | null
          display_name: string | null
          id: string | null
          level: number | null
          points: number | null
          username: string | null
        }
        Insert: {
          academic_level?: string | null
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          level?: number | null
          points?: number | null
          username?: string | null
        }
        Update: {
          academic_level?: string | null
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          level?: number | null
          points?: number | null
          username?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      quiz_performance_stats: {
        Row: {
          avg_score: number | null
          avg_time_seconds: number | null
          highest_score: number | null
          lowest_score: number | null
          quiz_id: string | null
          quiz_title: string | null
          subject: string | null
          total_attempts: number | null
          unique_students: number | null
        }
        Relationships: []
      }
      quizzes_with_ratings: {
        Row: {
          anti_cheat_disable_copy: boolean | null
          anti_cheat_tab_switch_limit: number | null
          attempts_allowed: number | null
          avg_rating: number | null
          course_id: string | null
          created_at: string | null
          created_by: string | null
          delete_at: string | null
          department: string | null
          description: string | null
          duration_minutes: number | null
          duration_seconds: number | null
          end_date: string | null
          expires_at: string | null
          grade_id: string | null
          id: string | null
          is_approved: boolean | null
          is_published: boolean | null
          level: string | null
          max_attempts: number | null
          passing_marks: number | null
          passing_score: number | null
          randomize_questions: boolean | null
          results_released: boolean | null
          results_visibility_mode: string | null
          results_visible_at: string | null
          reviews_count: number | null
          secondary_level: string | null
          show_answers: boolean | null
          show_full_answers: boolean | null
          show_score_only: boolean | null
          shuffle_questions: boolean | null
          source_type: string | null
          start_date: string | null
          status: string | null
          subject: string | null
          summary_id: string | null
          title: string | null
          total_marks: number | null
          unit_id: string | null
          unit_name: string | null
          updated_at: string | null
          user_id: string | null
          year: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "quizzes_grade_id_fkey"
            columns: ["grade_id"]
            isOneToOne: false
            referencedRelation: "grades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_summary_id_fkey"
            columns: ["summary_id"]
            isOneToOne: false
            referencedRelation: "summaries_with_ratings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quizzes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      shard_leaderboard: {
        Row: {
          avg_percentage: number | null
          last_activity: string | null
          shard_id: number | null
          total_quizzes: number | null
          user_id: string | null
        }
        Relationships: []
      }
      student_badges_detail: {
        Row: {
          badge_id: string | null
          category: string | null
          color: string | null
          description: string | null
          earned_at: string | null
          icon: string | null
          name: string | null
          notified: boolean | null
          points_reward: number | null
          rarity: string | null
          student_badge_id: string | null
          student_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "student_badges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_badges_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_full_profiles: {
        Row: {
          academic_level: string | null
          created_at: string | null
          email: string | null
          first_name: string | null
          full_name: string | null
          is_banned: boolean | null
          last_name: string | null
          last_sign_in_at: string | null
          parent_phone: string | null
          secondary_level: string | null
          student_phone: string | null
          user_id: string | null
        }
        Relationships: []
      }
      student_notes_summary: {
        Row: {
          chapter_id: string | null
          chapter_name: string | null
          course_id: string | null
          course_name: string | null
          first_timestamp: number | null
          important_notes: number | null
          last_note_date: string | null
          last_timestamp: number | null
          pinned_notes: number | null
          student_id: string | null
          total_notes: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      student_recommendations_enriched: {
        Row: {
          course_id: string | null
          course_name: string | null
          created_at: string | null
          difficulty_level: string | null
          duration: number | null
          id: string | null
          is_helpful: boolean | null
          is_viewed: boolean | null
          match_score: number | null
          reason: string | null
          student_id: string | null
          student_name: string | null
          teacher_id: string | null
          thumbnail_url: string | null
          video_id: string | null
          video_title: string | null
          video_url: string | null
          viewed_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_videos_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["course_id"]
          },
          {
            foreignKeyName: "student_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "course_videos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_recommendations_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_completion_stats"
            referencedColumns: ["video_id"]
          },
        ]
      }
      students_with_last_alert: {
        Row: {
          id: string | null
          last_alert: Json | null
          last_calculated: string | null
          overall_grade: number | null
          risk_level: string | null
          risk_score: number | null
          strong_topics: Json | null
          student_id: string | null
          teacher_id: string | null
          trend_direction: string | null
          trend_percentage: number | null
          weak_topics: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_analytics_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      summaries_with_ratings: {
        Row: {
          avg_rating: number | null
          content: string | null
          contributor_name: string | null
          created_at: string | null
          department: string | null
          id: string | null
          pdf_url: string | null
          reviews_count: number | null
          status: string | null
          subject: string | null
          title: string | null
          updated_at: string | null
          user_id: string | null
          year: string | null
        }
        Relationships: [
          {
            foreignKeyName: "summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "summaries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      suspicious_video_activity: {
        Row: {
          last_access: string | null
          total_accesses: number | null
          unique_ips: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_access_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_access_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      teacher_alerts_summary: {
        Row: {
          critical_unread: number | null
          last_alert_at: string | null
          teacher_id: string | null
          total_alerts: number | null
          unread_count: number | null
          warning_unread: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      teacher_recommendations_stats: {
        Row: {
          avg_match_score: number | null
          helpful_count: number | null
          not_helpful_count: number | null
          pending_count: number | null
          teacher_id: string | null
          total_recommendations: number | null
          view_rate: number | null
          viewed_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "student_recommendations_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      top_bandwidth_consumers: {
        Row: {
          request_count: number | null
          total_bytes: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bandwidth_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "bandwidth_usage_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      unread_alerts_with_student: {
        Row: {
          created_at: string | null
          id: string | null
          is_dismissed: boolean | null
          is_read: boolean | null
          message: string | null
          severity: string | null
          student_avatar: string | null
          student_email: string | null
          student_id: string | null
          student_name: string | null
          suggested_action: string | null
          teacher_id: string | null
          type: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "teacher_alerts_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      video_completion_stats: {
        Row: {
          avg_watch_seconds: number | null
          completed_views: number | null
          completion_percentage: number | null
          course_id: string | null
          course_title: string | null
          total_views: number | null
          video_id: string | null
          video_title: string | null
        }
        Relationships: []
      }
      video_notes_with_reactions: {
        Row: {
          chapter_id: string | null
          chapter_name: string | null
          color_tag: string | null
          course_id: string | null
          course_name: string | null
          created_at: string | null
          helpful_count: number | null
          id: string | null
          insightful_count: number | null
          is_important: boolean | null
          is_pinned: boolean | null
          is_public: boolean | null
          likes_count: number | null
          note_text: string | null
          note_title: string | null
          student_id: string | null
          timestamp_formatted: string | null
          timestamp_seconds: number | null
          updated_at: string | null
          video_id: string | null
          video_title: string | null
          viewed_count: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "video_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      weekly_leaderboard: {
        Row: {
          avatar_url: string | null
          badges_count: number | null
          current_streak: number | null
          display_name: string | null
          level: number | null
          rank: number | null
          score: number | null
          student_id: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          badges_count?: number | null
          current_streak?: number | null
          display_name?: string | null
          level?: number | null
          rank?: number | null
          score?: number | null
          student_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "all_users_view"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "leaderboard_cache_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "student_full_profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Functions: {
      accept_admin_invitation: {
        Args: { p_token: string; p_user_id: string }
        Returns: Json
      }
      add_admin_by_super_admin: {
        Args: { p_email: string; p_role?: string }
        Returns: Json
      }
      add_video_note: {
        Args: {
          p_chapter_id: string
          p_chapter_name: string
          p_color_tag: string
          p_course_id: string
          p_course_name: string
          p_note_text: string
          p_note_title: string
          p_student_id: string
          p_timestamp_seconds: number
          p_video_id: string
          p_video_title: string
        }
        Returns: string
      }
      add_video_note__internal: {
        Args: {
          p_chapter_id: string
          p_chapter_name: string
          p_color_tag?: string
          p_course_id: string
          p_course_name: string
          p_note_text: string
          p_note_title?: string
          p_student_id: string
          p_timestamp_seconds: number
          p_video_id: string
          p_video_title: string
        }
        Returns: string
      }
      admin_append_profile_certificate: {
        Args: {
          p_issued_at?: string
          p_quiz_id: string
          p_quiz_title: string
          p_rank: number
          p_score: number
          p_student_id: string
        }
        Returns: Json
      }
      admin_archive_all_lifted_bans: { Args: never; Returns: number }
      admin_archive_student_bans: {
        Args: { p_ban_ids: string[] }
        Returns: number
      }
      admin_ban_student: {
        Args: {
          p_ban_type?: string
          p_duration_days?: number
          p_reason: string
          p_student_id: string
        }
        Returns: Json
      }
      admin_enroll_student: {
        Args: { p_course_id: string; p_student_id: string }
        Returns: Json
      }
      admin_lift_ban: {
        Args: { p_admin_id: string; p_ban_id: string; p_is_engineer?: boolean }
        Returns: {
          message: string
          success: boolean
        }[]
      }
      admin_publish_secret_room_quiz: {
        Args: {
          p_correct_answer: string
          p_grade: string
          p_options: Json
          p_points: number
          p_question: string
          p_title?: string
        }
        Returns: Json
      }
      admin_quiz_attempt_review: {
        Args: { p_attempt_id: string }
        Returns: Json
      }
      admin_student_overview: { Args: { p_student_id: string }; Returns: Json }
      admin_student_progress: { Args: { p_student_id: string }; Returns: Json }
      admin_student_search: {
        Args: {
          p_course_id?: string
          p_dir?: string
          p_inactive_days?: number
          p_level?: string
          p_page?: number
          p_page_size?: number
          p_search?: string
          p_sort?: string
          p_status?: string
        }
        Returns: Json
      }
      admin_unban_student: { Args: { p_student_id: string }; Returns: Json }
      admin_unenroll_student: {
        Args: { p_course_id: string; p_student_id: string }
        Returns: Json
      }
      analyze_login_attempt: {
        Args: {
          p_device_fingerprint: string
          p_device_info?: Json
          p_email: string
          p_ip_address: unknown
          p_user_agent?: string
          p_user_id: string
        }
        Returns: Json
      }
      assign_user_role: {
        Args: { p_role: string; p_user_id: string }
        Returns: Json
      }
      aura_admin_analytics: { Args: never; Returns: Json }
      aura_admin_get_lesson: { Args: { p_lesson_id: string }; Returns: Json }
      aura_admin_get_settings: { Args: never; Returns: Json }
      aura_admin_is_editor: { Args: never; Returns: boolean }
      aura_admin_lift_pause: { Args: { p_user_id: string }; Returns: Json }
      aura_admin_list_flags: {
        Args: { p_limit?: number; p_type?: string }
        Returns: {
          created_at: string
          details: Json
          flag_type: string
          id: string
          reviewed: boolean
          session_id: string
          user_short: string
        }[]
      }
      aura_admin_list_lessons: {
        Args: never
        Returns: {
          badge_id: string
          badge_name: string
          id: string
          is_approved: boolean
          level: string
          sessions_count: number
          title: string
          verdicts_count: number
        }[]
      }
      aura_admin_list_pauses: {
        Args: never
        Returns: {
          created_at: string
          paused_until: string
          reason: string
          user_short: string
        }[]
      }
      aura_admin_list_sessions: {
        Args: { p_limit?: number }
        Returns: {
          badge_awarded: boolean
          created_at: string
          lesson_title: string
          overall: number
          round_count: number
          session_id: string
          status: string
          user_short: string
        }[]
      }
      aura_admin_review_flag: { Args: { p_flag_id: string }; Returns: Json }
      aura_admin_set_lesson_approved: {
        Args: {
          p_approved: boolean
          p_lesson_id: string
          p_teacher_reviewed?: boolean
        }
        Returns: Json
      }
      aura_admin_set_settings: {
        Args: {
          p_enabled: boolean
          p_global_daily_ai_calls_cap: number
          p_voice_enabled: boolean
        }
        Returns: Json
      }
      aura_admin_usage: { Args: never; Returns: Json }
      aura_finalize_verdict: {
        Args: {
          p_badge_awarded: boolean
          p_feedback: Json
          p_overall: number
          p_scores: Json
          p_session_id: string
          p_unresolved_critical: Json
          p_user_id: string
        }
        Returns: Json
      }
      aura_list_lessons: {
        Args: never
        Returns: {
          id: string
          is_draft: boolean
          level: string
          title: string
        }[]
      }
      authenticate_user: {
        Args: { email: string; password: string }
        Returns: string
      }
      auto_grade_quiz_attempt: {
        Args: { attempt_id_param: string }
        Returns: Json
      }
      ban_student: {
        Args: {
          ban_reason: string
          duration_days: number
          is_permanent: boolean
          target_user: string
        }
        Returns: Json
      }
      ban_student_for_sharing: {
        Args: {
          p_attempted_code: string
          p_device_fingerprint?: string
          p_ip_address?: string
          p_lecture_id: string
          p_student_id: string
          p_victim_student_id: string
        }
        Returns: boolean
      }
      batch_academic_year_promotion: { Args: never; Returns: Json }
      batch_generate_course_access_codes: {
        Args: { p_count?: number; p_course_id: string }
        Returns: Json
      }
      calculate_risk_score: {
        Args: {
          p_days_inactive: number
          p_grade_trend: number
          p_incomplete_rate: number
          p_quiz_failure_rate: number
        }
        Returns: number
      }
      can_manage_table: {
        Args: { table_name: string; user_uuid: string }
        Returns: boolean
      }
      check_admin_session_timeout: {
        Args: { p_session_token: string }
        Returns: Json
      }
      check_and_award_badges: {
        Args: { p_student_id: string }
        Returns: {
          badge_id: string
          badge_name: string
          is_new: boolean
        }[]
      }
      check_api_rate_limit:
        | { Args: { client_ip: string; endpoint: string }; Returns: boolean }
        | {
            Args: {
              p_block_minutes?: number
              p_endpoint: string
              p_identifier: string
              p_max_attempts?: number
              p_window_seconds?: number
            }
            Returns: Json
          }
      check_auraai_access: { Args: { p_user_id: string }; Returns: Json }
      check_content_access: {
        Args: {
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_user_id: string
        }
        Returns: Json
      }
      check_delivery_policy: {
        Args: {
          p_content_id: string
          p_content_type: string
          p_user_country?: string
        }
        Returns: {
          allowed: boolean
          download_allowed: boolean
          reason: string
          require_signed_url: boolean
          require_watermark: boolean
        }[]
      }
      check_guardian_number_exists: {
        Args: { p_guardian_number: string }
        Returns: boolean
      }
      check_is_admin: { Args: never; Returns: boolean }
      check_lecture_access: {
        Args: { p_lecture_id: string; p_student_id: string }
        Returns: {
          code_used: string
          has_access: boolean
          requires_code: boolean
        }[]
      }
      check_lecture_code_id_exists: {
        Args: { p_lecture_code_id: string }
        Returns: boolean
      }
      check_rate_limit_database: {
        Args: {
          p_endpoint?: string
          p_ip_address?: unknown
          p_max_requests?: number
          p_user_id?: string
          p_window_seconds?: number
        }
        Returns: Json
      }
      check_secret_room_access: { Args: never; Returns: boolean }
      check_session_valid: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      check_session_valid__internal: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: boolean
      }
      check_sql_injection: { Args: { p_input: string }; Returns: boolean }
      check_student_ban_status: {
        Args: { p_student_id: string }
        Returns: {
          ban_expires_at: string
          ban_reason: string
          ban_type: string
          can_access_course: boolean
          days_remaining: number
          is_banned: boolean
          requires_admin_intervention: boolean
        }[]
      }
      check_student_number_exists: {
        Args: { p_student_number: string }
        Returns: boolean
      }
      check_user_access: {
        Args: { unit_id_param: string; user_id_param: string }
        Returns: boolean
      }
      check_user_permission: {
        Args: { required_feature: string }
        Returns: boolean
      }
      check_xss_attempt: { Args: { p_input: string }; Returns: boolean }
      cleanup_expired_admin_sessions: { Args: never; Returns: number }
      cleanup_expired_rate_limits: { Args: never; Returns: undefined }
      cleanup_expired_tokens: { Args: never; Returns: undefined }
      cleanup_old_alerts: { Args: { p_days_to_keep?: number }; Returns: number }
      cleanup_old_notifications: { Args: { p_days?: number }; Returns: number }
      cleanup_old_rate_limits: { Args: never; Returns: number }
      clear_student_device_lock: {
        Args: { p_student_id: string }
        Returns: Json
      }
      confirm_admin_action: {
        Args: {
          p_action_type: string
          p_admin_id: string
          p_target_id?: string
          p_target_type?: string
          p_totp_code: string
        }
        Returns: Json
      }
      consume_captcha_nonce: {
        Args: { p_max_age_seconds?: number; p_nonce: string }
        Returns: boolean
      }
      consume_desktop_auth_code: {
        Args: { p_code: string; p_code_challenge: string }
        Returns: Json
      }
      create_admin_invitation: {
        Args: {
          p_custom_permissions?: Json
          p_email: string
          p_invited_by?: string
          p_notes?: string
          p_role?: string
        }
        Returns: Json
      }
      create_admin_session: {
        Args: {
          p_admin_id: string
          p_ip_address?: unknown
          p_session_token: string
          p_timeout_minutes?: number
          p_user_agent?: string
        }
        Returns: string
      }
      create_grade_drop_alert: {
        Args: { p_quiz_id?: string; p_student_id: string; p_teacher_id: string }
        Returns: string
      }
      create_guardian_if_not_exists: {
        Args: { p_full_name?: string; p_guardian_number: string }
        Returns: string
      }
      create_inactivity_alert: {
        Args: {
          p_days_threshold?: number
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_notification: {
        Args: {
          p_action_type?: string
          p_action_url?: string
          p_icon_type?: string
          p_image_url?: string
          p_message: string
          p_priority?: string
          p_related_content_id?: string
          p_related_content_title?: string
          p_related_content_type?: string
          p_sender_id?: string
          p_sender_name?: string
          p_title: string
          p_type: string
          p_user_id: string
        }
        Returns: string
      }
      create_parent_report_link: {
        Args: {
          p_force?: boolean
          p_label?: string
          p_student_id: string
          p_ttl_days?: number
        }
        Returns: Json
      }
      create_risk_alert: {
        Args: {
          p_previous_risk_level?: string
          p_student_id: string
          p_teacher_id: string
        }
        Returns: string
      }
      create_student_profile: {
        Args: {
          p_academic_level?: string
          p_department?: string
          p_first_name: string
          p_guardian_number: string
          p_last_name: string
          p_student_number: string
          p_user_id: string
        }
        Returns: string
      }
      create_teacher_alert: {
        Args: {
          p_message: string
          p_metadata?: Json
          p_severity: string
          p_student_id: string
          p_suggested_action?: string
          p_teacher_id: string
          p_type: string
        }
        Returns: string
      }
      decrypt_sensitive_data: {
        Args: { p_ciphertext: string; p_key?: string }
        Returns: string
      }
      delete_secret_room_code: { Args: { p_code_id: string }; Returns: Json }
      detect_grade_anomaly: {
        Args: { p_lookback_count?: number; p_student_id: string }
        Returns: {
          confidence: number
          current_grade: number
          is_anomaly: boolean
          mean_grade: number
          std_deviation: number
          trend: string
          z_score: number
        }[]
      }
      disable_2fa: { Args: { p_user_id: string }; Returns: undefined }
      disable_2fa__internal: { Args: { p_user_id: string }; Returns: undefined }
      enable_2fa: {
        Args: { p_user_id: string }
        Returns: {
          backup_codes: string[]
          five_digit_code: string
        }[]
      }
      enable_2fa__internal: {
        Args: { p_user_id: string }
        Returns: {
          backup_codes: string[]
          five_digit_code: string
        }[]
      }
      encrypt_sensitive_data: {
        Args: { p_key?: string; p_plaintext: string }
        Returns: string
      }
      end_watermark_session: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      enforce_critical_action_security: {
        Args: {
          p_action: string
          p_fingerprint_hash: string
          p_totp_code: string
          p_user_id: string
        }
        Returns: Json
      }
      enforce_critical_action_security__internal: {
        Args: {
          p_action: string
          p_fingerprint_hash?: string
          p_totp_code?: string
          p_user_id: string
        }
        Returns: Json
      }
      enforce_single_device_login: {
        Args: {
          p_device_fingerprint: string
          p_device_info: Json
          p_session_id: string
          p_user_id: string
        }
        Returns: Json
      }
      enforce_single_device_login__internal: {
        Args: {
          p_device_fingerprint: string
          p_device_info?: Json
          p_session_id: string
          p_user_id: string
        }
        Returns: Json
      }
      find_glossary_terms_in_content: {
        Args: { content_text: string }
        Returns: {
          end_pos: number
          start_pos: number
          term: string
          term_id: string
        }[]
      }
      flush_student_sessions: { Args: { p_student_id: string }; Returns: Json }
      generate_5digit_code: { Args: never; Returns: string }
      generate_access_code: { Args: { p_prefix?: string }; Returns: string }
      generate_access_codes_batch: {
        Args: {
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_expiry_days?: number
          p_max_uses?: number
          p_notes?: string
          p_student_emails: string[]
          p_unit_id: string
        }
        Returns: {
          code: string
          code_id: string
          student_email: string
          student_name: string
        }[]
      }
      generate_admin_totp_secret: {
        Args: { p_admin_id: string }
        Returns: string
      }
      generate_course_access_code: {
        Args: { p_course_id: string }
        Returns: string
      }
      generate_course_access_codes_batch: {
        Args: {
          p_course_id: string
          p_expires_at?: string
          p_quantity?: number
        }
        Returns: Json
      }
      generate_lecture_codes: {
        Args: { p_created_by: string; p_lecture_id: string }
        Returns: {
          student_id: string
          student_name: string
          unique_code: string
        }[]
      }
      generate_lecture_codes_by_custom_id: {
        Args: { p_created_by: string; p_lecture_code_id: string }
        Returns: {
          student_id: string
          student_name: string
          unique_code: string
        }[]
      }
      generate_new_2fa_code: { Args: { p_user_id: string }; Returns: string }
      generate_new_2fa_code__internal: {
        Args: { p_user_id: string }
        Returns: string
      }
      generate_quiz_signature: {
        Args: { p_quiz_id: string; p_session_id: string; p_timestamp: number }
        Returns: string
      }
      generate_secret_room_code: {
        Args: { p_prefix?: string }
        Returns: string
      }
      generate_secret_room_codes_batch: {
        Args: {
          p_expiry_days?: number
          p_max_uses?: number
          p_notes?: string
          p_room_description?: string
          p_room_title?: string
          p_student_emails: string[]
        }
        Returns: {
          code: string
          code_id: string
          student_email: string
          student_name: string
        }[]
      }
      generate_signed_token: { Args: never; Returns: string }
      generate_totp_code: {
        Args: { p_secret: string; p_time_step?: number }
        Returns: string
      }
      generate_unique_code: { Args: never; Returns: string }
      get_admin_analytics_summary: {
        Args: never
        Returns: {
          recent_activity: Json
          top_content_types: Json
          total_clicks: number
          total_messages: number
          total_users: number
          total_views: number
        }[]
      }
      get_admin_role: { Args: { user_uuid: string }; Returns: string }
      get_admin_students_directory: {
        Args: never
        Returns: {
          academic_level: string
          created_at: string
          email: string
          full_name: string
          id: string
        }[]
      }
      get_admin_user_ids: { Args: never; Returns: string[] }
      get_all_banned_students: {
        Args: never
        Returns: {
          ban_expires_at: string
          ban_reason: string
          ban_type: string
          banned_at: string
          email: string
          full_name: string
          is_active: boolean
          is_permanent: boolean
          student_id: string
          student_phone: string
          time_remaining: string
        }[]
      }
      get_all_courses_progress: {
        Args: never
        Returns: {
          avg_completion_rate: number
          course_id: string
          course_title: string
          total_students: number
          total_video_views: number
          total_videos: number
        }[]
      }
      get_all_students_for_selection: {
        Args: never
        Returns: {
          created_at: string
          display_name: string
          email: string
          full_name: string
          has_secret_access: boolean
          id: string
        }[]
      }
      get_banned_users_list: {
        Args: never
        Returns: {
          ban_expires_at: string
          ban_reason: string
          ban_type: string
          banned_at: string
          display_name: string
          email: string
          user_id: string
        }[]
      }
      get_course_access_codes: { Args: { p_course_id: string }; Returns: Json }
      get_course_video_stats: {
        Args: { p_course_id: string }
        Returns: {
          avg_watch_time: number
          completed_count: number
          completion_rate: number
          total_views: number
          video_id: string
          video_title: string
        }[]
      }
      get_daily_user_activity: {
        Args: { p_date?: string }
        Returns: {
          activity_type: string
          total_count: number
          unique_users: number
        }[]
      }
      get_decrypted_note: {
        Args: { p_admin_id: string; p_note_id: string }
        Returns: string
      }
      get_financial_dashboard_stats: {
        Args: never
        Returns: {
          monthly_revenue: number
          total_revenue: number
          total_transactions: number
        }[]
      }
      get_glossary_term_with_examples: {
        Args: { term_id: string }
        Returns: Json
      }
      get_lecture_codes_admin: {
        Args: { p_lecture_id: string }
        Returns: {
          created_at: string
          is_used: boolean
          student_email: string
          student_id: string
          student_name: string
          unique_code: string
          used_at: string
        }[]
      }
      get_lecture_codes_by_custom_id: {
        Args: { p_lecture_code_id: string }
        Returns: {
          created_at: string
          is_used: boolean
          student_email: string
          student_id: string
          student_name: string
          unique_code: string
          used_at: string
        }[]
      }
      get_monthly_leaderboard: {
        Args: { p_academic_stage: string }
        Returns: {
          avatar_url: string
          average_score: number
          display_name: string
          quizzes_completed: number
          rank: number
          student_id: string
        }[]
      }
      get_my_profile: {
        Args: never
        Returns: {
          academic_level: string | null
          academic_system: string
          academic_year: string | null
          active_device_id: string | null
          avatar_url: string | null
          certificates: Json
          created_at: string | null
          device_count: number | null
          display_name: string | null
          email: string | null
          full_name: string | null
          id: string
          is_banned: boolean | null
          level: number | null
          phone: string | null
          points: number | null
          role: string | null
          streak_days: number | null
          updated_at: string | null
          username: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_notes_at_timestamp: {
        Args: {
          p_timestamp: number
          p_video_id: string
          p_window_seconds?: number
        }
        Returns: {
          id: string
          note_text: string
          seconds_diff: number
          student_id: string
          timestamp_formatted: string
          timestamp_seconds: number
        }[]
      }
      get_parent_report: { Args: { p_token: string }; Returns: Json }
      get_platform_analytics: { Args: never; Returns: Json }
      get_platform_summary: {
        Args: never
        Returns: {
          pending_appeals: number
          pending_summaries: number
          today_active_users: number
          today_new_users: number
          total_admins: number
          total_courses: number
          total_quizzes: number
          total_summaries: number
          total_super_admins: number
          total_users: number
        }[]
      }
      get_public_student_count: { Args: never; Returns: number }
      get_quiz_detailed_results: {
        Args: { p_quiz_id: string }
        Returns: {
          attempt_id: string
          completed_at: string
          correct_answers: number
          percentage_score: number
          score: number
          time_taken_seconds: number
          total_questions: number
          user_email: string
          user_id: string
          user_name: string
          wrong_answers: number
        }[]
      }
      get_recent_admin_actions: {
        Args: { p_admin_id?: string; p_limit?: number }
        Returns: {
          action_description: string
          action_type: string
          admin_email: string
          changes_summary: string
          created_at: string
          id: string
          ip_address: unknown
          target_identifier: string
          target_type: string
        }[]
      }
      get_recent_audit_entries: {
        Args: { p_limit?: number; p_table_name?: string }
        Returns: {
          action: string
          created_at: string
          id: string
          record_id: string
          table_name: string
          user_id: string
        }[]
      }
      get_record_audit_log: {
        Args: { p_limit?: number; p_record_id: string; p_table_name: string }
        Returns: {
          action: string
          created_at: string
          data_after: Json
          data_before: Json
          id: string
          user_id: string
        }[]
      }
      get_risk_level: { Args: { p_score: number }; Returns: string }
      get_secret_room_password: {
        Args: never
        Returns: {
          password: string
        }[]
      }
      get_security_alerts: {
        Args: {
          p_alert_type?: string
          p_limit?: number
          p_offset?: number
          p_resolved?: boolean
          p_severity?: string
        }
        Returns: {
          alert_type: string
          created_at: string
          description: string
          details: Json
          device_info: Json
          id: string
          ip_address: unknown
          is_resolved: boolean
          resolution_notes: string
          resolved_at: string
          resolved_by: string
          severity: string
          title: string
          user_email: string
          user_id: string
          user_name: string
        }[]
      }
      get_security_stats: { Args: { p_days?: number }; Returns: Json }
      get_shard_for_email: { Args: { user_email: string }; Returns: number }
      get_student_course_remaining: {
        Args: { p_course_id: string; p_student_id: string }
        Returns: {
          completed_lectures: number
          course_title: string
          progress_percentage: number
          remaining_lectures: number
          total_lectures: number
        }[]
      }
      get_student_glossary_history: {
        Args: {
          favorites_only?: boolean
          max_results?: number
          p_student_id: string
        }
        Returns: {
          definition: string
          is_favorite: boolean
          last_viewed_at: string
          notes: string
          phonetic_spelling: string
          term: string
          term_id: string
          viewed_count: number
        }[]
      }
      get_student_note_stats: { Args: { p_student_id: string }; Returns: Json }
      get_student_notes: {
        Args: {
          p_chapter_id?: string
          p_course_id?: string
          p_limit?: number
          p_student_id: string
        }
        Returns: {
          chapter_id: string
          chapter_name: string
          color_tag: string
          course_id: string
          course_name: string
          created_at: string
          id: string
          is_important: boolean
          is_pinned: boolean
          is_public: boolean
          note_text: string
          note_title: string
          tags: string[]
          timestamp_formatted: string
          timestamp_seconds: number
          video_id: string
          video_title: string
        }[]
      }
      get_student_rank_info: {
        Args: { p_student_id: string }
        Returns: {
          all_time_rank: number
          all_time_score: number
          monthly_rank: number
          monthly_score: number
          top_percentage: number
          weekly_rank: number
          weekly_score: number
        }[]
      }
      get_student_session_count: {
        Args: { p_student_id: string }
        Returns: Json
      }
      get_student_violations_summary: {
        Args: { p_student_id: string }
        Returns: {
          account_switches_24h: number
          active_bans: number
          can_access: boolean
          device_switches_24h: number
          requires_admin: boolean
          total_bans: number
          wrong_code_attempts_1h: number
        }[]
      }
      get_system_setting: { Args: { p_key: string }; Returns: Json }
      get_target_audit_trail: {
        Args: { p_limit?: number; p_target_id: string; p_target_type: string }
        Returns: {
          action_description: string
          action_type: string
          admin_email: string
          changes_summary: string
          confirmation_text: string
          created_at: string
          id: string
          ip_address: unknown
        }[]
      }
      get_teacher_stats: { Args: never; Returns: Json }
      get_unread_notification_count: {
        Args: { p_user_id?: string }
        Returns: number
      }
      get_user_initial_data: { Args: { p_user_id: string }; Returns: Json }
      get_user_results_across_shards: {
        Args: { p_quiz_id?: string; p_user_id: string }
        Returns: {
          completed_at: string
          id: string
          max_score: number
          quiz_id: string
          score: number
        }[]
      }
      get_user_watermark: {
        Args: { p_user_id: string; p_video_id: string }
        Returns: string
      }
      get_video_engagement_report: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_videos_with_lecture_codes: {
        Args: never
        Returns: {
          course_id: string
          course_title: string
          created_at: string
          id: string
          lecture_code_id: string
          secondary_level: string
          title: string
          unit_name: string
        }[]
      }
      get_violation_statistics: {
        Args: never
        Returns: {
          active_bans: number
          total_violations: number
          violations_this_week: number
          violations_today: number
        }[]
      }
      grant_student_course_access: {
        Args: { p_student_id: string }
        Returns: Json
      }
      has_admin_permission: {
        Args: { permission: string; user_uuid: string }
        Returns: boolean
      }
      has_course_access: { Args: { p_course_id: string }; Returns: boolean }
      hash_5digit_code: { Args: { code: string }; Returns: string }
      increment_rate_limit: {
        Args: { p_key: string; p_max?: number }
        Returns: number
      }
      invalidate_admin_session: {
        Args: { p_session_token: string }
        Returns: boolean
      }
      is_2fa_verification_needed: {
        Args: { p_device_fingerprint: string; p_user_id: string }
        Returns: boolean
      }
      is_2fa_verification_needed__internal: {
        Args: { p_device_fingerprint?: string; p_user_id: string }
        Returns: boolean
      }
      is_admin: { Args: { user_uuid: string }; Returns: boolean }
      is_ai_user_banned: {
        Args: { p_user_id: string }
        Returns: {
          ban_end_at: string
          ban_reason: string
          ban_type: string
          is_banned: boolean
          time_remaining_minutes: number
        }[]
      }
      is_course_instructor: { Args: { p_course_id: string }; Returns: boolean }
      is_encrypted: { Args: { p_data: string }; Returns: boolean }
      is_instructor_of_student: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      is_student_banned: {
        Args: { p_student_id: string }
        Returns: {
          ban_reason: string
          banned_until: string
          days_remaining: number
          is_banned: boolean
        }[]
      }
      is_super_admin: { Args: { user_uuid: string }; Returns: boolean }
      is_user_banned: { Args: { uid: string }; Returns: boolean }
      lift_ban: { Args: { ban_id: string }; Returns: Json }
      log_admin_action: {
        Args: {
          p_action_description: string
          p_action_type: string
          p_admin_email: string
          p_admin_id: string
          p_changes_summary?: string
          p_confirmation_text?: string
          p_ip_address?: unknown
          p_new_state?: Json
          p_previous_state?: Json
          p_session_id?: string
          p_target_id?: string
          p_target_identifier?: string
          p_target_type: string
          p_user_agent?: string
        }
        Returns: string
      }
      log_shard_health: {
        Args: {
          p_active_connections: number
          p_latency_ms: number
          p_shard_id: number
        }
        Returns: undefined
      }
      log_super_admin_action: {
        Args: {
          p_action: string
          p_entity_id: string
          p_entity_type: string
          p_new_data?: Json
          p_old_data?: Json
        }
        Returns: undefined
      }
      logout_device: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: Json
      }
      logout_device__internal: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: Json
      }
      mark_all_notifications_read: { Args: never; Returns: number }
      mark_notification_read: {
        Args: { p_notification_id: string }
        Returns: boolean
      }
      migrate_user_to_shard: {
        Args: { p_target_shard_id: number; p_user_id: string }
        Returns: undefined
      }
      notify_all_active_students: {
        Args: {
          p_action_url?: string
          p_message: string
          p_priority?: string
          p_related_content_title?: string
          p_sender_id?: string
          p_sender_name?: string
          p_title: string
          p_type: string
        }
        Returns: number
      }
      process_all_student_alerts: {
        Args: { p_teacher_id?: string }
        Returns: {
          alert_id: string
          alert_type: string
          created: boolean
          student_id: string
        }[]
      }
      professional_signin: {
        Args: { email: string; ip_address: string; password: string }
        Returns: string
      }
      profile_ids_exist: { Args: { p_ids: string[] }; Returns: string[] }
      purge_old_audit_logs: {
        Args: { p_retention_days?: number }
        Returns: number
      }
      randomize_filename: {
        Args: { p_original_name: string; p_prefix?: string }
        Returns: string
      }
      record_glossary_search: {
        Args: { p_student_id: string; p_term_id: string }
        Returns: undefined
      }
      record_glossary_search__internal: {
        Args: { p_student_id: string; p_term_id: string }
        Returns: undefined
      }
      record_login_attempt: {
        Args: {
          p_attempt_type?: string
          p_device_fingerprint: string
          p_device_info?: Json
          p_email: string
          p_failure_reason?: string
          p_ip_address: unknown
          p_user_agent?: string
          p_user_id: string
        }
        Returns: Json
      }
      record_watermark_session: {
        Args: {
          p_course_id?: string
          p_device_fingerprint?: string
          p_ip_address?: unknown
          p_user_id: string
          p_video_id: string
          p_watermark_config?: Json
          p_watermark_text?: string
        }
        Returns: string
      }
      redeem_course_access_code:
        | { Args: { p_code: string; p_course_id: string }; Returns: Json }
        | {
            Args: {
              p_code: string
              p_course_id: string
              p_device_id?: string
              p_email?: string
            }
            Returns: Json
          }
      refresh_shard_leaderboard: { Args: never; Returns: undefined }
      regenerate_codes_on_content_change: {
        Args: {
          p_content_type: string
          p_new_content_id: string
          p_old_content_id: string
        }
        Returns: number
      }
      register_device_fingerprint: {
        Args: {
          p_device_info: Json
          p_fingerprint_hash: string
          p_ip_address: unknown
          p_user_id: string
        }
        Returns: Json
      }
      register_device_fingerprint__internal: {
        Args: {
          p_device_info?: Json
          p_fingerprint_hash: string
          p_ip_address?: unknown
          p_user_id: string
        }
        Returns: Json
      }
      register_student: {
        Args: { email: string; password: string }
        Returns: undefined
      }
      remove_admin_by_super_admin: {
        Args: { p_user_id: string }
        Returns: Json
      }
      remove_user_role: { Args: { p_user_id: string }; Returns: Json }
      request_admin_action_verification: {
        Args: {
          p_action_type: string
          p_admin_id: string
          p_target_id?: string
          p_target_type?: string
        }
        Returns: Json
      }
      reset_student_quiz_attempts: {
        Args: { p_student_id: string }
        Returns: Json
      }
      resolve_security_alert: {
        Args: { p_alert_id: string; p_resolution_notes?: string }
        Returns: boolean
      }
      review_payment_request: {
        Args: { p_new_status: string; p_note?: string; p_request_id: string }
        Returns: Json
      }
      revoke_device_trust: {
        Args: { p_fingerprint_id: string; p_user_id: string }
        Returns: boolean
      }
      revoke_device_trust__internal: {
        Args: { p_fingerprint_id?: string; p_user_id: string }
        Returns: boolean
      }
      revoke_parent_report_link: { Args: { p_link_id: string }; Returns: Json }
      sanitize_input: { Args: { p_input: string }; Returns: Json }
      save_quiz_progress: {
        Args: {
          p_answers: Json
          p_current_question: number
          p_marked_questions: number[]
          p_quiz_id: string
          p_user_id: string
        }
        Returns: string
      }
      save_quiz_progress__internal: {
        Args: {
          p_answers: Json
          p_current_question: number
          p_marked_questions: number[]
          p_quiz_id: string
          p_user_id: string
        }
        Returns: string
      }
      search_glossary_terms: {
        Args: {
          category_filter?: string
          difficulty_filter?: string
          max_results?: number
          search_query: string
        }
        Returns: {
          audio_url: string
          category: string
          definition: string
          difficulty_level: string
          id: string
          part_of_speech: string
          phonetic_spelling: string
          rank: number
          term: string
        }[]
      }
      search_users_by_email: {
        Args: { p_search_query: string }
        Returns: {
          email: string
          first_name: string
          is_admin: boolean
          last_name: string
          last_sign_in_at: string
          registered_at: string
          user_id: string
          user_role: string
        }[]
      }
      search_video_notes: {
        Args: { p_limit?: number; p_search_query: string; p_student_id: string }
        Returns: {
          color_tag: string
          id: string
          note_text: string
          note_title: string
          rank: number
          timestamp_formatted: string
          timestamp_seconds: number
          video_id: string
          video_title: string
        }[]
      }
      send_bulk_notification: {
        Args: {
          p_action_url?: string
          p_message: string
          p_priority?: string
          p_related_content_title?: string
          p_sender_id?: string
          p_sender_name?: string
          p_title: string
          p_type: string
          p_user_ids: string[]
        }
        Returns: number
      }
      set_secret_room_password: {
        Args: { p_password: string }
        Returns: undefined
      }
      show_limit: { Args: never; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
      store_encrypted_note: {
        Args: {
          p_admin_id: string
          p_note: string
          p_target_id: string
          p_target_type: string
        }
        Returns: string
      }
      student_has_secret_room_access:
        | {
            Args: never
            Returns: {
              code: string
              code_id: string
              has_access: boolean
              is_new_code: boolean
              remaining_uses: number
              room_description: string
              room_title: string
            }[]
          }
        | {
            Args: { p_user_email?: string }
            Returns: {
              code: string
              code_id: string
              has_access: boolean
              is_new_code: boolean
              remaining_uses: number
              room_description: string
              room_title: string
            }[]
          }
      submit_quiz_attempt: {
        Args: {
          p_answers: Json
          p_attempt_id?: string
          p_cheat_violations?: number
          p_finished_at?: string
          p_quiz_id: string
          p_started_at?: string
          p_time_taken_seconds?: number
        }
        Returns: Json
      }
      submit_secret_room_quiz: {
        Args: { p_content_id: string; p_selected_option: string }
        Returns: Json
      }
      test_registration: {
        Args: never
        Returns: {
          message: string
          status: string
        }[]
      }
      toggle_note_important: {
        Args: { p_note_id: string; p_student_id: string }
        Returns: boolean
      }
      toggle_note_important__internal: {
        Args: { p_note_id: string; p_student_id: string }
        Returns: boolean
      }
      toggle_note_pin: {
        Args: { p_note_id: string; p_student_id: string }
        Returns: boolean
      }
      toggle_note_pin__internal: {
        Args: { p_note_id: string; p_student_id: string }
        Returns: boolean
      }
      track_device_and_check_switch: {
        Args: {
          p_device_fingerprint: string
          p_ip_address?: string
          p_student_id: string
        }
        Returns: {
          ban_message: string
          is_allowed: boolean
          is_banned: boolean
          should_logout: boolean
          switch_count: number
        }[]
      }
      track_device_and_check_switch__internal: {
        Args: {
          p_device_fingerprint: string
          p_ip_address?: string
          p_student_id: string
        }
        Returns: {
          ban_message: string
          is_allowed: boolean
          is_banned: boolean
          should_logout: boolean
          switch_count: number
        }[]
      }
      track_logout_and_check_ban: {
        Args: {
          p_device_fingerprint: string
          p_ip_address: string
          p_student_id: string
        }
        Returns: {
          ban_message: string
          is_now_banned: boolean
          logout_count: number
        }[]
      }
      track_logout_and_check_ban__internal: {
        Args: {
          p_device_fingerprint?: string
          p_ip_address?: string
          p_student_id: string
        }
        Returns: {
          ban_message: string
          is_now_banned: boolean
          logout_count: number
        }[]
      }
      trust_device: {
        Args: { p_fingerprint_id: string; p_user_id: string }
        Returns: boolean
      }
      trust_device__internal: {
        Args: { p_fingerprint_id: string; p_user_id: string }
        Returns: boolean
      }
      unban_student: { Args: { p_student_id: string }; Returns: Json }
      update_admin_session_activity: {
        Args: { p_session_token: string; p_timeout_minutes?: number }
        Returns: Json
      }
      update_content_progress: {
        Args: {
          p_completion_percentage: number
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_quiz_score: number
          p_user_id: string
        }
        Returns: Json
      }
      update_content_progress__internal: {
        Args: {
          p_completion_percentage?: number
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_quiz_score?: number
          p_user_id: string
        }
        Returns: Json
      }
      update_leaderboard_cache: { Args: never; Returns: undefined }
      update_lecture_progress: {
        Args: {
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_progress_percentage: number
          p_student_id: string
          p_total_duration?: number
          p_watched_seconds: number
        }
        Returns: undefined
      }
      update_lecture_progress__internal: {
        Args: {
          p_content_id: string
          p_content_type: string
          p_course_id: string
          p_progress_percentage: number
          p_student_id: string
          p_total_duration?: number
          p_watched_seconds: number
        }
        Returns: undefined
      }
      update_platform_stats: { Args: never; Returns: undefined }
      update_student_analytics: {
        Args: { p_student_id: string; p_teacher_id?: string }
        Returns: undefined
      }
      update_teacher_profile: {
        Args: {
          p_bio_ar?: string
          p_bio_en?: string
          p_display_name?: string
          p_experience_years?: number
          p_message_ar?: string
          p_message_en?: string
          p_photo_url?: string
          p_show_stats?: boolean
          p_social_links?: Json
          p_tagline_ar?: string
          p_tagline_en?: string
        }
        Returns: Json
      }
      upsert_system_setting: {
        Args: {
          p_description?: string
          p_key: string
          p_label?: string
          p_value: Json
        }
        Returns: Json
      }
      validate_and_consume_token: {
        Args: { p_ip: unknown; p_token: string }
        Returns: {
          content_id: string
          content_type: string
          reason: string
          user_id: string
          valid: boolean
        }[]
      }
      validate_file_extension: {
        Args: { p_allowed_extensions?: string[]; p_filename: string }
        Returns: boolean
      }
      validate_lecture_code: {
        Args: {
          p_code: string
          p_device_fingerprint?: string
          p_ip_address?: string
          p_lecture_id: string
          p_student_id: string
        }
        Returns: {
          ban_days_remaining: number
          is_banned: boolean
          message: string
          status: string
        }[]
      }
      validate_lecture_code_with_attempts: {
        Args: {
          p_correct_code?: string
          p_device_fingerprint?: string
          p_entered_code: string
          p_ip_address?: string
          p_lecture_id: string
          p_student_id: string
        }
        Returns: {
          attempts_remaining: number
          ban_message: string
          is_banned: boolean
          is_valid: boolean
          requires_admin: boolean
        }[]
      }
      validate_secret_room_access: {
        Args: {
          p_academic_year: string
          p_access_code: string
          p_password: string
        }
        Returns: Json
      }
      verify_5digit_code: {
        Args: {
          p_code: string
          p_device_fingerprint?: string
          p_user_id: string
        }
        Returns: boolean
      }
      verify_5digit_code__internal: {
        Args: {
          p_code: string
          p_device_fingerprint?: string
          p_user_id: string
        }
        Returns: boolean
      }
      verify_access_code: {
        Args: {
          p_code: string
          p_content_id: string
          p_content_type: string
          p_user_email?: string
        }
        Returns: {
          can_access: boolean
          code_id: string
          is_valid: boolean
          reason: string
          remaining_uses: number
          student_name: string
        }[]
      }
      verify_critical_action_confirmation: {
        Args: { p_action_type: string; p_confirmation_text: string }
        Returns: Json
      }
      verify_device_fingerprint: {
        Args: { p_fingerprint_hash: string; p_user_id: string }
        Returns: Json
      }
      verify_password_and_enable_2fa: {
        Args: { p_password: string }
        Returns: Json
      }
      verify_quiz_signature: {
        Args: {
          p_max_age_seconds?: number
          p_quiz_id: string
          p_session_id: string
          p_signature: string
          p_timestamp: number
        }
        Returns: boolean
      }
      verify_reauth_required: {
        Args: { p_action: string; p_user_id: string }
        Returns: Json
      }
      verify_secret_room_code: {
        Args: { p_code: string; p_user_email?: string }
        Returns: {
          can_enter: boolean
          code_id: string
          is_valid: boolean
          reason: string
          remaining_uses: number
          room_description: string
          room_title: string
        }[]
      }
      verify_totp_code: {
        Args: { p_admin_id: string; p_code: string }
        Returns: boolean
      }
      warm_shard_cache: { Args: { p_shard_id: number }; Returns: undefined }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
