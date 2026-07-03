import React from 'react';
import { Shield, AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';

interface RiskIndicatorProps {
  level: 'low' | 'medium' | 'high';
  score?: number;
  showScore?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const config = {
  low: {
    icon: CheckCircle,
    label: 'Safe',
    color: 'text-green-600',
    bg: 'bg-green-100',
    border: 'border-green-200',
    description: 'Student is in good standing'
  },
  medium: {
    icon: AlertCircle,
    label: 'Medium Risk',
    color: 'text-yellow-600',
    bg: 'bg-yellow-100',
    border: 'border-yellow-200',
    description: 'Needs follow-up'
  },
  high: {
    icon: AlertTriangle,
    label: 'High Risk',
    color: 'text-red-600',
    bg: 'bg-red-100',
    border: 'border-red-200',
    description: 'Immediate intervention required'
  }
};

const sizeConfig = {
  sm: { icon: 16, text: 'text-xs', padding: 'px-2 py-1' },
  md: { icon: 20, text: 'text-sm', padding: 'px-3 py-1.5' },
  lg: { icon: 24, text: 'text-base', padding: 'px-4 py-2' }
};

export function RiskIndicator({ 
  level, 
  score, 
  showScore = false,
  size = 'md' 
}: RiskIndicatorProps) {
  const style = config[level];
  const Icon = style.icon;
  const sizeStyle = sizeConfig[size];

  return (
    <div 
      className={`
        inline-flex items-center gap-1.5 rounded-lg
        ${style.bg} ${style.border} border
        ${sizeStyle.padding}
      `}
      title={style.description}
    >
      <Icon 
        className={style.color} 
        size={sizeStyle.icon} 
      />
      <span className={`font-medium ${style.color} ${sizeStyle.text}`}>
        {style.label}
      </span>
      {showScore && score !== undefined && (
        <span className={`${style.color} ${sizeStyle.text} opacity-70`}>
          ({score}/100)
        </span>
      )}
    </div>
  );
}

// Progress bar version
export function RiskProgressBar({ score }: { score: number }) {
  const getColor = () => {
    if (score < 30) return 'bg-green-500';
    if (score < 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getLabel = () => {
    if (score < 30) return 'Low';
    if (score < 60) return 'Medium';
    return 'High';
  };

  return (
    <div className="w-full">
      <div className="flex justify-between text-sm mb-1">
        <span className="text-gray-600">Risk Score</span>
        <span className="font-medium">{getLabel()} ({score}/100)</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div 
          className={`h-full ${getColor()} transition-all duration-500`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}

// Risk summary card
export function RiskSummaryCard({ 
  highRisk, 
  mediumRisk, 
  lowRisk,
  total 
}: { 
  highRisk: number; 
  mediumRisk: number; 
  lowRisk: number;
  total: number;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
        <Shield className="w-5 h-5 text-blue-600" />
        Risk Level Distribution
      </h3>
      
      <div className="space-y-3">
        {/* High Risk */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <span className="text-sm text-gray-700">High Risk</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-red-500"
                style={{ width: `${(highRisk / total) * 100}%` }}
              />
            </div>
            <span className="text-sm font-medium w-8">{highRisk}</span>
          </div>
        </div>
        
        {/* Medium Risk */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500" />
            <span className="text-sm text-gray-700">Medium Risk</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-yellow-500"
                style={{ width: `${(mediumRisk / total) * 100}%` }}
              />
            </div>
            <span className="text-sm font-medium w-8">{mediumRisk}</span>
          </div>
        </div>
        
        {/* Low Risk */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span className="text-sm text-gray-700">Safe</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div 
                className="h-full bg-green-500"
                style={{ width: `${(lowRisk / total) * 100}%` }}
              />
            </div>
            <span className="text-sm font-medium w-8">{lowRisk}</span>
          </div>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t text-center text-sm text-gray-500">
        Total students: <span className="font-medium text-gray-900">{total}</span>
      </div>
    </div>
  );
}
