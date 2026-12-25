import React from "react";
import { motion } from "@/lib/motion";
import { Card, CardContent } from "../ui";
import { useLanguage } from "../../contexts/LanguageContext";
import { getDateLocale } from "../../lib/formatDate";
import {
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

// Enhanced Charts Components
export const CurriculumCompletionChart: React.FC<{ courseProgress: any[] }> = ({ courseProgress }) => {
  const { language, t, dir } = useLanguage();
  const data = courseProgress.map(course => ({
    name: course.course_title.length > 15 ? course.course_title.substring(0, 15) + '...' : course.course_title,
    completed: course.completed_content,
    total: course.total_content,
    percentage: course.progress_percentage
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 20 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
          <XAxis type="number" domain={[0, 100]} stroke="#6B7280" tick={{ fill: '#6B7280' }} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="name" stroke="#6B7280" tick={{ fill: '#6B7280', fontSize: 11 }} width={100} />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number, name: string) => [`${value}%`, language === "ar" ? 'التقدم' : 'Progress']}
            labelStyle={{ color: '#F59E0B' }}
          />
          <Bar dataKey="percentage" radius={[0, 4, 4, 0]}>
            {data.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={entry.percentage >= 80 ? '#10B981' : entry.percentage >= 50 ? '#F59E0B' : '#3B82F6'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const ExamPerformanceRadar: React.FC<{ scores: number[] }> = ({ scores }) => {
  const { language, t, dir } = useLanguage();
  // Generate mock subject data if no scores available
  const subjects = language === "ar" ? ['الرياضيات', 'الفيزياء', 'الكيمياء', 'الأحياء', 'التاريخ'] : ['Mathematics', 'Physics', 'Chemistry', 'Biology', 'History'];
  const data = subjects.map((subject, idx) => ({
    subject,
    score: scores[idx] || Math.floor(Math.random() * 40) + 60,
    fullMark: 100
  }));

  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke="rgba(255,255,255,0.1)" />
          <PolarAngleAxis dataKey="subject" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
          <Radar
            name={language === "ar" ? "مستواك" : "Your Performance"}
            dataKey="score"
            stroke="#F59E0B"
            strokeWidth={2}
            fill="#F59E0B"
            fillOpacity={0.3}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number) => [`${value}%`, language === "ar" ? 'الدرجة' : 'Score']}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};

export const StudyTimeDistribution: React.FC<{ studyMinutes: number }> = ({ studyMinutes }) => {
  const { language, t, dir } = useLanguage();
  // Mock distribution data
  const data = [
    { name: language === "ar" ? 'فيديوهات' : 'Videos', value: Math.floor(studyMinutes * 0.6), color: '#F59E0B' },
    { name: language === "ar" ? 'قراءة' : 'Reading', value: Math.floor(studyMinutes * 0.25), color: '#3B82F6' },
    { name: language === "ar" ? 'اختبارات' : 'Quizzes', value: Math.floor(studyMinutes * 0.15), color: '#10B981' },
  ];

  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={50}
            outerRadius={70}
            paddingAngle={5}
            dataKey="value"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: 'rgba(17, 17, 17, 0.95)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              borderRadius: '12px',
              backdropFilter: 'blur(10px)',
            }}
            formatter={(value: number) => [`${value} min`, language === "ar" ? 'الوقت' : 'Time']}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex justify-center gap-4 mt-2">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-1">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="text-xs text-gray-400 dark:text-muted-foreground">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ExamPerformanceTrendChart: React.FC<{ data: { name: string; score: number; date: string }[] }> = ({ data }) => {
  const { language } = useLanguage();
  if (data.length === 0) return null;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <defs>
            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="name" stroke="#6b7280" tick={{ fill: "#6b7280", fontSize: 11 }} />
          <YAxis domain={[0, 100]} stroke="#6b7280" tick={{ fill: "#6b7280" }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "rgba(17, 17, 17, 0.95)",
              border: "1px solid rgba(245, 158, 11, 0.3)",
              borderRadius: "12px",
              backdropFilter: "blur(10px)",
              color: "#fff"
            }}
            formatter={(value: number) => [`${value}%`, "Score"]}
            labelStyle={{ color: '#F59E0B' }}
          />
          <Area
            type="monotone"
            dataKey="score"
            stroke="#10b981"
            fillOpacity={1}
            fill="url(#scoreGradient)"
            strokeWidth={3}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};
