/**
 * AI SIEM - Security Intelligence & Event Management
 * Analyzes every request for SQL Injection, DDoS, and other threats
 * Auto-ban devices via HWID (Hardware ID)
 * 
 * Deploy: supabase functions deploy security-analyzer
 */

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.0';
import { Redis } from 'https://deno.land/x/upstash_redis@v1.22.0/mod.ts';

// CORS headers
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, x-hwid, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Initialize Redis
const redis = new Redis({
  url: Deno.env.get('UPSTASH_REDIS_REST_URL') || '',
  token: Deno.env.get('UPSTASH_REDIS_REST_TOKEN') || '',
});

// Initialize Supabase
const supabase = createClient(
  Deno.env.get('SUPABASE_URL') || '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
);

// SQL Injection patterns
const SQL_INJECTION_PATTERNS = [
  /(\%27)|(\')|(\-\-)|(\%23)|(#)/i,
  /((\%3D)|(=))[^\n]*((\%27)|(\')|(\-\-)|(\%3B)|(;))/i,
  /\w*((\%27)|(\'))((\%6F)|o|(\%4F))((\%72)|r|(\%52))/i,
  /((\%27)|(\'))union/i,
  /exec(\s|\+)+(s|x)p\w+/i,
  /UNION\s+SELECT/i,
  /INSERT\s+INTO/i,
  /DELETE\s+FROM/i,
  /DROP\s+TABLE/i,
  /ALTER\s+TABLE/i,
  /;.*--/i,
  /'\s*OR\s*['"\d]/i,
  /'\s*AND\s*['"\d]/i,
  /1\s*=\s*1/i,
  /SLEEP\s*\(/i,
  /BENCHMARK\s*\(/i,
];

// Bot/User-Agent patterns
const BOT_PATTERNS = [
  /HeadlessChrome/i,
  /PhantomJS/i,
  /Selenium/i,
  /Puppeteer/i,
  /Playwright/i,
  /Cypress/i,
  /curl/i,
  /wget/i,
  /python-requests/i,
  /PostmanRuntime/i,
  /Apache-HttpClient/i,
];

// Security event interface
interface SecurityEvent {
  requestId: string;
  ip: string;
  userAgent: string;
  timestamp: number;
  method: string;
  path: string;
  queryString: string;
  body: string;
  headers: Record<string, string>;
  userId?: string;
  hwid?: string;
  country?: string;
  city?: string;
}

interface SecurityDecision {
  action: 'ALLOW' | 'BLOCK' | 'CHALLENGE' | 'RATE_LIMIT';
  reason: string;
  riskScore: number;
  banDuration?: number; // seconds
}

/**
 * Main security analyzer class
 */
class SecurityAnalyzer {
  async analyze(event: SecurityEvent): Promise<SecurityDecision> {
    const startTime = Date.now();
    
    // Check if already banned
    const isBanned = await this.checkBanStatus(event);
    if (isBanned) {
      return {
        action: 'BLOCK',
        reason: 'Already banned',
        riskScore: 1.0,
      };
    }
    
    // Run parallel security checks
    const [
      sqlInjectionScore,
      ddosScore,
      botScore,
      anomalyScore,
    ] = await Promise.all([
      this.detectSQLInjection(event),
      this.detectDDoS(event),
      this.detectBotBehavior(event),
      this.detectBehavioralAnomaly(event),
    ]);
    
    // Calculate total risk
    const totalRisk = Math.min(
      sqlInjectionScore * 0.4 + 
      ddosScore * 0.3 + 
      botScore * 0.2 + 
      anomalyScore * 0.1,
      1.0
    );
    
    // Make decision
    let decision: SecurityDecision;
    
    if (totalRisk >= 0.9) {
      // Immediate ban
      await this.autoBan(event, totalRisk, [
        sqlInjectionScore > 0.7 ? 'SQL_INJECTION' : null,
        ddosScore > 0.7 ? 'DDOS_ATTACK' : null,
        botScore > 0.7 ? 'BOT_DETECTED' : null,
      ].filter(Boolean) as string[]);
      
      decision = {
        action: 'BLOCK',
        reason: 'Auto-ban triggered - Critical threat detected',
        riskScore: totalRisk,
        banDuration: 86400, // 24 hours
      };
    } else if (totalRisk >= 0.7) {
      decision = {
        action: 'CHALLENGE',
        reason: 'Suspicious activity - Challenge required',
        riskScore: totalRisk,
      };
    } else if (totalRisk >= 0.5) {
      decision = {
        action: 'RATE_LIMIT',
        reason: 'Elevated risk - Rate limited',
        riskScore: totalRisk,
      };
      await this.applyRateLimit(event, 10); // 10 req/min
    } else {
      decision = {
        action: 'ALLOW',
        reason: 'Normal traffic',
        riskScore: totalRisk,
      };
    }
    
    // Log the analysis
    await this.logSecurityEvent(event, decision, {
      sqlInjectionScore,
      ddosScore,
      botScore,
      anomalyScore,
      analysisTimeMs: Date.now() - startTime,
    });
    
    return decision;
  }
  
  private async checkBanStatus(event: SecurityEvent): Promise<boolean> {
    // Check IP ban
    const ipBanned = await redis.get(`ban:ip:${event.ip}`);
    if (ipBanned) return true;
    
    // Check HWID ban (device-level)
    if (event.hwid) {
      const hwidBanned = await redis.get(`ban:hwid:${event.hwid}`);
      if (hwidBanned) return true;
    }
    
    // Check user ban
    if (event.userId) {
      const userBanned = await redis.get(`ban:user:${event.userId}`);
      if (userBanned) return true;
    }
    
    return false;
  }
  
  private async detectSQLInjection(event: SecurityEvent): Promise<number> {
    const checkString = `${event.path} ${event.queryString} ${event.body}`.toLowerCase();
    let score = 0;
    let matchedPatterns: string[] = [];
    
    for (const pattern of SQL_INJECTION_PATTERNS) {
      if (pattern.test(checkString)) {
        score += 0.3;
        matchedPatterns.push(pattern.toString());
        
        // Log immediately if SQL injection detected
        if (score >= 0.6) {
          await this.logThreat(event, 'SQL_INJECTION', pattern.toString());
        }
      }
    }
    
    // Additional heuristic checks
    if (event.body.includes('password') && event.body.includes('OR')) {
      score += 0.2;
    }
    
    if (event.queryString.includes('select') && event.queryString.includes('from')) {
      score += 0.4;
    }
    
    return Math.min(score, 1.0);
  }
  
  private async detectDDoS(event: SecurityEvent): Promise<number> {
    const now = Date.now();
    const windowKey = `rate:${event.ip}:${Math.floor(now / 60000)}`; // 1-minute window
    
    // Increment request count
    const count = await redis.incr(windowKey);
    if (count === 1) {
      await redis.expire(windowKey, 120); // 2-minute expiry
    }
    
    // Check burst patterns
    const burstKey = `burst:${event.ip}`;
    const burstCount = await redis.incr(burstKey);
    if (burstCount === 1) {
      await redis.expire(burstKey, 10); // 10-second window
    }
    
    let score = 0;
    
    // Rate-based scoring
    if (count > 300) score += 1.0; // > 300 req/min = DDoS
    else if (count > 150) score += 0.8; // > 150 req/min = Suspicious
    else if (count > 60) score += 0.5; // > 60 req/min = Rate limit
    else if (count > 30) score += 0.2; // > 30 req/min = Watch
    
    // Burst scoring
    if (burstCount > 50) score += 0.5; // > 50 req in 10s
    else if (burstCount > 20) score += 0.3;
    
    // Log if suspicious
    if (score > 0.7) {
      await this.logThreat(event, 'DDOS_ATTACK', `Rate: ${count}/min, Burst: ${burstCount}/10s`);
    }
    
    return Math.min(score, 1.0);
  }
  
  private async detectBotBehavior(event: SecurityEvent): Promise<number> {
    let score = 0;
    
    // User-Agent analysis
    for (const pattern of BOT_PATTERNS) {
      if (pattern.test(event.userAgent)) {
        score += 0.6;
        await this.logThreat(event, 'BOT_DETECTED', `Pattern: ${pattern.toString()}`);
        break;
      }
    }
    
    // Missing human-like indicators
    if (!event.userAgent.includes('Mozilla')) {
      score += 0.3;
    }
    
    if (!event.userAgent.includes('AppleWebKit') && !event.userAgent.includes('Gecko')) {
      score += 0.2;
    }
    
    // Header analysis
    if (!event.headers['accept-language']) {
      score += 0.1;
    }
    
    // Behavioral patterns
    const behaviorKey = `behavior:${event.ip}`;
    const behavior = await redis.get(behaviorKey);
    
    if (behavior) {
      const data = JSON.parse(behavior);
      
      // Too fast navigation (human can't click that fast)
      if (data.lastRequest && (event.timestamp - data.lastRequest) < 100) {
        score += 0.3;
      }
      
      // Predictable patterns (bots are too regular)
      if (data.requestTimes && data.requestTimes.length > 5) {
        const intervals = data.requestTimes.slice(1).map((t: number, i: number) => 
          t - data.requestTimes[i]
        );
        const avgInterval = intervals.reduce((a: number, b: number) => a + b, 0) / intervals.length;
        const variance = intervals.reduce((a: number, b: number) => a + Math.pow(b - avgInterval, 2), 0) / intervals.length;
        
        // Low variance = bot-like regularity
        if (variance < 100) { // Less than 100ms variance
          score += 0.3;
        }
      }
    }
    
    // Update behavior tracking
    await redis.setex(behaviorKey, 300, JSON.stringify({
      lastRequest: event.timestamp,
      requestTimes: behavior ? [...JSON.parse(behavior).requestTimes.slice(-9), event.timestamp] : [event.timestamp],
    }));
    
    return Math.min(score, 1.0);
  }
  
  private async detectBehavioralAnomaly(event: SecurityEvent): Promise<number> {
    // Check for unusual patterns
    const anomalyKey = `anomaly:${event.userId || event.ip}`;
    const history = await redis.get(anomalyKey);
    let score = 0;
    
    if (history) {
      const data = JSON.parse(history);
      
      // Geographic anomaly (user suddenly from different country)
      if (data.country && data.country !== event.country) {
        score += 0.4;
      }
      
      // Time-based anomaly (access at unusual hours)
      const hour = new Date(event.timestamp).getHours();
      if (hour < 5 || hour > 23) { // Late night access
        score += 0.2;
      }
      
      // Path anomaly (accessing admin endpoints)
      if (event.path.includes('/admin') && !data.isAdmin) {
        score += 0.5;
        await this.logThreat(event, 'UNAUTHORIZED_ADMIN_ACCESS', event.path);
      }
    }
    
    // Update history
    await redis.setex(anomalyKey, 86400, JSON.stringify({
      country: event.country,
      lastPath: event.path,
      isAdmin: event.userId ? await this.checkIsAdmin(event.userId) : false,
    }));
    
    return score;
  }
  
  private async checkIsAdmin(userId: string): Promise<boolean> {
    const cacheKey = `admin:${userId}`;
    const cached = await redis.get(cacheKey);
    
    if (cached !== null) {
      return cached === 'true';
    }
    
    const { data } = await supabase
      .from('admins')
      .select('id')
      .eq('user_id', userId)
      .single();
    
    const isAdmin = !!data;
    await redis.setex(cacheKey, 3600, isAdmin.toString());
    
    return isAdmin;
  }
  
  private async autoBan(
    event: SecurityEvent, 
    riskScore: number,
    reasons: string[]
  ): Promise<void> {
    const banDuration = 86400; // 24 hours default
    const hwidBanDuration = 86400 * 7; // 7 days for HWID
    
    const banData = {
      ip_address: event.ip,
      hwid: event.hwid,
      user_id: event.userId,
      reason: reasons.join(', '),
      threat_score: riskScore,
      banned_at: new Date().toISOString(),
      expires_at: new Date(Date.now() + banDuration * 1000).toISOString(),
      evidence: {
        userAgent: event.userAgent,
        path: event.path,
        queryString: event.queryString,
        body: event.body.substring(0, 1000), // Truncated
        headers: event.headers,
        country: event.country,
        city: event.city,
      },
      auto_ban: true,
    };
    
    // Redis bans (immediate effect)
    await redis.setex(`ban:ip:${event.ip}`, banDuration, '1');
    
    if (event.hwid) {
      await redis.setex(`ban:hwid:${event.hwid}`, hwidBanDuration, '1');
    }
    
    if (event.userId) {
      await redis.setex(`ban:user:${event.userId}`, banDuration, '1');
    }
    
    // Persist to database
    await supabase.from('security_bans').insert(banData);
    
    // Send alert to admins
    await this.sendAdminAlert({
      type: 'SECURITY_AUTO_BAN',
      severity: 'HIGH',
      message: `Auto-ban triggered for IP ${event.ip}`,
      details: banData,
    });
  }
  
  private async applyRateLimit(event: SecurityEvent, requestsPerMinute: number): Promise<void> {
    const key = `ratelimit:${event.ip}`;
    await redis.setex(key, 60, requestsPerMinute.toString());
  }
  
  private async logThreat(
    event: SecurityEvent,
    type: string,
    details: string
  ): Promise<void> {
    await supabase.from('security_threats').insert({
      request_id: event.requestId,
      ip_address: event.ip,
      user_id: event.userId,
      hwid: event.hwid,
      threat_type: type,
      pattern_matched: details,
      request_path: event.path,
      request_method: event.method,
      user_agent: event.userAgent,
      country: event.country,
      city: event.city,
      timestamp: new Date().toISOString(),
    });
  }
  
  private async logSecurityEvent(
    event: SecurityEvent,
    decision: SecurityDecision,
    scores: Record<string, number>
  ): Promise<void> {
    // Only log significant events to avoid database overload
    if (decision.riskScore > 0.3 || decision.action !== 'ALLOW') {
      await supabase.from('security_events').insert({
        request_id: event.requestId,
        ip_address: event.ip,
        user_id: event.userId,
        hwid: event.hwid,
        action: decision.action,
        reason: decision.reason,
        risk_score: decision.riskScore,
        scores: scores,
        path: event.path,
        method: event.method,
        timestamp: new Date().toISOString(),
      });
    }
  }
  
  private async sendAdminAlert(alert: {
    type: string;
    severity: string;
    message: string;
    details: unknown;
  }): Promise<void> {
    // Store in database for dashboard
    await supabase.from('security_alerts').insert({
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      details: alert.details,
      created_at: new Date().toISOString(),
      acknowledged: false,
    });
    
    // Could also send to Slack/Discord/Email
    // await notifySlack(alert);
  }
}

/**
 * Main handler
 */
serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  
  // Only allow POST requests
  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
  
  try {
    const body = await req.json();
    
    // Extract security event from request
    const event: SecurityEvent = {
      requestId: body.requestId || crypto.randomUUID(),
      ip: body.ip || req.headers.get('cf-connecting-ip') || 'unknown',
      userAgent: body.userAgent || req.headers.get('user-agent') || 'unknown',
      timestamp: Date.now(),
      method: body.method || 'GET',
      path: body.path || '/',
      queryString: body.queryString || '',
      body: body.body || '',
      headers: Object.fromEntries(req.headers.entries()),
      userId: body.userId,
      hwid: body.hwid || req.headers.get('x-hwid'),
      country: body.country || req.headers.get('cf-ipcountry'),
      city: body.city,
    };
    
    // Run security analysis
    const analyzer = new SecurityAnalyzer();
    const decision = await analyzer.analyze(event);
    
    return new Response(
      JSON.stringify(decision),
      { 
        status: 200, 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'X-Security-Action': decision.action,
          'X-Security-Score': decision.riskScore.toString(),
        } 
      }
    );
  } catch (error) {
    console.error('Security analyzer error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Internal server error',
        action: 'ALLOW', // Fail open to avoid blocking legitimate users
        reason: 'Analyzer error',
        riskScore: 0,
      }),
      { 
        status: 200, // Return 200 to not break the flow
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
