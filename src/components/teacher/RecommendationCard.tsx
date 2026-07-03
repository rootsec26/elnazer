import React, { useState } from 'react';
import { 
  Play, 
  ThumbsUp, 
  ThumbsDown, 
  Target, 
  Sparkles,
  Clock,
  BookOpen,
  Check
} from 'lucide-react';
import type { VideoRecommendation } from '../../types/teacherDashboard';

interface RecommendationCardProps {
  recommendation: VideoRecommendation;
  onMarkViewed?: (id: string) => void;
  onRate?: (id: string, isHelpful: boolean, feedback?: string) => void;
  showActions?: boolean;
}

export function RecommendationCard({ 
  recommendation, 
  onMarkViewed, 
  onRate,
  showActions = true 
}: RecommendationCardProps) {
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState('');

  const getDifficultyLabel = () => {
    switch (recommendation.difficultyLevel) {
      case 'beginner': return 'Beginner';
      case 'advanced': return 'Advanced';
      default: return 'Intermediate';
    }
  };

  const getDifficultyColor = () => {
    switch (recommendation.difficultyLevel) {
      case 'beginner': return 'bg-green-100 text-green-800';
      case 'advanced': return 'bg-purple-100 text-purple-800';
      default: return 'bg-blue-100 text-blue-800';
    }
  };

  const getSourceIcon = () => {
    switch (recommendation.recommendedBy) {
      case 'ai': return <Sparkles className="w-4 h-4" />;
      case 'teacher': return <BookOpen className="w-4 h-4" />;
      default: return <Target className="w-4 h-4" />;
    }
  };

  const handleRate = (isHelpful: boolean) => {
    if (isHelpful) {
      onRate?.(recommendation.id, true);
    } else {
      setShowFeedback(true);
    }
  };

  const submitFeedback = () => {
    onRate?.(recommendation.id, false, feedback);
    setShowFeedback(false);
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
      {/* Thumbnail */}
      <div className="relative aspect-video bg-gray-100">
        {recommendation.videoThumbnail ? (
          <img 
            src={recommendation.videoThumbnail} 
            alt={recommendation.videoTitle}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Play className="w-12 h-12 text-gray-300" />
          </div>
        )}
        
        {/* Match Score Badge */}
        <div className="absolute top-2 right-2 px-2 py-1 bg-green-500 text-white text-xs font-bold rounded-full">
          {recommendation.matchScore}% match
        </div>
        
        {/* Duration */}
        {recommendation.videoDuration && (
          <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 text-white text-xs rounded">
            {Math.floor(recommendation.videoDuration / 60)}:{String(recommendation.videoDuration % 60).padStart(2, '0')}
          </div>
        )}
      </div>
      
      {/* Content */}
      <div className="p-4">
        <div className="flex items-start gap-2 mb-2">
          {getSourceIcon()}
          <span className="text-xs text-gray-500">
            {recommendation.recommendedBy === 'ai' ? 'AI Recommended' :
             recommendation.recommendedBy === 'teacher' ? 'Teacher Recommended' : 'System Suggestion'}
          </span>
        </div>
        
        <h3 className="font-bold text-gray-900 line-clamp-2 mb-1">
          {recommendation.videoTitle}
        </h3>
        
        {recommendation.courseName && (
          <p className="text-sm text-gray-500 mb-2">{recommendation.courseName}</p>
        )}
        
        {/* Reason */}
        <div className="p-2 bg-blue-50 rounded-lg mb-3">
          <p className="text-xs text-blue-800">
            <Target className="w-3 h-3 inline mr-1" />
            {recommendation.reason}
          </p>
        </div>
        
        {/* Target Weakness */}
        {recommendation.targetWeakness && (
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs text-gray-500">Targets:</span>
            <span className="px-2 py-0.5 bg-red-50 text-red-700 text-xs rounded-full">
              {recommendation.targetWeakness}
            </span>
          </div>
        )}
        
        {/* Difficulty & Est. Time */}
        <div className="flex items-center gap-2 mb-3">
          <span className={`px-2 py-0.5 rounded text-xs ${getDifficultyColor()}`}>
            {getDifficultyLabel()}
          </span>
          {recommendation.estimatedMinutes && (
            <span className="flex items-center gap-1 text-xs text-gray-500">
              <Clock className="w-3 h-3" />
              ~{recommendation.estimatedMinutes} min
            </span>
          )}
        </div>
        
        {/* Actions */}
        {showActions && (
          <div className="flex items-center gap-2 pt-3 border-t">
            {!recommendation.isViewed ? (
              <button
                onClick={() => onMarkViewed?.(recommendation.id)}
                className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                <Play className="w-4 h-4" />
                Watch
              </button>
            ) : (
              <div className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-100 text-green-700 rounded-lg text-sm">
                <Check className="w-4 h-4" />
                Watched
              </div>
            )}
            
            {recommendation.isViewed && recommendation.isHelpful === undefined && (
              <>
                <button
                  onClick={() => handleRate(true)}
                  className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                  title="Helpful"
                >
                  <ThumbsUp className="w-5 h-5" />
                </button>
                <button
                  onClick={() => handleRate(false)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Not helpful"
                >
                  <ThumbsDown className="w-5 h-5" />
                </button>
              </>
            )}
            
            {recommendation.isHelpful !== undefined && (
              <div className={`
                p-2 rounded-lg
                ${recommendation.isHelpful ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'}
              `}>
                {recommendation.isHelpful ? <ThumbsUp className="w-5 h-5" /> : <ThumbsDown className="w-5 h-5" />}
              </div>
            )}
          </div>
        )}
        
        {/* Feedback Form */}
        {showFeedback && (
          <div className="mt-3 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-700 mb-2">Why was this video not helpful?</p>
            <textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full px-3 py-2 text-sm border rounded-lg resize-none"
              rows={2}
              placeholder="Write your feedback here..."
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={submitFeedback}
                className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
              >
                Submit
              </button>
              <button
                onClick={() => setShowFeedback(false)}
                className="px-3 py-1.5 text-gray-600 text-sm hover:bg-gray-100 rounded-lg"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        
        {/* Teacher Notes */}
        {recommendation.teacherNotes && (
          <div className="mt-3 p-2 bg-yellow-50 rounded-lg">
            <p className="text-xs text-yellow-800">
              <span className="font-medium">Teacher Note:</span> {recommendation.teacherNotes}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
