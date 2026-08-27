import React, { useState } from 'react';
import { 
  Users, 
  Bell, 
  Video, 
  TrendingUp, 
  AlertTriangle,
  Search,
  Filter,
  RefreshCw,
  Sparkles,
  Check
} from 'lucide-react';
import { 
  useTeacherDashboardStats,
  useTeacherStudents,
  useTeacherAlerts,
  useTeacherActions
} from '../../hooks/useTeacherDashboard';
import { 
  StudentCard, 
  AlertCard, 
  RiskSummaryCard,
  RiskIndicator
} from '../../components/teacher';
import type { StudentFilter, AlertFilter, AlertSeverity } from '../../types/teacherDashboard';

export function TeacherDashboard() {
  // State
  const [selectedStudent, setSelectedStudent] = useState<string | null>(null);
  const [studentFilter, setStudentFilter] = useState<StudentFilter>({});
  const [alertFilter, setAlertFilter] = useState<AlertFilter>({ isRead: false });
  const [activeTab, setActiveTab] = useState<'overview' | 'students' | 'alerts'>('overview');

  // Data
  const { stats, loading: statsLoading, refetch: refetchStats } = useTeacherDashboardStats();
  const { students, loading: studentsLoading } = useTeacherStudents(studentFilter, 'riskScore', 'desc');
  const { 
    alerts, 
    loading: alertsLoading, 
    unreadCount, 
    criticalCount,
    markAsRead,
    dismissAlert,
    markAllAsRead
  } = useTeacherAlerts(alertFilter);
  const { generateAllRecommendations } = useTeacherActions();

  // Loading state
  if (statsLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <h1 className="text-xl font-bold text-gray-900">Teacher Dashboard</h1>
              <span className="text-sm text-gray-500">|</span>
              <span className="text-sm text-gray-600">Masar X Platform</span>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Quick Stats */}
              <div className="flex items-center gap-4 mr-4">
                <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-lg">
                  <Users className="w-4 h-4 text-blue-600" />
                  <span className="text-sm font-medium text-blue-900">
                    {stats?.totalStudents} students
                  </span>
                </div>
                
                {criticalCount > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 rounded-lg animate-pulse">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    <span className="text-sm font-medium text-red-900">
                      {criticalCount} critical
                    </span>
                  </div>
                )}
                
                {unreadCount > 0 && (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-yellow-50 rounded-lg">
                    <Bell className="w-4 h-4 text-yellow-600" />
                    <span className="text-sm font-medium text-yellow-900">
                      {unreadCount} alerts
                    </span>
                  </div>
                )}
              </div>
              
              <button
                onClick={() => refetchStats()}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                title="Refresh"
              >
                <RefreshCw className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-xl w-fit">
          {[
            { id: 'overview', label: 'Overview', icon: TrendingUp },
            { id: 'students', label: 'Students', icon: Users },
            { id: 'alerts', label: 'Alerts', icon: Bell }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`
                flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all
                ${activeTab === tab.id 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-gray-600 hover:text-gray-900'
                }
              `}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.id === 'alerts' && unreadCount > 0 && (
                <span className="px-1.5 py-0.5 bg-red-500 text-white text-xs rounded-full">
                  {unreadCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                title="Total Students"
                value={stats?.totalStudents || 0}
                icon={Users}
                color="blue"
              />
              <StatCard
                title="High Risk Students"
                value={stats?.criticalStudents || 0}
                icon={AlertTriangle}
                color="red"
                trend={stats?.criticalStudents ? 'needs_attention' : 'good'}
              />
              <StatCard
                title="Unread Alerts"
                value={stats?.unreadAlerts || 0}
                icon={Bell}
                color="yellow"
              />
              <StatCard
                title="Class Average"
                value={`${stats?.classAverage?.toFixed(1) || 0}%`}
                icon={TrendingUp}
                color="green"
                trend={stats?.classTrend}
              />
            </div>

            {/* Risk Distribution */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-1">
                <RiskSummaryCard
                  highRisk={stats?.criticalStudents || 0}
                  mediumRisk={stats?.atRiskStudents ? stats.atRiskStudents - (stats.criticalStudents || 0) : 0}
                  lowRisk={(stats?.totalStudents || 0) - (stats?.atRiskStudents || 0)}
                  total={stats?.totalStudents || 1}
                />
              </div>
              
              {/* Recent Alerts */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-gray-900 flex items-center gap-2">
                    <Bell className="w-5 h-5 text-blue-600" />
                    Recent Alerts
                  </h3>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
                
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {alertsLoading ? (
                    <div className="text-center py-8 text-gray-500">Loading...</div>
                  ) : alerts.slice(0, 5).map(alert => (
                    <AlertCard
                      key={alert.id}
                      alert={alert}
                      onMarkRead={markAsRead}
                      onDismiss={dismissAlert}
                      compact
                    />
                  ))}
                  
                  {alerts.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      <Bell className="w-12 h-12 mx-auto mb-2 text-gray-300" />
                      <p>No new alerts</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Students Tab */}
        {activeTab === 'students' && (
          <div className="space-y-6">
            {/* Filters */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Filter className="w-5 h-5 text-gray-400" />
                  <span className="text-sm font-medium text-zinc-300">Filter:</span>
                </div>
                
                <select
                  value={studentFilter.riskLevel?.join(',') || ''}
                  onChange={(e) => setStudentFilter(prev => ({
                    ...prev,
                    riskLevel: e.target.value ? e.target.value.split(',') as any : undefined
                  }))}
                  className="px-3 py-1.5 border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm"
                >
                  <option value="" className="bg-zinc-900 text-zinc-100">All Levels</option>
                  <option value="high" className="bg-zinc-900 text-zinc-100">High Risk</option>
                  <option value="medium" className="bg-zinc-900 text-zinc-100">Medium Risk</option>
                  <option value="low" className="bg-zinc-900 text-zinc-100">Safe</option>
                </select>
                
                <select
                  value={studentFilter.trend?.join(',') || ''}
                  onChange={(e) => setStudentFilter(prev => ({
                    ...prev,
                    trend: e.target.value ? e.target.value.split(',') as any : undefined
                  }))}
                  className="px-3 py-1.5 border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm"
                >
                  <option value="" className="bg-zinc-900 text-zinc-100">All Trends</option>
                  <option value="down" className="bg-zinc-900 text-zinc-100">Declining 📉</option>
                  <option value="stable" className="bg-zinc-900 text-zinc-100">Stable ➡️</option>
                  <option value="up" className="bg-zinc-900 text-zinc-100">Improving 📈</option>
                </select>
                
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Search student..."
                    value={studentFilter.searchQuery || ''}
                    onChange={(e) => setStudentFilter(prev => ({
                      ...prev,
                      searchQuery: e.target.value
                    }))}
                    className="px-3 py-1.5 border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm w-48"
                  />
                </div>
              </div>
            </div>

            {/* Students Grid */}
            {studentsLoading ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {students.map(student => (
                  <StudentCard
                    key={student.studentId}
                    student={student}
                    isSelected={selectedStudent === student.studentId}
                    onClick={setSelectedStudent}
                  />
                ))}
              </div>
            )}
            
            {students.length === 0 && !studentsLoading && (
              <div className="text-center py-12 text-zinc-500">
                <Users className="w-16 h-16 mx-auto mb-4 text-zinc-300" />
                <p className="text-lg">No students match the filters</p>
              </div>
            )}
          </div>
        )}

        {/* Alerts Tab */}
        {activeTab === 'alerts' && (
          <div className="space-y-6">
            {/* Alert Filters */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium text-zinc-300">Filter:</span>
                
                <select
                  value={alertFilter.severity?.join(',') || ''}
                  onChange={(e) => setAlertFilter(prev => ({
                    ...prev,
                    severity: e.target.value ? e.target.value.split(',') as AlertSeverity[] : undefined
                  }))}
                  className="px-3 py-1.5 border border-zinc-800 bg-zinc-900 text-zinc-100 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg text-sm"
                >
                  <option value="" className="bg-zinc-900 text-zinc-100">All Levels</option>
                  <option value="critical" className="bg-zinc-900 text-zinc-100">Critical 🔴</option>
                  <option value="warning" className="bg-zinc-900 text-zinc-100">Warning 🟡</option>
                  <option value="info" className="bg-zinc-900 text-zinc-100">Info 🔵</option>
                </select>
                
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={alertFilter.isRead === false}
                    onChange={(e) => setAlertFilter(prev => ({
                      ...prev,
                      isRead: e.target.checked ? false : undefined
                    }))}
                    className="rounded border-gray-300"
                  />
                  <span className="text-sm text-zinc-300">Unread only</span>
                </label>
                
                {unreadCount > 0 && (
                  <button
                    onClick={markAllAsRead}
                    className="ml-auto flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    Mark all as read
                  </button>
                )}
              </div>
            </div>

            {/* Alerts List */}
            <div className="space-y-3">
              {alertsLoading ? (
                <div className="text-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto" />
                </div>
              ) : alerts.map(alert => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  onMarkRead={markAsRead}
                  onDismiss={dismissAlert}
                />
              ))}
              
              {alerts.length === 0 && !alertsLoading && (
                <div className="text-center py-12 text-zinc-500">
                  <Bell className="w-16 h-16 mx-auto mb-4 text-zinc-300" />
                  <p className="text-lg">No alerts</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

// Helper Component: Stat Card
function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  color,
  trend 
}: { 
  title: string; 
  value: string | number; 
  icon: any; 
  color: 'blue' | 'red' | 'yellow' | 'green';
  trend?: 'up' | 'down' | 'stable' | 'needs_attention' | 'good';
}) {
  const colors = {
    blue: 'bg-blue-50 text-blue-600',
    red: 'bg-red-50 text-red-600',
    yellow: 'bg-yellow-50 text-yellow-600',
    green: 'bg-green-50 text-green-600'
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-zinc-300">{title}</p>
          <p className="text-2xl font-bold text-zinc-100 mt-1">{value}</p>
        </div>
        <div className={`p-3 rounded-lg ${colors[color]}`}>
          <Icon className="w-6 h-6" />
        </div>
      </div>
      
      {trend && (
        <div className="mt-3 pt-3 border-t">
          <span className={`
            text-sm
            ${trend === 'up' || trend === 'good' ? 'text-green-600' :
              trend === 'down' || trend === 'needs_attention' ? 'text-red-600' : 
              'text-gray-500'}
          `}>
            {trend === 'up' && '📈 Improving'}
            {trend === 'down' && '📉 Declining'}
            {trend === 'needs_attention' && '⚠️ Needs Attention'}
            {trend === 'good' && '✅ Good'}
            {trend === 'stable' && '➡️ Stable'}
          </span>
        </div>
      )}
    </div>
  );
}
