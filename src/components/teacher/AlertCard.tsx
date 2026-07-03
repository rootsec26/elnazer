import React from 'react';
import { 
  AlertTriangle, 
  TrendingDown, 
  Clock, 
  X, 
  Check, 
  CheckCircle,
  AlertCircle,
  Info
} from 'lucide-react';
import type { TeacherAlert, AlertSeverity, AlertType } from '../../types/teacherDashboard';

interface AlertCardProps {
  alert: TeacherAlert;
  onMarkRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
  compact?: boolean;
}

const alertIcons: Record<AlertType, React.ReactNode> = {
  grade_drop: <TrendingDown className="w-5 h-5" />,
  inactivity: <Clock className="w-5 h-5" />,
  quiz_failure: <AlertTriangle className="w-5 h-5" />,
  no_improvement: <AlertCircle className="w-5 h-5" />,
  assignment_missing: <AlertCircle className="w-5 h-5" />,
  risk_level_change: <AlertTriangle className="w-5 h-5" />
};

const alertTitles: Record<AlertType, string> = {
  grade_drop: 'Performance Drop',
  inactivity: 'Inactivity',
  quiz_failure: 'Quiz Failure',
  no_improvement: 'No Improvement',
  assignment_missing: 'Missing Assignment',
  risk_level_change: 'Risk Level Change'
};

const severityConfig: Record<AlertSeverity, { 
  bg: string; 
  border: string; 
  icon: string;
  badge: string;
}> = {
  critical: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    icon: 'text-red-600',
    badge: 'bg-red-100 text-red-800'
  },
  warning: {
    bg: 'bg-yellow-50',
    border: 'border-yellow-200',
    icon: 'text-yellow-600',
    badge: 'bg-yellow-100 text-yellow-800'
  },
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    icon: 'text-blue-600',
    badge: 'bg-blue-100 text-blue-800'
  }
};

export function AlertCard({ alert, onMarkRead, onDismiss, compact = false }: AlertCardProps) {
  const config = severityConfig[alert.severity];
  const timeAgo = getTimeAgo(alert.createdAt);

  if (compact) {
    return (
      <div className={`
        p-3 rounded-lg border ${config.bg} ${config.border}
        ${alert.isRead ? 'opacity-60' : ''}
      `}>
        <div className="flex items-start gap-3">
          <div className={`${config.icon}`}>
            {alertIcons[alert.type]}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 line-clamp-2">
              {alert.message}
            </p>
            <p className="text-xs text-gray-500 mt-1">{timeAgo}</p>
          </div>
          {!alert.isRead && (
            <button
              onClick={() => onMarkRead?.(alert.id)}
              className="text-gray-400 hover:text-gray-600"
            >
              <Check className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`
      p-4 rounded-xl border-2 ${config.bg} ${config.border}
      ${alert.isRead ? 'opacity-70' : ''}
      transition-all hover:shadow-md
    `}>
      <div className="flex items-start gap-4">
        <div className={`p-2 rounded-lg bg-white ${config.icon}`}>
          {alertIcons[alert.type]}
        </div>
        
        <div className="flex-1">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${config.badge}`}>
                  {alert.severity === 'critical' ? 'Critical' : 
                   alert.severity === 'warning' ? 'Warning' : 'Info'}
                </span>
                <span className="text-xs text-gray-500">{alertTitles[alert.type]}</span>
              </div>
              
              <p className="mt-2 text-gray-900 font-medium">{alert.message}</p>
              
              {alert.studentName && (
                <p className="text-sm text-gray-600 mt-1">
                  Student: <span className="font-medium">{alert.studentName}</span>
                </p>
              )}
              
              {alert.suggestedAction && (
                <div className="mt-3 p-2 bg-white/50 rounded-lg">
                  <p className="text-sm text-gray-700">
                    <span className="font-medium">Suggestion:</span> {alert.suggestedAction}
                  </p>
                </div>
              )}
              
              {alert.metadata?.confidence && (
                <p className="text-xs text-gray-500 mt-2">
                  Confidence: {alert.metadata.confidence}%
                </p>
              )}
            </div>
            
            <div className="flex flex-col gap-2">
              {!alert.isRead ? (
                <button
                  onClick={() => onMarkRead?.(alert.id)}
                  className="p-1.5 text-gray-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                  title="Mark as read"
                >
                  <CheckCircle className="w-5 h-5" />
                </button>
              ) : null}
              
              <button
                onClick={() => onDismiss?.(alert.id)}
                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Dismiss"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <p className="text-xs text-gray-400 mt-3">{timeAgo}</p>
        </div>
      </div>
    </div>
  );
}

function getTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffInMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
  
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
  
  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) return `${diffInHours} hr ago`;
  
  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) return `${diffInDays} days ago`;
  
  return date.toLocaleDateString('en-US');
}
