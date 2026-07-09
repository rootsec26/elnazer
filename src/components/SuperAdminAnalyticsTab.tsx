import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";
import {
  BarChart3,
  Users,
  PlayCircle,
  Trophy,
  Clock,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  Search,
  Filter,
  Download,
  Eye,
  FileText,
} from "lucide-react";
import { Button } from "./ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/Card";

interface Course {
  id: string;
  title: string;
}

interface VideoStats {
  video_id: string;
  video_title: string;
  total_views: number;
  completed_count: number;
  completion_rate: number;
  avg_watch_time: number;
}

interface QuizResult {
  attempt_id: string;
  user_id: string;
  user_email: string;
  user_name: string;
  score: number;
  total_questions: number;
  correct_answers: number;
  wrong_answers: number;
  percentage_score: number;
  time_taken_seconds: number;
  completed_at: string;
}

interface Quiz {
  id: string;
  title: string;
  subject: string;
}

export function SuperAdminAnalyticsTab() {
  const { adminRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"videos" | "quizzes" | "overview">("overview");
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>("");
  const [videoStats, setVideoStats] = useState<VideoStats[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [selectedQuiz, setSelectedQuiz] = useState<string>("");
  const [quizResults, setQuizResults] = useState<QuizResult[]>([]);
  const [coursesProgress, setCoursesProgress] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const isSuperAdmin = adminRole === "super_admin";

  // Load courses and quizzes on mount
  useEffect(() => {
    loadCourses();
    loadQuizzes();
    loadOverview();
  }, []);

  // Load video stats when course selected
  useEffect(() => {
    if (selectedCourse) {
      loadVideoStats(selectedCourse);
    }
  }, [selectedCourse]);

  // Load quiz results when quiz selected
  useEffect(() => {
    if (selectedQuiz) {
      loadQuizResults(selectedQuiz);
    }
  }, [selectedQuiz]);

  const loadCourses = async () => {
    const { data } = await supabase.from("courses").select("id, title").order("title");
    if (data) setCourses(data);
  };

  const loadQuizzes = async () => {
    const { data } = await supabase.from("quizzes").select("id, title, subject").order("title");
    if (data) setQuizzes(data);
  };

  const loadOverview = async () => {
    setLoading(true);
    // Fetch courses with enrollment counts (replaces deprecated get_all_courses_progress RPC)
    const { data: coursesData } = await supabase
      .from("courses")
      .select("id, title")
      .order("title");

    if (coursesData) {
      const courseIds = coursesData.map((c: any) => c.id);

      // Fetch enrollment counts for all courses in parallel
      const enrollmentResults = await Promise.all(
        courseIds.map(async (courseId: string) => {
          const { count } = await supabase
            .from("enrollments")
            .select("*", { count: "exact", head: true })
            .eq("course_id", courseId)
            .eq("status", "active");
          return { courseId, count: count || 0 };
        })
      );

      const enrollmentMap = new Map(enrollmentResults.map(e => [e.courseId, e.count]));

      // Fetch video counts for all courses in parallel
      const videoResults = await Promise.all(
        courseIds.map(async (courseId: string) => {
          const { count } = await supabase
            .from("course_videos")
            .select("*", { count: "exact", head: true })
            .eq("course_id", courseId);
          return { courseId, count: count || 0 };
        })
      );

      const videoMap = new Map(videoResults.map(v => [v.courseId, v.count]));

      setCoursesProgress(
        coursesData.map((c: any) => ({
          course_id: c.id,
          course_title: c.title,
          total_students: enrollmentMap.get(c.id) || 0,
          total_videos: videoMap.get(c.id) || 0,
        }))
      );
    }
    setLoading(false);
  };

  const loadVideoStats = async (courseId: string) => {
    setLoading(true);
    const { data, error } = await supabase.rpc("get_course_video_stats", {
      p_course_id: courseId,
    });
    if (!error && data) {
      setVideoStats(data);
    }
    setLoading(false);
  };

  const loadQuizResults = async (quizId: string) => {
    setLoading(true);
    
    // Validate UUID format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!quizId || !uuidRegex.test(quizId)) {
      console.error("[SuperAdminAnalytics] Invalid quiz_id format:", quizId);
      toast.error("Invalid quiz ID format");
      setLoading(false);
      return;
    }
    
    console.log("[SuperAdminAnalytics] Calling get_quiz_detailed_results with quiz_id:", quizId);
    
    const { data, error } = await supabase.rpc("get_quiz_detailed_results", {
      p_quiz_id: quizId,
    });
    
    if (error) {
      console.error("[SuperAdminAnalytics] RPC error:", error);
      toast.error(`Failed to load quiz results: ${error.message}`);
    } else if (data) {
      console.log("[SuperAdminAnalytics] Loaded quiz results:", data.length, "records");
      setQuizResults(data);
    } else {
      console.log("[SuperAdminAnalytics] No quiz results found");
    }
    
    setLoading(false);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const exportToCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map((row) =>
      Object.values(row)
        .map((val) => `"${val}"`)
        .join(",")
    );
    const csv = [headers, ...rows].join("\n");
    
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  if (!isSuperAdmin) {
    return (
      <div className="p-8 text-center">
        <div className="text-red-500 text-lg">⚠️ Only Super Admins can access this section</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-zinc-100 flex items-center gap-2">
            <BarChart3 className="w-6 h-6 text-purple-600" />
            Super Admin Analytics
          </h2>
          <p className="text-sm text-zinc-400 mt-1">
            Track video progress and quiz scores for all users
          </p>
        </div>
      </div>

      {/* Tab Buttons */}
      <div className="flex gap-2 border-b border-zinc-700">
        <button
          onClick={() => setActiveTab("overview")}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === "overview"
              ? "border-purple-500 text-purple-600"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <TrendingUp className="w-4 h-4 inline mr-1" />
          Overview
        </button>
        <button
          onClick={() => setActiveTab("videos")}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === "videos"
              ? "border-purple-500 text-purple-600"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <PlayCircle className="w-4 h-4 inline mr-1" />
          Video Progress
        </button>
        <button
          onClick={() => setActiveTab("quizzes")}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === "quizzes"
              ? "border-purple-500 text-purple-600"
              : "border-transparent text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Trophy className="w-4 h-4 inline mr-1" />
          Quiz Scores
        </button>
      </div>

      {/* Overview Tab */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold text-zinc-300">Courses Overview</h3>
            <Button
              size="sm"
              variant="outline"
              onClick={() => exportToCSV(coursesProgress, "courses_overview")}
            >
              <Download className="w-4 h-4 mr-1" />
              Export
            </Button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {coursesProgress.map((course) => (
              <Card key={course.course_id}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium line-clamp-1">
                    {course.course_title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Videos:</span>
                      <span className="font-medium">{course.total_videos}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Enrolled Students:</span>
                      <span className="font-medium">{course.total_students}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Video Progress Tab */}
      {activeTab === "videos" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <select
              value={selectedCourse}
              onChange={(e) => setSelectedCourse(e.target.value)}
              className="px-4 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="" className="bg-zinc-900 text-zinc-100">Select a Course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id} className="bg-zinc-900 text-zinc-100">
                  {course.title}
                </option>
              ))}
            </select>
            
            {selectedCourse && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => exportToCSV(videoStats, `video_stats_${selectedCourse}`)}
              >
                <Download className="w-4 h-4 mr-1" />
                Export
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            </div>
          ) : selectedCourse && videoStats.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-zinc-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-zinc-300">Video Title</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Total Views</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Completed</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Completion Rate</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Avg Watch Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-700">
                  {videoStats.map((stat) => (
                    <tr key={stat.video_id} className="hover:bg-zinc-800/50">
                      <td className="px-4 py-3 font-medium">{stat.video_title}</td>
                      <td className="px-4 py-3 text-center">{stat.total_views}</td>
                      <td className="px-4 py-3 text-center">{stat.completed_count}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          stat.completion_rate >= 70 ? "bg-green-100 text-green-800" :
                          stat.completion_rate >= 40 ? "bg-yellow-100 text-yellow-800" :
                          "bg-red-100 text-red-800"
                        }`}>
                          {stat.completion_rate}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">{formatTime(stat.avg_watch_time)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : selectedCourse ? (
            <div className="text-center py-8 text-zinc-500">No video data available for this course</div>
          ) : (
            <div className="text-center py-8 text-zinc-500">Select a course to view video statistics</div>
          )}
        </div>
      )}

      {/* Quiz Scores Tab */}
      {activeTab === "quizzes" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <select
              value={selectedQuiz}
              onChange={(e) => setSelectedQuiz(e.target.value)}
              className="px-4 py-2 border border-zinc-800 bg-zinc-900 text-zinc-100 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="" className="bg-zinc-900 text-zinc-100">Select a Quiz</option>
              {quizzes.map((quiz) => (
                <option key={quiz.id} value={quiz.id} className="bg-zinc-900 text-zinc-100">
                  {quiz.title} ({quiz.subject})
                </option>
              ))}
            </select>
            
            {selectedQuiz && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => exportToCSV(quizResults, `quiz_results_${selectedQuiz}`)}
              >
                <Download className="w-4 h-4 mr-1" />
                Export
              </Button>
            )}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            </div>
          ) : selectedQuiz && quizResults.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-zinc-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-zinc-300">Student</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Score</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Correct/Wrong</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Percentage</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Time Taken</th>
                    <th className="px-4 py-3 text-center text-zinc-300">Completed At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-700">
                  {quizResults.map((result) => (
                    <tr key={result.attempt_id} className="hover:bg-zinc-800/50">
                      <td className="px-4 py-3">
                        <div>
                          <div className="font-medium">{result.user_name || "Unknown"}</div>
                          <div className="text-xs text-zinc-500">{result.user_email}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {result.score}/{result.total_questions}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="text-green-600">{result.correct_answers}</span>
                        {" / "}
                        <span className="text-red-600">{result.wrong_answers}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-1 rounded-full text-xs ${
                          result.percentage_score >= 70 ? "bg-green-100 text-green-800" :
                          result.percentage_score >= 50 ? "bg-yellow-100 text-yellow-800" :
                          "bg-red-100 text-red-800"
                        }`}>
                          {result.percentage_score}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">{formatTime(result.time_taken_seconds || 0)}</td>
                      <td className="px-4 py-3 text-center text-xs">
                        {result.completed_at ? new Date(result.completed_at).toLocaleDateString() : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : selectedQuiz ? (
            <div className="text-center py-8 text-zinc-500">No quiz attempts yet</div>
          ) : (
            <div className="text-center py-8 text-zinc-500">Select a quiz to view results</div>
          )}
        </div>
      )}
    </div>
  );
}
