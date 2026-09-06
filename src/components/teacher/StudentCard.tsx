import React from 'react';
import { TrendingUp, TrendingDown, Minus, AlertTriangle, User } from 'lucide-react';
import type { StudentProgress } from '../../types/teacherDashboard';

interface StudentCardProps {
  student: StudentProgress;
  isSelected?: boolean;
  onClick?: (studentId: string) => void;
  compact?: boolean;
}

export function StudentCard({ student, isSelected, onClick, compact = false }: StudentCardProps) {
  const getRiskColor = () => {
    switch (student.riskLevel) {
      case 'high': return 'bg-red-100 border-red-300 text-red-800';
      case 'medium': return 'bg-yellow-100 border-yellow-300 text-yellow-800';
      default: return 'bg-green-100 border-green-300 text-green-800';
    }
  };

  const getTrendIcon = () => {
    if (student.trend === 'up') return <TrendingUp className="w-4 h-4 text-green-600" />;
    if (student.trend === 'down') return <TrendingDown className="w-4 h-4 text-red-600" />;
    return <Minus className="w-4 h-4 text-gray-600" />;
  };

  const getGradeColor = () => {
    if (student.overallGrade >= 85) return 'text-green-600';
    if (student.overallGrade >= 70) return 'text-yellow-600';
    if (student.overallGrade >= 60) return 'text-orange-600';
    return 'text-red-600';
  };

  if (compact) {
    return (
      <div
        onClick={() => onClick?.(student.studentId)}
        className={`
          p-3 rounded-lg border cursor-pointer transition-all
          hover:shadow-md
          ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}
        `}
      >
        <div className="flex items-center gap-3">
          {student.avatar ? (
            <img src={student.avatar} alt={student.name} className="w-10 h-10 rounded-full" loading="lazy" />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
              <User className="w-5 h-5 text-gray-500" />
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className="font-medium text-gray-900 truncate">{student.name}</p>
            <div className="flex items-center gap-2 text-sm">
              <span className={getGradeColor()}>{student.overallGrade.toFixed(1)}%</span>
              {getTrendIcon()}
            </div>
          </div>
          {student.riskLevel !== 'low' && (
            <AlertTriangle className={`w-5 h-5 ${student.riskLevel === 'high' ? 'text-red-500' : 'text-yellow-500'}`} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onClick?.(student.studentId)}
      className={`
        p-4 rounded-xl border-2 cursor-pointer transition-all
        hover:shadow-lg hover:scale-[1.02]
        ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'}
      `}
    >
      <div className="flex items-start gap-4">
        {student.avatar ? (
          <img src={student.avatar} alt={student.name} className="w-16 h-16 rounded-full object-cover" loading="lazy" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center text-white text-xl font-bold">
            {student.name.charAt(0)}
          </div>
        )}
        
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-gray-900">{student.name}</h3>
            <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getRiskColor()}`}>
              {student.riskLevel === 'high' ? 'High Risk' : 
               student.riskLevel === 'medium' ? 'Medium Risk' : 'Safe'}
            </span>
          </div>
          
          <p className="text-sm text-gray-500 mt-1">{student.email}</p>
          
          <div className="flex items-center gap-6 mt-3">
            <div>
              <p className="text-xs text-gray-500">Grade</p>
              <p className={`text-lg font-bold ${getGradeColor()}`}>
                {student.overallGrade.toFixed(1)}%
              </p>
            </div>
            
            <div>
              <p className="text-xs text-gray-500">Trend</p>
              <div className="flex items-center gap-1">
                {getTrendIcon()}
                <span className="text-sm font-medium">
                  {student.trendPercentage > 0 ? '+' : ''}{student.trendPercentage.toFixed(1)}%
                </span>
              </div>
            </div>
            
            <div>
              <p className="text-xs text-gray-500">Last active</p>
              <p className="text-sm font-medium">
                {student.daysSinceActive === 0 ? 'Today' : 
                 student.daysSinceActive === 1 ? 'Yesterday' : 
                 `${student.daysSinceActive} days`}
              </p>
            </div>
          </div>
          
          {student.weakTopics.length > 0 && (
            <div className="mt-3">
              <p className="text-xs text-gray-500 mb-1">Weak areas:</p>
              <div className="flex flex-wrap gap-1">
                {student.weakTopics.slice(0, 3).map((topic, i) => (
                  <span key={i} className="px-2 py-1 bg-red-50 text-red-700 text-xs rounded-full">
                    {topic}
                  </span>
                ))}
                {student.weakTopics.length > 3 && (
                  <span className="px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded-full">
                    +{student.weakTopics.length - 3}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
