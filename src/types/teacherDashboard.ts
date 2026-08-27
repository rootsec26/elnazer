// ============================================================
// 🎓 Teacher Dashboard Types
// Teacher Dashboard Data Types
// ============================================================

export interface StudentProgress {
  studentId: string;
  name: string;
  avatar?: string;
  email?: string;
  
  // Performance Grades
  overallGrade: number;           // 0-100
  previousGrade?: number;
  trend: 'up' | 'down' | 'stable';
  trendPercentage: number;        // Change percentage
  
  // Risk Indicator
  riskScore: number;              // 0-100
  riskLevel: 'low' | 'medium' | 'high';
  
  // Activity
  lastActiveAt?: string;
  daysSinceActive: number;
  isOnline?: boolean;
  
  // Topics
  weakTopics: string[];
  strongTopics: string[];
  
  // Statistics
  totalQuizzesTaken: number;
  totalAssignmentsCompleted: number;
  completionRate: number;         // Curriculum completion rate
  
  // Prediction
  predictedFinalGrade?: number;
  predictionConfidence?: number;
  
  // Settings
  isMonitored: boolean;
  teacherNotes?: string;
  
  // Last Alert
  lastAlert?: TeacherAlert;
  
  // Detailed Analytics
  analytics?: StudentAnalyticsDetail;
}

export interface StudentAnalyticsDetail {
  // Performance by Topic
  subjectPerformance: SubjectPerformance[];
  
  // Grade History
  gradeHistory: GradePoint[];
  
  // Study Time
  studyTimeStats: {
    totalHours: number;
    avgDailyHours: number;
    mostActiveDay: string;
    mostActiveHour: number;
  };
  
  // Strengths and Weaknesses
  skillBreakdown: {
    skill: string;
    level: 'weak' | 'average' | 'strong';
    score: number;
  }[];
}

export interface SubjectPerformance {
  subjectId: string;
  subjectName: string;
  currentGrade: number;
  previousGrade?: number;
  trend: 'up' | 'down' | 'stable';
  weakTopics: string[];
  strongTopics: string[];
  completionRate: number;
}

export interface GradePoint {
  date: string;
  score: number;
  quizName?: string;
  maxScore: number;
}

// ============================================================
// 🚨 Teacher Alerts
// ============================================================

export type AlertType = 
  | 'grade_drop'           // Grade drop
  | 'inactivity'           // Inactivity
  | 'quiz_failure'         // Quiz failure
  | 'no_improvement'       // No improvement
  | 'assignment_missing'   // Missing assignment
  | 'risk_level_change';   // Risk level change

export type AlertSeverity = 'info' | 'warning' | 'critical';

export interface TeacherAlert {
  id: string;
  teacherId: string;
  studentId: string;
  studentName?: string;
  studentAvatar?: string;
  type: AlertType;
  message: string;
  severity: AlertSeverity;
  suggestedAction: string;
  
  // Links
  relatedQuizId?: string;
  relatedSubjectId?: string;
  
  // Status
  isRead: boolean;
  isDismissed: boolean;
  readAt?: string;
  
  // Metadata
  metadata: AlertMetadata;
  
  createdAt: string;
}

export interface AlertMetadata {
  // For grade drops
  zScore?: number;
  currentGrade?: number;
  meanGrade?: number;
  stdDeviation?: number;
  trend?: string;
  confidence?: number;
  
  // For inactivity
  daysInactive?: number;
  lastActive?: string;
  
  // For risk level
  riskScore?: number;
  riskLevel?: string;
  previousLevel?: string;
  
  // General
  [key: string]: any;
}

// ============================================================
// 🎬 Video Recommendations
// ============================================================

export type RecommendationSource = 'ai' | 'teacher' | 'system';

export interface VideoRecommendation {
  id: string;
  studentId: string;
  videoId: string;
  teacherId?: string;
  
  // Video Data
  videoTitle: string;
  videoThumbnail?: string;
  videoDuration?: number;
  estimatedMinutes?: number;     // Estimated watch/completion time
  courseName?: string;
  difficultyLevel?: 'beginner' | 'intermediate' | 'advanced';
  
  // Recommendation Info
  reason: string;
  matchScore: number;           // 0-100
  targetWeakness: string;         // Target weakness
  matchingTopics: string[];       // Matching topics
  recommendedBy: RecommendationSource;
  priority: number;
  
  // Status
  isViewed: boolean;
  viewedAt?: string;
  isHelpful?: boolean;            // Student rating
  helpfulFeedback?: string;
  
  // Teacher Notes
  teacherNotes?: string;
  
  // Validity
  expiresAt?: string;
  createdAt: string;
}

