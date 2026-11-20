export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      reviews: {
        Row: {
          id: string
          content: string
          user_id: string | null
          summary_id: string | null
          quiz_id: string | null
          course_id: string | null
          rating: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          content: string
          user_id?: string | null
          summary_id?: string | null
          quiz_id?: string | null
          course_id?: string | null
          rating?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          content?: string
          user_id?: string | null
          summary_id?: string | null
          quiz_id?: string | null
          course_id?: string | null
          rating?: number
          created_at?: string
          updated_at?: string
        }
      }
      profiles: {
        Row: {
          id: string
          updated_at: string | null
          created_at: string | null
          username: string | null
          full_name: string | null
          avatar_url: string | null
          email: string | null
          academic_level: string | null
          academic_system: string | null
          website: string | null
        }
        Insert: {
          id: string
          updated_at?: string | null
          created_at?: string | null
          username?: string | null
          full_name?: string | null
          avatar_url?: string | null
          email?: string | null
          academic_level?: string | null
          academic_system?: string | null
          website?: string | null
        }
        Update: {
          id?: string
          updated_at?: string | null
          created_at?: string | null
          username?: string | null
          full_name?: string | null
          avatar_url?: string | null
          email?: string | null
          academic_level?: string | null
          academic_system?: string | null
          website?: string | null
        }
      }
      summaries: {
        Row: {
          id: string
          title: string
          subject: string
          year: string
          department: string
          system: string
          content: string
          pdf_url: string | null
          contributor_name: string | null
          status: string
          user_id: string | null
          created_at: string
          updated_at: string | null
        }
        Insert: {
          id?: string
          title: string
          subject: string
          year: string
          department: string
          system?: string
          content: string
          pdf_url?: string | null
          contributor_name?: string | null
          status?: string
          user_id?: string | null
          created_at?: string
          updated_at?: string | null
        }
        Update: {
          id?: string
          title?: string
          subject?: string
          year?: string
          department?: string
          system?: string
          content?: string
          pdf_url?: string | null
          contributor_name?: string | null
          status?: string
          user_id?: string | null
          created_at?: string
          updated_at?: string | null
        }
      }
      news: {
        Row: {
          id: string
          title: string
          content: string
          type: string
          is_active: boolean
          priority: number
          created_by: string | null
          created_at: string | null
          updated_at: string | null
          subject: string | null
          department: string | null
          year: string | null
          custom_category: string | null
          file_url: string | null
          image_urls: string[] | null
        }
        Insert: {
          id?: string
          title: string
          content: string
          type: string
          is_active?: boolean
          priority: number
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          subject?: string | null
          department?: string | null
          year?: string | null
          custom_category?: string | null
          file_url?: string | null
          image_urls?: string[] | null
        }
        Update: {
          id?: string
          title?: string
          content?: string
          type?: string
          is_active?: boolean
          priority?: number
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          subject?: string | null
          department?: string | null
          year?: string | null
          custom_category?: string | null
          file_url?: string | null
          image_urls?: string[] | null
        }
      }
      appeals: {
        Row: {
          id: string
          content_id: string | null
          content_type: string | null
          reason: string
          description: string | null
          status: string | null
          created_by: string | null
          created_at: string | null
          updated_at: string | null
          content_title: string | null
          reviewed_by: string | null
          appeal_type: string | null
          user_id: string | null
        }
        Insert: {
          id?: string
          content_id?: string | null
          content_type?: string | null
          reason: string
          description?: string | null
          status?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          content_title?: string | null
          reviewed_by?: string | null
          appeal_type?: string | null
          user_id?: string | null
        }
        Update: {
          id?: string
          content_id?: string | null
          content_type?: string | null
          reason?: string
          description?: string | null
          status?: string | null
          created_by?: string | null
          created_at?: string | null
          updated_at?: string | null
          content_title?: string | null
          reviewed_by?: string | null
          appeal_type?: string | null
          user_id?: string | null
        }
      }
      quizzes: {
        Row: {
          id: string
          title: string
          description: string | null
          user_id: string | null
          source_type: string
          summary_id: string | null
          created_at: string
          subject: string | null
          department: string | null
          year: string | null
          secondary_level: string | null
          unit_name: string | null
          grade_id: string | null
          unit_id: string | null
          system: string | null
          status: string
          duration_seconds: number | null
          expires_at: string | null
          delete_at: string | null
          results_visibility_mode: string | null
          results_visible_at: string | null
          results_released: boolean | null
          show_score_only: boolean | null
          show_full_answers: boolean | null
          send_notification_on_release: boolean | null
          anti_cheat_disable_copy: boolean | null
          anti_cheat_tab_switch_limit: number | null
          shuffle_questions: boolean | null
          max_attempts: number | null
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          user_id?: string | null
          source_type?: string
          summary_id?: string | null
          created_at?: string
          subject?: string | null
          department?: string | null
          year?: string | null
          secondary_level?: string | null
          unit_name?: string | null
          grade_id?: string | null
          unit_id?: string | null
          status?: string
          duration_seconds?: number | null
          expires_at?: string | null
          delete_at?: string | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          results_released?: boolean | null
          show_score_only?: boolean | null
          show_full_answers?: boolean | null
          send_notification_on_release?: boolean | null
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          shuffle_questions?: boolean | null
          max_attempts?: number | null
          system?: string | null
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          user_id?: string | null
          source_type?: string
          summary_id?: string | null
          created_at?: string
          subject?: string | null
          department?: string | null
          year?: string | null
          secondary_level?: string | null
          unit_name?: string | null
          grade_id?: string | null
          system?: string | null
          unit_id?: string | null
          status?: string
          duration_seconds?: number | null
          expires_at?: string | null
          delete_at?: string | null
          results_visibility_mode?: string | null
          results_visible_at?: string | null
          results_released?: boolean | null
          show_score_only?: boolean | null
          show_full_answers?: boolean | null
          send_notification_on_release?: boolean | null
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          shuffle_questions?: boolean | null
          max_attempts?: number | null
        }
      }
      quiz_questions: {
        Row: {
          id: string
          quiz_id: string | null
          question_text: string
          options: Json
          correct_option: number
          explanation: string | null
          image_url: string | null
          points: number | null
          order_index: number | null
        }
        Insert: {
          id?: string
          quiz_id?: string | null
          question_text: string
          options: Json
          correct_option: number
          explanation?: string | null
          image_url?: string | null
          points?: number | null
          order_index?: number | null
        }
        Update: {
          id?: string
          quiz_id?: string | null
          question_text?: string
          options?: Json
          correct_option?: number
          explanation?: string | null
          image_url?: string | null
          points?: number | null
          order_index?: number | null
        }
      }
      quiz_attempts: {
        Row: {
          id: string
          user_id: string | null
          quiz_id: string | null
          score: number
          total_questions: number
          answers: Json | null
          started_at: string | null
          finished_at: string | null
          time_taken_seconds: number | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          quiz_id?: string | null
          score: number
          total_questions: number
          answers?: Json | null
          started_at?: string | null
          finished_at?: string | null
          time_taken_seconds?: number | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          quiz_id?: string | null
          score?: number
          total_questions?: number
          answers?: Json | null
          started_at?: string | null
          finished_at?: string | null
          time_taken_seconds?: number | null
          created_at?: string | null
        }
      }
      system_logs: {
        Row: {
          id: string
          level: string
          message: string
          status_code: number | null
          request_id: string | null
          endpoint: string | null
          metadata: Json | null
          created_at: string | null
        }
        Insert: {
          id?: string
          level: string
          message: string
          status_code?: number | null
          request_id?: string | null
          endpoint?: string | null
          metadata?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          level?: string
          message?: string
          status_code?: number | null
          request_id?: string | null
          endpoint?: string | null
          metadata?: Json | null
          created_at?: string | null
        }
      }
      analytics: {
        Row: {
          id: string
          user_id: string | null
          action_type: string
          content_type: string
          content_id: string | null
          metadata: Json | null
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          action_type: string
          content_type: string
          content_id?: string | null
          metadata?: Json | null
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          action_type?: string
          content_type?: string
          content_id?: string | null
          metadata?: Json | null
          created_at?: string | null
        }
      }
      admins: {
        Row: {
          id: string
          user_id: string
          role: string
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          role?: string
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          role?: string
          created_at?: string | null
        }
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          title: string
          message: string
          type: string
          read: boolean
          related_id: string | null
          related_type: string | null
          created_at: string | null
          updated_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          title: string
          message: string
          type: string
          read?: boolean
          related_id?: string | null
          related_type?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          title?: string
          message?: string
          type?: string
          read?: boolean
          related_id?: string | null
          related_type?: string | null
          created_at?: string | null
          updated_at?: string | null
        }
      }
      chats: {
        Row: {
          id: string
          name: string | null
          type: string
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name?: string | null
          type: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string | null
          type?: string
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      messages: {
        Row: {
          id: string
          chat_id: string
          sender_id: string | null
          content: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          chat_id: string
          sender_id?: string | null
          content: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          chat_id?: string
          sender_id?: string | null
          content?: string
          created_at?: string
          updated_at?: string
        }
      }
      chat_participants: {
        Row: {
          chat_id: string
          user_id: string
          joined_at: string
        }
        Insert: {
          chat_id: string
          user_id: string
          joined_at?: string
        }
        Update: {
          chat_id?: string
          user_id?: string
          joined_at?: string
        }
      }
      ai_summaries: {
        Row: {
          id: string
          chat_id: string | null
          summary_content: string | null
          important_messages: Json | null
          last_message_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          chat_id?: string | null
          summary_content?: string | null
          important_messages?: Json | null
          last_message_id?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          chat_id?: string | null
          summary_content?: string | null
          important_messages?: Json | null
          last_message_id?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      assistant_messages: {
        Row: {
          id: string
          user_id: string | null
          session_id: string | null
          user_message: string
          assistant_response: string
          response_time_ms: number | null
          ai_model_used: string | null
          metadata: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          session_id?: string | null
          user_message: string
          assistant_response: string
          response_time_ms?: number | null
          ai_model_used?: string | null
          metadata?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          session_id?: string | null
          user_message?: string
          assistant_response?: string
          response_time_ms?: number | null
          ai_model_used?: string | null
          metadata?: Json | null
          created_at?: string
          updated_at?: string
        }
      }
      grades: {
        Row: {
          id: string
          name: string
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          created_at?: string
        }
      }
      password_reset_tokens: {
        Row: {
          id: string
          user_id: string | null
          email: string
          token: string
          expires_at: string
          used_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          email: string
          token: string
          expires_at: string
          used_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          email?: string
          token?: string
          expires_at?: string
          used_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      subjects: {
        Row: {
          id: string
          name: string
          show_on_home: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          show_on_home?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          show_on_home?: boolean
          created_at?: string
        }
      }
      units: {
        Row: {
          id: string
          secondary_level: string
          unit_name: string
          unit_number: number | null
          description: string | null
          image_url: string | null
          created_at: string
        }
        Insert: {
          id?: string
          secondary_level: string
          unit_name: string
          unit_number?: number | null
          description?: string | null
          image_url?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          secondary_level?: string
          unit_name?: string
          unit_number?: number | null
          description?: string | null
          image_url?: string | null
          created_at?: string
        }
      }
      courses: {
        Row: {
          id: string
          title: string
          description: string | null
          instructor_id: string
          price: number | null
          is_published: boolean
          created_at: string
          updated_at: string
          system: string
        }
        Insert: {
          id?: string
          title: string
          description?: string | null
          instructor_id: string
          price?: number | null
          is_published?: boolean
          created_at?: string
          updated_at?: string
          system?: string
        }
        Update: {
          id?: string
          title?: string
          description?: string | null
          instructor_id?: string
          price?: number | null
          is_published?: boolean
          created_at?: string
          updated_at?: string
          system?: string
        }
      }
      enrollments: {
        Row: {
          id: string
          student_id: string
          course_id: string
          status: 'pending' | 'active' | 'expired'
          payment_screenshot_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          student_id: string
          course_id: string
          status?: 'pending' | 'active' | 'expired'
          payment_screenshot_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          course_id?: string
          status?: 'pending' | 'active' | 'expired'
          payment_screenshot_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      audit_logs: {
        Row: {
          id: string
          operation_name: string
          user_id: string
          timestamp: string
          changed_data: Json
        }
        Insert: {
          id?: string
          operation_name: string
          user_id: string
          timestamp?: string
          changed_data: Json
        }
        Update: {
          id?: string
          operation_name?: string
          user_id?: string
          timestamp?: string
          changed_data?: Json
        }
      }
      quiz_display_settings: {
        Row: {
          quiz_id: string
          show_score_only: boolean
          show_full_answers: boolean
          send_notification_on_release: boolean
          results_released: boolean
          results_visible_at: string | null
          results_visibility_mode: string
          anti_cheat_disable_copy: boolean | null
          anti_cheat_tab_switch_limit: number | null
          shuffle_questions: boolean | null
          created_at: string
          updated_at: string
        }
        Insert: {
          quiz_id: string
          show_score_only?: boolean
          show_full_answers?: boolean
          send_notification_on_release?: boolean
          results_released?: boolean
          results_visible_at?: string | null
          results_visibility_mode?: string
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          shuffle_questions?: boolean | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          quiz_id?: string
          show_score_only?: boolean
          show_full_answers?: boolean
          send_notification_on_release?: boolean
          results_released?: boolean
          results_visible_at?: string | null
          results_visibility_mode?: string
          anti_cheat_disable_copy?: boolean | null
          anti_cheat_tab_switch_limit?: number | null
          shuffle_questions?: boolean | null
          created_at?: string
          updated_at?: string
        }
      }
      student_mistakes: {
        Row: {
          id: string
          user_id: string
          question_id: string
          quiz_id: string | null
          their_answer: number
          resolved: boolean
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          question_id: string
          quiz_id?: string | null
          their_answer: number
          resolved?: boolean
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          question_id?: string
          quiz_id?: string | null
          their_answer?: number
          resolved?: boolean
          created_at?: string | null
        }
      }
      unit_videos: {
        Row: {
          id: string
          unit_id: string
          title: string
          description: string | null
          video_url: string
          duration: number | null
          order_index: number
          secondary_level: string
          system: string
          unit_name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          unit_id: string
          title: string
          description?: string | null
          video_url: string
          duration?: number | null
          order_index?: number
          secondary_level: string
          system: string
          unit_name: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          unit_id?: string
          title?: string
          description?: string | null
          video_url?: string
          duration?: number | null
          order_index?: number
          secondary_level?: string
          system?: string
          unit_name?: string
          created_at?: string
          updated_at?: string
        }
      }
      unit_files: {
        Row: {
          id: string
          unit_id: string
          title: string
          description: string | null
          file_url: string
          file_type: string
          file_size: number | null
          order_index: number
          secondary_level: string
          system: string
          unit_name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          unit_id: string
          title: string
          description?: string | null
          file_url: string
          file_type: string
          file_size?: number | null
          order_index?: number
          secondary_level: string
          system: string
          unit_name: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          unit_id?: string
          title?: string
          description?: string | null
          file_url?: string
          file_type?: string
          file_size?: number | null
          order_index?: number
          secondary_level?: string
          system?: string
          unit_name?: string
          created_at?: string
          updated_at?: string
        }
      }
      unit_vocabulary: {
        Row: {
          id: string
          unit_id: string
          word: string
          meaning_arabic: string
          example_sentence: string | null
          phonetic: string | null
          audio_url: string | null
          order_index: number
          secondary_level: string
          unit_name: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          unit_id: string
          word: string
          meaning_arabic: string
          example_sentence?: string | null
          phonetic?: string | null
          audio_url?: string | null
          order_index?: number
          secondary_level: string
          unit_name: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          unit_id?: string
          word?: string
          meaning_arabic?: string
          example_sentence?: string | null
          phonetic?: string | null
          audio_url?: string | null
          order_index?: number
          secondary_level?: string
          unit_name?: string
          created_at?: string
          updated_at?: string
        }
      }
      unit_announcements: {
        Row: {
          id: string
          unit_id: string
          title: string
          content: string
          announcement_type: string
          is_active: boolean
          priority: number
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          unit_id: string
          title: string
          content: string
          announcement_type?: string
          is_active?: boolean
          priority?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          unit_id?: string
          title?: string
          content?: string
          announcement_type?: string
          is_active?: boolean
          priority?: number
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      course_access_codes: {
        Row: {
          id: string
          course_id: string
          code: string
          is_used: boolean
          used_by: string | null
          used_by_email: string | null
          device_id: string | null
          expires_at: string | null
          created_at: string
          used_at: string | null
          created_by_name: string | null
          created_by_email: string | null
        }
        Insert: {
          id?: string
          course_id: string
          code: string
          is_used?: boolean
          used_by?: string | null
          used_by_email?: string | null
          device_id?: string | null
          expires_at?: string | null
          created_at?: string
          used_at?: string | null
          created_by_name?: string | null
          created_by_email?: string | null
        }
        Update: {
          id?: string
          course_id?: string
          code?: string
          is_used?: boolean
          used_by?: string | null
          used_by_email?: string | null
          device_id?: string | null
          expires_at?: string | null
          created_at?: string
          used_at?: string | null
          created_by_name?: string | null
          created_by_email?: string | null
        }
      }
      global_banner: {
        Row: {
          id: number
          message: string
          is_active: boolean
          updated_at: string
          author_name: string | null
        }
        Insert: {
          id?: number
          message: string
          is_active?: boolean
          updated_at?: string
          author_name?: string | null
        }
        Update: {
          id?: number
          message?: string
          is_active?: boolean
          updated_at?: string
          author_name?: string | null
        }
      }
      user_content_restrictions: {
        Row: {
          id: string
          user_id: string
          content_id: string
          content_type: 'video' | 'quiz' | 'file' | 'summary' | 'course'
          restricted_by: string
          is_blocked: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          content_id: string
          content_type: 'video' | 'quiz' | 'file' | 'summary' | 'course'
          restricted_by: string
          is_blocked?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          content_id?: string
          content_type?: 'video' | 'quiz' | 'file' | 'summary' | 'course'
          restricted_by?: string
          is_blocked?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      secret_room_codes: {
        Row: {
          id: string
          code: string
          academic_year: string
          system: string
          grade: string
          is_used: boolean
          used_by_student_id: string | null
          created_at: string
          used_at: string | null
        }
        Insert: {
          id?: string
          code: string
          academic_year: string
          system: string
          grade: string
          is_used?: boolean
          used_by_student_id?: string | null
          created_at?: string
          used_at?: string | null
        }
        Update: {
          id?: string
          code?: string
          academic_year?: string
          system?: string
          grade?: string
          is_used?: boolean
          used_by_student_id?: string | null
          created_at?: string
          used_at?: string | null
        }
      }
      secret_room_settings: {
        Row: {
          id: string
          academic_year: string
          access_password: string
          system: string
          grade: string
          updated_at: string
        }
        Insert: {
          id?: string
          academic_year: string
          access_password?: string
          system?: string
          grade?: string
          updated_at?: string
        }
        Update: {
          id?: string
          academic_year?: string
          access_password?: string
          system?: string
          grade?: string
          updated_at?: string
        }
      }
      system_settings: {
        Row: {
          id: string
          key: string
          value: any
          label: string | null
          description: string | null
          updated_by: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          key: string
          value?: any
          label?: string | null
          description?: string | null
          updated_by?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          key?: string
          value?: any
          label?: string | null
          description?: string | null
          updated_by?: string | null
          updated_at?: string
        }
      }
    }
    Views: {
      review_details: {
        Row: {
          id: string | null
          content: string | null
          rating: number | null
          user_id: string | null
          summary_id: string | null
          quiz_id: string | null
          course_id: string | null
          created_at: string | null
          updated_at: string | null
          full_name: string | null
          avatar_url: string | null
          username: string | null
        }
      }
      summaries_with_ratings: {
        Row: {
          id: string
          title: string
          subject: string
          year: string
          department: string
          content: string
          pdf_url: string | null
          contributor_name: string | null
          status: string
          user_id: string | null
          created_at: string
          updated_at: string
          avg_rating: number
          reviews_count: number
        }
      }
      quizzes_with_ratings: {
        Row: {
          id: string
          title: string
          description: string | null
          user_id: string | null
          source_type: string
          summary_id: string | null
          created_at: string
          subject: string
          department: string
          year: string
          status: string
          avg_rating: number
          reviews_count: number
        }
      }
      content_analytics: {
        Row: {
          content_id: string | null
          content_type: string | null
          views_count: number | null
          clicks_count: number | null
          unique_views_count: number | null
          last_updated: string | null
        }
      }
      student_mistakes: {
        Row: {
          id: string
          user_id: string
          question_id: string
          quiz_id: string | null
          their_answer: number
          resolved: boolean
          created_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          question_id: string
          quiz_id?: string | null
          their_answer: number
          resolved?: boolean
          created_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          question_id?: string
          quiz_id?: string | null
          their_answer?: number
          resolved?: boolean
          created_at?: string | null
        }
      }
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}

export type StudentMistake = Database['public']['Tables']['student_mistakes']['Row'];
export type StudentMistakeInsert = Database['public']['Tables']['student_mistakes']['Insert'];
export type StudentMistakeUpdate = Database['public']['Tables']['student_mistakes']['Update'];

export type Summary = Database['public']['Tables']['summaries']['Row'];
export type SummaryWithRatings = Database['public']['Views']['summaries_with_ratings']['Row'];
export type SummaryInsert = Database['public']['Tables']['summaries']['Insert'];
export type SummaryUpdate = Database['public']['Tables']['summaries']['Update'];

export type Quiz = Database['public']['Tables']['quizzes']['Row'];
export type QuizWithRatings = Database['public']['Views']['quizzes_with_ratings']['Row'] & {
  image_url?: string | null;
};
export type QuizInsert = Database['public']['Tables']['quizzes']['Insert'];
export type QuizUpdate = Database['public']['Tables']['quizzes']['Update'];

export type Review = Database['public']['Tables']['reviews']['Row'];
export type ReviewInsert = Database['public']['Tables']['reviews']['Insert'];
export type ReviewUpdate = Database['public']['Tables']['reviews']['Update'];

export type ReviewDetails = Database['public']['Views']['review_details']['Row'];

export type News = Database['public']['Tables']['news']['Row'];
export type NewsInsert = Database['public']['Tables']['news']['Insert'];
export type NewsUpdate = Database['public']['Tables']['news']['Update'];

export type Appeal = Database['public']['Tables']['appeals']['Row'];
export type AppealInsert = Database['public']['Tables']['appeals']['Insert'];
export type AppealUpdate = Database['public']['Tables']['appeals']['Update'];

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type ProfileInsert = Database['public']['Tables']['profiles']['Insert'];
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update'];

export type Admin = Database['public']['Tables']['admins']['Row'];
export type Notification = Database['public']['Tables']['notifications']['Row'];
export type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
export type NotificationUpdate = Database['public']['Tables']['notifications']['Update'];

export type Chat = Database['public']['Tables']['chats']['Row'];
export type Message = Database['public']['Tables']['messages']['Row'];
export type AISummary = Database['public']['Tables']['ai_summaries']['Row'];

export type MessageWithSender = Message & {
  sender: {
    id: string;
    email: string | null;
    full_name: string | null;
    avatar_url?: string | null;
  } | null;
};

export type ChatWithDetails = Chat & {
  chat_participants?: { user_id: string }[];
  messages?: { id: string; created_at: string }[];
  ai_summaries?: { id: string; created_at: string; summary_content: string }[];
};
export type Subject = Database['public']['Tables']['subjects']['Row'];
export type SubjectInsert = Database['public']['Tables']['subjects']['Insert'];
export type SubjectUpdate = Database['public']['Tables']['subjects']['Update'];

export type Course = Database['public']['Tables']['courses']['Row'];
export type CourseInsert = Database['public']['Tables']['courses']['Insert'];
export type CourseUpdate = Database['public']['Tables']['courses']['Update'];

export type Enrollment = Database['public']['Tables']['enrollments']['Row'];
export type EnrollmentInsert = Database['public']['Tables']['enrollments']['Insert'];
export type EnrollmentUpdate = Database['public']['Tables']['enrollments']['Update'];

export type AuditLog = Database['public']['Tables']['audit_logs']['Row'];

export type QuizQuestion = Database['public']['Tables']['quiz_questions']['Row'];
export type QuizQuestionInsert = Database['public']['Tables']['quiz_questions']['Insert'];
export type QuizQuestionUpdate = Database['public']['Tables']['quiz_questions']['Update'];

export type QuizDisplaySettings = Database['public']['Tables']['quiz_display_settings']['Row'];
export type QuizDisplaySettingsInsert = Database['public']['Tables']['quiz_display_settings']['Insert'];
export type QuizDisplaySettingsUpdate = Database['public']['Tables']['quiz_display_settings']['Update'];

export type UnitVideo = Database['public']['Tables']['unit_videos']['Row'];
export type UnitVideoInsert = Database['public']['Tables']['unit_videos']['Insert'];
export type UnitVideoUpdate = Database['public']['Tables']['unit_videos']['Update'];

export type UnitFile = Database['public']['Tables']['unit_files']['Row'];
export type UnitFileInsert = Database['public']['Tables']['unit_files']['Insert'];
export type UnitFileUpdate = Database['public']['Tables']['unit_files']['Update'];

export type UnitVocabulary = Database['public']['Tables']['unit_vocabulary']['Row'];
export type UnitVocabularyInsert = Database['public']['Tables']['unit_vocabulary']['Insert'];
export type UnitVocabularyUpdate = Database['public']['Tables']['unit_vocabulary']['Update'];

export type UnitAnnouncement = Database['public']['Tables']['unit_announcements']['Row'];
export type UnitAnnouncementInsert = Database['public']['Tables']['unit_announcements']['Insert'];
export type UnitAnnouncementUpdate = Database['public']['Tables']['unit_announcements']['Update'];

export type GlobalBanner = Database['public']['Tables']['global_banner']['Row'];
export type GlobalBannerInsert = Database['public']['Tables']['global_banner']['Insert'];
export type GlobalBannerUpdate = Database['public']['Tables']['global_banner']['Update'];

export type CourseAccessCode = Database['public']['Tables']['course_access_codes']['Row'];
export type CourseAccessCodeInsert = Database['public']['Tables']['course_access_codes']['Insert'];
export type CourseAccessCodeUpdate = Database['public']['Tables']['course_access_codes']['Update'];

export type UserContentRestriction = Database['public']['Tables']['user_content_restrictions']['Row'];
export type UserContentRestrictionInsert = Database['public']['Tables']['user_content_restrictions']['Insert'];
export type UserContentRestrictionUpdate = Database['public']['Tables']['user_content_restrictions']['Update'];

export type SystemSetting = Database['public']['Tables']['system_settings']['Row'];
export type SystemSettingInsert = Database['public']['Tables']['system_settings']['Insert'];
export type SystemSettingUpdate = Database['public']['Tables']['system_settings']['Update'];

export type SecretRoomCode = Database['public']['Tables']['secret_room_codes']['Row'];
export type SecretRoomCodeInsert = Database['public']['Tables']['secret_room_codes']['Insert'];
export type SecretRoomCodeUpdate = Database['public']['Tables']['secret_room_codes']['Update'];

export type SecretRoomSetting = Database['public']['Tables']['secret_room_settings']['Row'];
export type SecretRoomSettingInsert = Database['public']['Tables']['secret_room_settings']['Insert'];
export type SecretRoomSettingUpdate = Database['public']['Tables']['secret_room_settings']['Update'];
