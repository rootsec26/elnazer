-- AI Monitoring System Migration
-- Creates tables for gaze tracking, emotion recognition, engagement scoring, and exam monitoring

-- 1. AI Monitoring Logs Table (Hidden from students)
CREATE TABLE IF NOT EXISTS ai_monitoring_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL, -- Unique session identifier
    video_id TEXT, -- For video watching sessions
    quiz_id TEXT, -- For exam sessions
    
    -- Gaze Tracking Data
    gaze_away_count INTEGER DEFAULT 0,
    gaze_away_total_seconds INTEGER DEFAULT 0,
    last_gaze_away_at TIMESTAMPTZ,
    
    -- Emotion Recognition Data (stored as JSON for flexibility)
    emotion_snapshots JSONB DEFAULT '[]'::jsonb, -- Array of {timestamp, emotion, confidence}
    dominant_emotion TEXT,
    emotion_distribution JSONB DEFAULT '{}'::jsonb, -- {happy: 0.3, confused: 0.4, etc}
    
    -- Engagement Score (0-100)
    engagement_score INTEGER CHECK (engagement_score >= 0 AND engagement_score <= 100),
    engagement_history JSONB DEFAULT '[]'::jsonb, -- Array of {timestamp, score}
    
    -- Head Pose / Face Detection
    person_count_violations INTEGER DEFAULT 0,
    last_person_count_at TIMESTAMPTZ,
    detected_person_count INTEGER DEFAULT 1,
    
    -- Phone/External Device Detection
    phone_detected_count INTEGER DEFAULT 0,
    last_phone_detected_at TIMESTAMPTZ,
    
    -- Session Metadata
    session_start_at TIMESTAMPTZ DEFAULT now(),
    session_end_at TIMESTAMPTZ,
    session_duration_seconds INTEGER DEFAULT 0,
    
    -- Flags
    is_exam_session BOOLEAN DEFAULT false,
    is_completed BOOLEAN DEFAULT false,
    violations_count INTEGER DEFAULT 0,
    
    -- Raw data storage (for debugging/analysis)
    raw_data JSONB DEFAULT '{}'::jsonb,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. AI Monitoring Alerts Table (for real-time violations)
CREATE TABLE IF NOT EXISTS ai_monitoring_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    alert_type TEXT NOT NULL CHECK (alert_type IN (
        'gaze_away', 
        'multiple_persons', 
        'phone_detected', 
        'emotion_anomaly',
        'low_engagement',
        'exam_violation'
    )),
    severity TEXT NOT NULL CHECK (severity IN ('warning', 'critical', 'ban_triggered')),
    message TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    is_acknowledged BOOLEAN DEFAULT false,
    acknowledged_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. User Bans Table (for tracking automatic bans)
CREATE TABLE IF NOT EXISTS user_violation_bans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ban_type TEXT NOT NULL CHECK (ban_type IN (
        'video_gaze_away',
        'multiple_persons_repeat',
        'exam_phone_detected',
        'exam_phone_repeat',
        'manual_admin'
    )),
    ban_duration_minutes INTEGER NOT NULL,
    ban_start_at TIMESTAMPTZ DEFAULT now(),
    ban_end_at TIMESTAMPTZ NOT NULL,
    ban_reason TEXT NOT NULL,
    violation_count INTEGER DEFAULT 1,
    is_active BOOLEAN DEFAULT true,
    lifted_at TIMESTAMPTZ,
    lifted_by UUID REFERENCES auth.users(id),
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Video Engagement Reports Table (for teachers)
CREATE TABLE IF NOT EXISTS video_engagement_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    video_id TEXT NOT NULL,
    course_id TEXT,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL,
    
    -- Overall Stats
    total_watch_time_seconds INTEGER DEFAULT 0,
    actual_watch_time_seconds INTEGER DEFAULT 0, -- Time with gaze on screen
    pause_count INTEGER DEFAULT 0,
    
    -- Engagement Metrics
    average_engagement_score INTEGER,
    max_engagement_score INTEGER,
    min_engagement_score INTEGER,
    
    -- Emotion Summary
    dominant_emotion TEXT,
    emotion_breakdown JSONB DEFAULT '{}'::jsonb,
    
    -- Problematic Moments (low engagement + confused emotion)
    confusing_moments JSONB DEFAULT '[]'::jsonb, -- Array of {timestamp, duration, emotion}
    
    -- Gaze Analysis
    gaze_away_incidents INTEGER DEFAULT 0,
    total_gaze_away_seconds INTEGER DEFAULT 0,
    
    -- Violations
    violations_count INTEGER DEFAULT 0,
    violation_details JSONB DEFAULT '[]'::jsonb,
    
    -- Report Status
    is_processed BOOLEAN DEFAULT false,
    processed_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ai_logs_user_id ON ai_monitoring_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_session_id ON ai_monitoring_logs(session_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_video_id ON ai_monitoring_logs(video_id);
CREATE INDEX IF NOT EXISTS idx_ai_logs_created_at ON ai_monitoring_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ai_alerts_user_id ON ai_monitoring_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_alerts_session_id ON ai_monitoring_alerts(session_id);
CREATE INDEX IF NOT EXISTS idx_ai_alerts_unack ON ai_monitoring_alerts(user_id, is_acknowledged) WHERE is_acknowledged = false;

CREATE INDEX IF NOT EXISTS idx_user_bans_user_id ON user_violation_bans(user_id);
CREATE INDEX IF NOT EXISTS idx_user_bans_active ON user_violation_bans(user_id, is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_engagement_reports_video ON video_engagement_reports(video_id);
CREATE INDEX IF NOT EXISTS idx_engagement_reports_user ON video_engagement_reports(user_id);

-- Enable RLS
ALTER TABLE ai_monitoring_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_monitoring_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_violation_bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_engagement_reports ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- Students can only INSERT their own logs (cannot read)
CREATE POLICY "Students can insert their own monitoring logs"
    ON ai_monitoring_logs
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Students cannot SELECT their own logs (hidden from them)
CREATE POLICY "Students cannot read monitoring logs"
    ON ai_monitoring_logs
    FOR SELECT
    TO authenticated
    USING (false);

-- Admins can read all logs
CREATE POLICY "Admins can read all monitoring logs"
    ON ai_monitoring_logs
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'super_admin')
        )
    );

