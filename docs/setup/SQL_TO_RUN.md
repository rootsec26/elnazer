# SQL Commands to Run in Supabase SQL Editor

## 🔴 مهم: افتح Supabase Dashboard → SQL Editor وعمل run للأوامر دي:

### 1. Security Tables (للكشف عن الهجمات)

```sql
-- Security Bans Table (لحظر المستخدمين)
CREATE TABLE IF NOT EXISTS security_bans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET,
    hwid TEXT,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    threat_score DECIMAL(3,2),
    banned_at TIMESTAMPTZ DEFAULT now(),
    expires_at TIMESTAMPTZ,
    evidence JSONB,
    auto_ban BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Security Threats Log
CREATE TABLE IF NOT EXISTS security_threats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_address INET,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    threat_type TEXT NOT NULL,
    pattern_matched TEXT,
    request_path TEXT,
    user_agent TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- Security Events
CREATE TABLE IF NOT EXISTS security_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id TEXT,
    ip_address INET,
    user_id UUID,
    action TEXT,
    reason TEXT,
    risk_score DECIMAL(3,2),
    path TEXT,
    method TEXT,
    timestamp TIMESTAMPTZ DEFAULT now()
);

-- Security Alerts
CREATE TABLE IF NOT EXISTS security_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type TEXT NOT NULL,
    severity TEXT NOT NULL,
    message TEXT,
    details JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    acknowledged BOOLEAN DEFAULT false
);

-- Indexes
CREATE INDEX idx_security_bans_ip ON security_bans(ip_address);
CREATE INDEX idx_security_bans_active ON security_bans(expires_at) WHERE expires_at > now();
CREATE INDEX idx_security_threats_ip ON security_threats(ip_address);
CREATE INDEX idx_security_threats_type ON security_threats(threat_type);
```

### 2. CDN Protection Tables (لحماية الفيديوهات)

```sql
-- Signed URL Tokens
CREATE TABLE IF NOT EXISTS signed_url_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT UNIQUE NOT NULL,
    content_type TEXT NOT NULL CHECK (content_type IN ('video', 'file', 'pdf', 'image')),
    content_id TEXT NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    ip_address INET,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN DEFAULT false,
    used_at TIMESTAMPTZ,
    quality TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Video Access Logs
CREATE TABLE IF NOT EXISTS video_access_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_type TEXT NOT NULL,
    content_id TEXT NOT NULL,
    ip_address INET,
    token TEXT,
    quality TEXT,
    watch_duration_seconds INTEGER,
    completed_watch BOOLEAN DEFAULT false,
    accessed_at TIMESTAMPTZ DEFAULT now()
);

-- IP Mismatch Detection (كشف تسريب الروابط)
CREATE TABLE IF NOT EXISTS signed_url_ip_mismatches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token TEXT,
    expected_ip INET NOT NULL,
    actual_ip INET NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    detected_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_signed_url_tokens_token ON signed_url_tokens(token);
CREATE INDEX idx_video_access_logs_user ON video_access_logs(user_id);
CREATE INDEX idx_video_access_logs_content ON video_access_logs(content_id);
```

### 3. RLS Policies (أمان الجداول)

```sql
-- Enable RLS
ALTER TABLE security_bans ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_threats ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE signed_url_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE video_access_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE signed_url_ip_mismatches ENABLE ROW LEVEL SECURITY;

-- Admins can see all security data
CREATE POLICY admin_all_security ON security_bans FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_all_threats ON security_threats FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

CREATE POLICY admin_all_alerts ON security_alerts FOR ALL 
    USING (EXISTS (SELECT 1 FROM admins WHERE user_id = auth.uid()));

-- Users can see own data
CREATE POLICY user_own_logs ON video_access_logs FOR SELECT 
    USING (user_id = auth.uid());
```

### 4. Bandwidth Monitoring (تتبع الاستهلاك)

```sql
CREATE TABLE IF NOT EXISTS bandwidth_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    content_id TEXT NOT NULL,
    content_type TEXT NOT NULL,
    bytes_transferred BIGINT NOT NULL,
    quality TEXT,
    recorded_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_bandwidth_user ON bandwidth_usage(user_id);
```

### 5. Upload Logs (للملفات الكبيرة)

```sql
CREATE TABLE IF NOT EXISTS upload_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    upload_id TEXT NOT NULL,
    bucket TEXT NOT NULL,
    path TEXT NOT NULL,
    file_size BIGINT,
    content_type TEXT,
    user_id UUID REFERENCES auth.users(id),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_uploads_user ON upload_logs(user_id);
```

---

## ✅ بعد ما تعمل run:

1. روح على **Database → Tables** وتأكد الجداول ظهرت
2. روح على **Authentication → Policies** وتأكد الـ RLS شغال
3. شغل المشروع: `npm run dev`
4. جرب تفتح فيديو - يجب يعمل refresh كل 30 ثانية

---

## 🔧 لو فيه Error:

- **Error: relation "admins" does not exist** → اعمل run لـ Migration 17 الأول
- **Error: permission denied** → روح على Project Settings → Database → Grant all privileges

## 📊 للتحقق من الـ Tables:

```sql
-- عدد الجداول الجديدة
SELECT COUNT(*) FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('security_bans', 'security_threats', 'signed_url_tokens', 'video_access_logs');

-- يجب يرجع 4 (أو أكتر)
```
