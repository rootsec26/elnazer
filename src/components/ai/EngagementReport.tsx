import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { Users, Clock, Eye, AlertCircle, Smile, Frown, Meh, TrendingUp, TrendingDown, Activity } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface EngagementReportProps {
  videoId: string;
  courseId?: string;
}

interface EngagementData {
  user_id: string;
  user_name?: string;
  session_id: string;
  total_watch_time: number;
  actual_watch_time: number;
  average_engagement: number;
  max_engagement: number;
  min_engagement: number;
  dominant_emotion: string;
  emotion_breakdown: Record<string, number>;
  gaze_away_incidents: number;
  total_gaze_away_time: number;
  violations_count: number;
  confusing_moments: Array<{ timestamp: number; duration: number; emotion: string }>;
  created_at: string;
}

interface AggregatedStats {
  totalStudents: number;
  averageEngagement: number;
  averageWatchTime: number;
  totalViolations: number;
  dominantEmotion: string;
  engagementTrend: Array<{ time: string; score: number }>;
  emotionDistribution: Array<{ name: string; value: number; color: string }>;
  engagementByStudent: Array<{ name: string; engagement: number; watchTime: number }>;
  confusionPoints: Array<{ timestamp: number; count: number; description: string }>;
}

export const EngagementReport: React.FC<EngagementReportProps> = ({ videoId, courseId }) => {
  const [data, setData] = useState<EngagementData[]>([]);
  const [stats, setStats] = useState<AggregatedStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);

  useEffect(() => {
    fetchEngagementData();
  }, [videoId]);

  const fetchEngagementData = async () => {
    try {
      setLoading(true);
      
      // Fetch from video_engagement_reports
      const { data: reports, error: reportsError } = await supabase
        .from('video_engagement_reports')
        .select('*')
        .eq('video_id', videoId)
        .eq('is_processed', true)
        .order('created_at', { ascending: false });
      
      if (reportsError) throw reportsError;
      
      // Fetch user names
      const userIds = reports?.map(r => r.user_id) || [];
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, display_name')
        .in('id', userIds);
      
      const userMap = new Map(profiles?.map(p => [p.id, p.full_name || p.display_name || 'Unknown']) || []);
      
      const enrichedData: EngagementData[] = (reports || []).map(r => ({
        user_id: r.user_id,
        user_name: userMap.get(r.user_id) || 'Unknown',
        session_id: r.session_id,
        total_watch_time: r.total_watch_time_seconds || 0,
        actual_watch_time: r.actual_watch_time_seconds || 0,
        average_engagement: r.average_engagement_score || 0,
        max_engagement: r.max_engagement_score || 0,
        min_engagement: r.min_engagement_score || 0,
        dominant_emotion: r.dominant_emotion || 'neutral',
        emotion_breakdown: r.emotion_breakdown || {},
        gaze_away_incidents: r.gaze_away_incidents || 0,
        total_gaze_away_time: r.total_gaze_away_seconds || 0,
        violations_count: r.violations_count || 0,
        confusing_moments: r.confusing_moments || [],
        created_at: r.created_at,
      }));
      
      setData(enrichedData);
      calculateStats(enrichedData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateStats = (data: EngagementData[]) => {
    if (data.length === 0) {
      setStats(null);
      return;
    }
    
    // Calculate aggregated statistics
    const totalStudents = data.length;
    const averageEngagement = Math.round(
      data.reduce((sum, d) => sum + d.average_engagement, 0) / totalStudents
    );
    const averageWatchTime = Math.round(
      data.reduce((sum, d) => sum + d.actual_watch_time, 0) / totalStudents
    );
    const totalViolations = data.reduce((sum, d) => sum + d.violations_count, 0);
    
    // Calculate dominant emotion across all students
    const allEmotions: Record<string, number> = {};
    data.forEach(d => {
      Object.entries(d.emotion_breakdown).forEach(([emotion, count]) => {
        allEmotions[emotion] = (allEmotions[emotion] || 0) + (count as number);
      });
    });
    const dominantEmotion = Object.entries(allEmotions)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'neutral';
    
    // Emotion distribution for pie chart
    const emotionColors: Record<string, string> = {
      happy: '#22c55e',
      focused: '#3b82f6',
      neutral: '#6b7280',
      confused: '#f59e0b',
      bored: '#8b5cf6',
      surprised: '#ec4899',
    };
    
    const emotionDistribution = Object.entries(allEmotions)
      .map(([name, value]) => ({
        name: translateEmotion(name),
        value,
        color: emotionColors[name] || '#6b7280',
      }))
      .sort((a, b) => b.value - a.value);
    
    // Engagement by student
    const engagementByStudent = data
      .map(d => ({
        name: d.user_name || d.user_id.slice(0, 8),
        engagement: d.average_engagement,
        watchTime: Math.round(d.actual_watch_time / 60), // in minutes
      }))
      .sort((a, b) => b.engagement - a.engagement);
    
    // Engagement trend (grouped by time)
    const timeGroups: Record<string, number[]> = {};
    data.forEach(d => {
      const hour = new Date(d.created_at).getHours();
      const key = `${hour}:00`;
      if (!timeGroups[key]) timeGroups[key] = [];
      timeGroups[key].push(d.average_engagement);
    });
    
    const engagementTrend = Object.entries(timeGroups)
      .map(([time, scores]) => ({
        time,
        score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      }))
      .sort((a, b) => a.time.localeCompare(b.time));
    
    // Confusion points (aggregated)
    const confusionMap: Record<number, { count: number; descriptions: string[] }> = {};
    data.forEach(d => {
      d.confusing_moments.forEach(m => {
        const minute = Math.floor(m.timestamp / 60);
        if (!confusionMap[minute]) {
          confusionMap[minute] = { count: 0, descriptions: [] };
        }
        confusionMap[minute].count++;
        confusionMap[minute].descriptions.push(`${d.user_name} was confused`);
      });
    });
    
    const confusionPoints = Object.entries(confusionMap)
      .map(([timestamp, info]) => ({
        timestamp: parseInt(timestamp),
        count: info.count,
        description: info.descriptions.slice(0, 3).join(', ') + (info.descriptions.length > 3 ? '...' : ''),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    
    setStats({
      totalStudents,
      averageEngagement,
      averageWatchTime,
      totalViolations,
      dominantEmotion,
      engagementTrend,
      emotionDistribution,
      engagementByStudent,
      confusionPoints,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-500/20 border border-red-500/50 rounded-lg p-4">
        <p className="text-red-400">Error loading report: {error}</p>
      </div>
    );
  }

  if (!stats || data.length === 0) {
    return (
      <div className="text-center py-12 bg-gray-800 rounded-lg">
        <Activity className="w-12 h-12 text-gray-500 mx-auto mb-4" />
        <p className="text-gray-400">No engagement data available for this video</p>
        <p className="text-gray-500 text-sm mt-2">
          The report will appear after students watch the video
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={Users}
          label="Total Students"
          value={stats.totalStudents}
          color="blue"
        />
        <StatCard
          icon={Activity}
          label="Average Engagement"
          value={`${stats.averageEngagement}%`}
          trend={stats.averageEngagement >= 70 ? 'up' : stats.averageEngagement >= 40 ? 'neutral' : 'down'}
          color={stats.averageEngagement >= 70 ? 'green' : stats.averageEngagement >= 40 ? 'yellow' : 'red'}
        />
        <StatCard
          icon={Clock}
          label="Average Watch Time"
          value={formatTime(stats.averageWatchTime)}
          color="purple"
        />
        <StatCard
          icon={AlertCircle}
          label="Violations"
          value={stats.totalViolations}
          color={stats.totalViolations > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Engagement Trend Chart */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-blue-400" />
          Engagement Trend Over Time
        </h3>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={stats.engagementTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="time" stroke="#9ca3af" />
              <YAxis stroke="#9ca3af" domain={[0, 100]} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: 'none' }}
                labelStyle={{ color: '#9ca3af' }}
              />
              <Line
                type="monotone"
                dataKey="score"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Emotion Distribution */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Smile className="w-5 h-5 text-yellow-400" />
            Emotion Distribution
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stats.emotionDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  dataKey="value"
                >
                  {stats.emotionDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#1f2937', border: 'none' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-2 mt-4 justify-center">
            {stats.emotionDistribution.slice(0, 5).map((e) => (
              <span
                key={e.name}
                className="text-xs px-2 py-1 rounded-full"
                style={{ backgroundColor: e.color + '33', color: e.color }}
              >
                {e.name}: {e.value}
              </span>
            ))}
          </div>
        </div>

        {/* Engagement by Student */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-purple-400" />
            Student Engagement (Top 10)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.engagementByStudent.slice(0, 10)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#374151" horizontal={false} />
                <XAxis type="number" stroke="#9ca3af" domain={[0, 100]} />
                <YAxis type="category" dataKey="name" stroke="#9ca3af" width={80} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#1f2937', border: 'none' }}
                  formatter={(value: number) => [`${value}%`, 'Engagement']}
                />
                <Bar dataKey="engagement" fill="#8b5cf6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Confusion Points */}
      {stats.confusionPoints.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-amber-400 mb-4 flex items-center gap-2">
            <Frown className="w-5 h-5" />
            Confusion Points (Needs Review)
          </h3>
          <div className="space-y-3">
            {stats.confusionPoints.map((point, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 bg-amber-500/10 rounded-lg p-3"
              >
                <div className="bg-amber-500 text-amber-950 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                  {idx + 1}
                </div>
                <div>
                  <p className="text-amber-300 font-medium">
                    At minute {point.timestamp} ({formatTime(point.timestamp * 60)})
                  </p>
                  <p className="text-amber-400/70 text-sm">
                    {point.count} student(s) confused at this part
                  </p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-amber-400/60 text-sm mt-4">
            Tip: These parts may need to be re-explained or simplified
          </p>
        </div>
      )}

      {/* Detailed Student List */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Student Details</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-gray-400 text-sm border-b border-gray-700">
                <th className="text-right py-3 px-4">Student</th>
                <th className="text-right py-3 px-4">Engagement</th>
                <th className="text-right py-3 px-4">Watch Time</th>
                <th className="text-right py-3 px-4">Dominant Status</th>
                <th className="text-right py-3 px-4">Gaze Away</th>
                <th className="text-right py-3 px-4">Violations</th>
              </tr>
            </thead>
            <tbody>
              {data.map((student) => (
                <tr
                  key={student.user_id}
                  className="text-gray-300 border-b border-gray-700/50 hover:bg-gray-700/30"
                >
                  <td className="py-3 px-4">{student.user_name}</td>
                  <td className="py-3 px-4">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${
                      student.average_engagement >= 70 ? 'bg-green-500/20 text-green-400' :
                      student.average_engagement >= 40 ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {student.average_engagement}%
                    </span>
                  </td>
                  <td className="py-3 px-4">{formatTime(student.actual_watch_time)}</td>
                  <td className="py-3 px-4">{translateEmotion(student.dominant_emotion)}</td>
                  <td className="py-3 px-4">
                    {student.gaze_away_incidents > 0 ? (
                      <span className="text-red-400">{student.gaze_away_incidents} time(s)</span>
                    ) : (
                      <span className="text-green-400">None</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {student.violations_count > 0 ? (
                      <span className="text-red-400">{student.violations_count}</span>
                    ) : (
                      <span className="text-green-400">0</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// Stat Card Component
interface StatCardProps {
  icon: React.ElementType;
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'neutral';
  color: string;
}

const StatCard: React.FC<StatCardProps> = ({ icon: Icon, label, value, trend, color }) => {
  const colorClasses: Record<string, string> = {
    blue: 'bg-blue-500/20 text-blue-400',
    green: 'bg-green-500/20 text-green-400',
    yellow: 'bg-yellow-500/20 text-yellow-400',
    red: 'bg-red-500/20 text-red-400',
    purple: 'bg-purple-500/20 text-purple-400',
  };
  
  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <div className={`w-10 h-10 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-3`}>
        <Icon className="w-5 h-5" />
      </div>
      <p className="text-gray-400 text-sm">{label}</p>
      <div className="flex items-center gap-2 mt-1">
        <p className="text-2xl font-bold text-white">{value}</p>
        {trend && (
          trend === 'up' ? <TrendingUp className="w-4 h-4 text-green-400" /> :
          trend === 'down' ? <TrendingDown className="w-4 h-4 text-red-400" /> :
          <Meh className="w-4 h-4 text-yellow-400" />
        )}
      </div>
    </div>
  );
};

// Helper functions
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
};

const translateEmotion = (emotion: string): string => {
  const translations: Record<string, string> = {
    happy: 'Happy',
    sad: 'Sad',
    angry: 'Angry',
    surprised: 'Surprised',
    confused: 'Confused',
    bored: 'Bored',
    focused: 'Focused',
    neutral: 'Neutral',
  };
  return translations[emotion] || emotion;
};

export default EngagementReport;
