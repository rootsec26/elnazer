/**
 * Security Analyzer - Client-side version (no Edge Function needed)
 * Analyzes requests for SQL Injection, DDoS patterns
 */

import { supabase } from './supabase';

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
];

interface SecurityEvent {
  ip?: string;
  userAgent: string;
  path: string;
  queryString?: string;
  body?: string;
  userId?: string;
}

interface SecurityDecision {
  action: 'ALLOW' | 'BLOCK' | 'CHALLENGE';
  reason: string;
  riskScore: number;
}

export class SecurityAnalyzer {
  /**
   * Analyze request for threats
   */
  async analyze(event: SecurityEvent): Promise<SecurityDecision> {
    const scores = await Promise.all([
      this.detectSQLInjection(event),
      this.detectSuspiciousPatterns(event),
    ]);
    
    const totalRisk = Math.min(scores[0] * 0.6 + scores[1] * 0.4, 1.0);
    
    if (totalRisk >= 0.8) {
      await this.logThreat(event, 'HIGH_RISK', totalRisk);
      return {
        action: 'BLOCK',
        reason: 'Suspicious activity detected',
        riskScore: totalRisk,
      };
    }
    
    if (totalRisk >= 0.5) {
      return {
        action: 'CHALLENGE',
        reason: 'Elevated risk',
        riskScore: totalRisk,
      };
    }
    
    return {
      action: 'ALLOW',
      reason: 'Normal',
      riskScore: totalRisk,
    };
  }

  private async detectSQLInjection(event: SecurityEvent): Promise<number> {
    const checkString = `${event.path} ${event.queryString || ''} ${event.body || ''}`.toLowerCase();
    let score = 0;
    
    for (const pattern of SQL_INJECTION_PATTERNS) {
      if (pattern.test(checkString)) {
        score += 0.5;
        await this.logThreat(event, 'SQL_INJECTION_ATTEMPT', score);
      }
    }
    
    return Math.min(score, 1.0);
  }

  private async detectSuspiciousPatterns(event: SecurityEvent): Promise<number> {
    let score = 0;
    
    // Check for bot indicators
    const botPatterns = [
      /HeadlessChrome/i,
      /PhantomJS/i,
      /Selenium/i,
      /Puppeteer/i,
    ];
    
    for (const pattern of botPatterns) {
      if (pattern.test(event.userAgent)) {
        score += 0.4;
      }
    }
    
    // Missing browser indicators
    if (!event.userAgent.includes('Mozilla')) {
      score += 0.3;
    }
    
    return score;
  }

  private async logThreat(event: SecurityEvent, type: string, score: number): Promise<void> {
    try {
      await supabase.from('security_threats').insert({
        threat_type: type,
        request_path: event.path,
        user_agent: event.userAgent,
        user_id: event.userId,
        threat_score: score,
        timestamp: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Failed to log threat:', e);
    }
  }
}

export const securityAnalyzer = new SecurityAnalyzer();