// ============================================================
// 📊 Dashboard Stats & Summaries
// ============================================================

export interface TeacherDashboardStats {
  // Students
  totalStudents: number;
  activeStudents: number;         // Active today
  atRiskStudents: number;         // Risk level medium/high
  criticalStudents: number;       // Risk level high
  
  // Alerts
  totalAlerts: number;
  unreadAlerts: number;
  criticalAlerts: number;
  warningAlerts: number;
  
  // Recommendations
  totalRecommendations: number;
  pendingRecommendations: number;
  viewedRecommendations: number;
  viewRate: number;               // View rate
  
  // General Performance
  classAverage: number;           // Class average
  classTrend: 'up' | 'down' | 'stable';
  improvementRate: number;        // Improvement rate
}

export interface AlertSummary {
  teacherId: string;
  unreadCount: number;
  criticalUnread: number;
  warningUnread: number;
  totalAlerts: number;
  lastAlertAt?: string;
}

export interface StudentWithAlert extends StudentProgress {
  lastAlert?: TeacherAlert;
}

// ============================================================
// 🔧 Filters & Sorting
// ============================================================

export type StudentSortField = 
  | 'name' 
  | 'overallGrade' 
  | 'riskScore' 
  | 'lastActive' 
  | 'trend';

export type StudentFilter = {
  riskLevel?: ('low' | 'medium' | 'high')[];
  trend?: ('up' | 'down' | 'stable')[];
  searchQuery?: string;
  isMonitored?: boolean;
  hasAlerts?: boolean;
  minGrade?: number;
  maxGrade?: number;
};

export type AlertFilter = {
  severity?: AlertSeverity[];
  type?: AlertType[];
  isRead?: boolean;
  dateFrom?: string;
  dateTo?: string;
};

// ============================================================
// 📈 Charts & Visualization Data
// ============================================================

export interface HeatmapDataPoint {
  studentId: string;
  x: number;                      // Topic/Lesson
  y: number;                      // Grade (0-100)
  value: number;                  // Color intensity
  studentName: string;
}

export interface TrendLineData {
  dates: string[];
  grades: number[];
  predicted?: number[];
  confidence?: number[];
}

export interface DistributionData {
  ranges: string[];               // "0-20", "21-40", etc.
  counts: number[];
  percentages: number[];
}

// ============================================================
// 🎯 Actions & Mutations
// ============================================================

export interface CreateAlertPayload {
  studentId: string;
  type: AlertType;
  message: string;
  severity: AlertSeverity;
  suggestedAction?: string;
  metadata?: Record<string, any>;
}

export interface UpdateAnalyticsPayload {
  studentId: string;
  isMonitored?: boolean;
  teacherNotes?: string;
}

export interface CreateRecommendationPayload {
  studentId: string;
  videoId: string;
  reason: string;
  priority?: number;
}

export interface RecommendationFeedback {
  isHelpful: boolean;
  feedback?: string;
}

// ============================================================
// 📱 Real-time Events
// ============================================================

export interface RealtimeAlertEvent {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  alert: TeacherAlert;
}

export interface RealtimeAnalyticsEvent {
  studentId: string;
  changes: Partial<StudentProgress>;
  timestamp: string;
}

// ============================================================
// 🎨 UI Component Props
// ============================================================

export interface StudentCardProps {
  student: StudentProgress;
  isSelected?: boolean;
  onClick?: (studentId: string) => void;
  onAlertClick?: (alert: TeacherAlert) => void;
  compact?: boolean;
}

export interface AlertBadgeProps {
  count: number;
  severity?: AlertSeverity;
  pulse?: boolean;
}

export interface RecommendationCardProps {
  recommendation: VideoRecommendation;
  onMarkViewed?: (id: string) => void;
  onRate?: (id: string, isHelpful: boolean, feedback?: string) => void;
  showActions?: boolean;
}

export interface RiskIndicatorProps {
  level: 'low' | 'medium' | 'high';
  score?: number;
  showScore?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

// ============================================================
// ✅ Type Guards
// ============================================================

export function isValidAlertType(type: string): type is AlertType {
  return ['grade_drop', 'inactivity', 'quiz_failure', 'no_improvement', 
          'assignment_missing', 'risk_level_change'].includes(type);
}

export function isValidSeverity(severity: string): severity is AlertSeverity {
  return ['info', 'warning', 'critical'].includes(severity);
}

export function isHighRisk(student: StudentProgress): boolean {
  return student.riskLevel === 'high' || student.riskScore >= 60;
}

export function hasDecliningTrend(student: StudentProgress): boolean {
  return student.trend === 'down' && student.trendPercentage > 5;
}
