import { supabase } from './supabase';
import { getSessionId } from './session';
import { getCurrentUser } from '../hooks/useCurrentUser';

// Types for Analytics
export interface AnalyticsEvent {
    name: string;
    page?: string;
    metadata?: Record<string, any>;
}

export interface SystemLog {
    level: 'info' | 'warn' | 'error' | 'fatal';
    message: string;
    statusCode?: number;
    requestId?: string;
    endpoint?: string;
    metadata?: Record<string, any>;
}

class AnalyticsService {
    /**
     * Tracks a generic event (e.g., "summary_view", "summary_click").
     * Uses user_id for admin analytics and does NOT track personal user info.
     */
    async trackEvent(eventName: string, metadata: Record<string, any> = {}) {
        try {
            const user = await getCurrentUser();
            if (!user) return; // Don't track for non-authenticated users

            const page = window.location.pathname;
            let actionType = eventName;
            let contentType = metadata.contentType || 'unknown';
            let contentId = metadata.id || metadata.contentId;

            // Map event names to valid analytics enum values
            // action_type: 'view', 'click', 'download', 'share', 'enroll', 'quiz_attempt'
            // content_type: 'summary', 'quiz', 'course', 'video', 'file', 'news'
            switch (eventName) {
                case 'summary_view':
                    actionType = 'view';
                    contentType = 'summary';
                    break;
                case 'summary_click':
                    actionType = 'click';
                    contentType = 'summary';
                    break;
                case 'page_view':
                    actionType = 'view';
                    contentType = 'course'; // Use 'course' as fallback for pages
                    break;
                case 'ai_interaction':
                    actionType = 'click';
                    contentType = 'quiz'; // Use 'quiz' as fallback for AI
                    break;
                case 'quiz_attempt':
                    actionType = 'quiz_attempt';
                    contentType = 'quiz';
                    break;
                case 'quiz_view':
                    actionType = 'view';
                    contentType = 'quiz';
                    break;
                case 'course_view':
                    actionType = 'view';
                    contentType = 'course';
                    break;
                case 'video_view':
                    actionType = 'view';
                    contentType = 'video';
                    break;
                case 'file_download':
                    actionType = 'download';
                    contentType = 'file';
                    break;
                case 'news_view':
                    actionType = 'view';
                    contentType = 'news';
                    break;
                case 'enroll':
                    actionType = 'enroll';
                    contentType = 'course';
                    break;
                case 'share':
                    actionType = 'share';
                    contentType = metadata.contentType || 'summary';
                    break;
                default:
                    actionType = 'view'; // Default to 'view' instead of 'other'
                    contentType = metadata.contentType || 'summary';
                    break;
            }

            const { error } = await supabase.from('analytics').insert({
                user_id: user.id,
                action_type: actionType,
                content_type: contentType,
                content_id: contentId,
                metadata: {
                    ...metadata,
                    page: page,
                    session_id: getSessionId()
                },
            }, { onConflict: undefined, ignoreDuplicates: true });

            if (error) {
                if (error.code === '409' || (error as any)?.status === 409) return;
                console.error('Failed to track event:', error);
            }
        } catch (err) {
            if ((err as any)?.code === '409' || (err as any)?.status === 409) return;
            console.error('Error tracking event:', err);
        }
    }

    /**
     * Tracks a page view.
     */
    async trackPageView() {
        await this.trackEvent('page_view');
    }

    /**
     * Logs a system error or message.
     * Useful for debugging without exposing user data.
     */
    async log(log: SystemLog) {
        try {
            const { error } = await supabase.from('system_logs').insert({
                level: log.level,
                message: log.message,
                status_code: log.statusCode,
                request_id: log.requestId,
                endpoint: log.endpoint,
                metadata: log.metadata,
            });

            if (error) {
                console.error('Failed to send log:', error);
            }
        } catch (err) {
            console.error('Error sending log:', err);
        }
    }

    /**
     * Helper to log an error specifically.
     */
    async logError(error: Error | string, context: Partial<SystemLog> = {}) {
        const message = error instanceof Error ? error.message : error;
        await this.log({
            level: 'error',
            message,
            ...context,
            metadata: {
                ...(context.metadata || {}),
                stack: error instanceof Error ? error.stack : undefined,
            },
        });
    }
}

export const analytics = new AnalyticsService();