-- Similar policies for alerts
CREATE POLICY "Students can insert their own alerts"
    ON ai_monitoring_alerts
    FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

CREATE POLICY "Students can read their own unacknowledged alerts"
    ON ai_monitoring_alerts
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admins can read all alerts"
    ON ai_monitoring_alerts
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'super_admin')
        )
    );

-- Ban policies - students can see their own active bans
CREATE POLICY "Students can see their own bans"
    ON user_violation_bans
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admins can manage all bans"
    ON user_violation_bans
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'super_admin')
        )
    );

-- Engagement reports - students can see their own, teachers can see their students'
CREATE POLICY "Students can see their own engagement reports"
    ON video_engagement_reports
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

CREATE POLICY "Admins can see all engagement reports"
    ON video_engagement_reports
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM admins 
            WHERE user_id = auth.uid() 
            AND role IN ('admin', 'super_admin')
        )
    );

-- Functions

-- Function to check if user is currently banned
CREATE OR REPLACE FUNCTION is_user_banned(p_user_id UUID)
RETURNS TABLE (
    is_banned BOOLEAN,
    ban_type TEXT,
    ban_end_at TIMESTAMPTZ,
    ban_reason TEXT,
    time_remaining_minutes INTEGER
) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        true as is_banned,
        b.ban_type,
        b.ban_end_at,
        b.ban_reason,
        EXTRACT(EPOCH FROM (b.ban_end_at - now())) / 60 as time_remaining_minutes
    FROM user_violation_bans b
    WHERE b.user_id = p_user_id
    AND b.is_active = true
    AND b.ban_end_at > now()
    ORDER BY b.ban_end_at DESC
    LIMIT 1;
    
    IF NOT FOUND THEN
        RETURN QUERY SELECT false, NULL::TEXT, NULL::TIMESTAMPTZ, NULL::TEXT, NULL::INTEGER;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get engagement report for a video session
CREATE OR REPLACE FUNCTION get_video_engagement_report(p_session_id TEXT)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT json_build_object(
        'session_id', l.session_id,
        'video_id', l.video_id,
        'user_id', l.user_id,
        'session_duration', l.session_duration_seconds,
        'engagement_score', l.engagement_score,
        'dominant_emotion', l.dominant_emotion,
        'gaze_away_count', l.gaze_away_count,
        'gaze_away_seconds', l.gaze_away_total_seconds,
        'person_violations', l.person_count_violations,
        'emotion_distribution', l.emotion_distribution,
        'created_at', l.created_at
    ) INTO result
    FROM ai_monitoring_logs l
    WHERE l.session_id = p_session_id
    AND l.is_completed = true
    LIMIT 1;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to update timestamps
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_ai_logs_updated_at
    BEFORE UPDATE ON ai_monitoring_logs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_engagement_reports_updated_at
    BEFORE UPDATE ON video_engagement_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Grant permissions
GRANT ALL ON ai_monitoring_logs TO authenticated;
GRANT ALL ON ai_monitoring_alerts TO authenticated;
GRANT ALL ON user_violation_bans TO authenticated;
GRANT ALL ON video_engagement_reports TO authenticated;
GRANT EXECUTE ON FUNCTION is_user_banned(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION get_video_engagement_report(TEXT) TO authenticated;
