import { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { 
  Key, 
  Download, 
  RefreshCw, 
  Users, 
  AlertTriangle,
  CheckCircle,
  FileSpreadsheet,
  FileText,
  Shield,
  Ban,
  Eye,
  BookOpen,
  ChevronDown,
  Search
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

interface LectureCode {
  student_id: string;
  student_name: string;
  student_email: string;
  unique_code: string;
  is_used: boolean;
  used_at: string | null;
  created_at: string;
}

interface ViolationStat {
  total_violations: number;
  active_bans: number;
  violations_today: number;
  violations_this_week: number;
}

interface VideoWithLectureCode {
  id: string;
  title: string;
  course_title: string;
  lecture_code_id: string;
  secondary_level: string | null;
  unit_name: string | null;
}

interface LectureCodesTabProps {
  preSelectedLectureId?: string | null;
}

export function LectureCodesTab({ preSelectedLectureId }: LectureCodesTabProps) {
  const { user } = useAuth();
  const [lectureId, setLectureId] = useState("");
  const [codes, setCodes] = useState<LectureCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [violations, setViolations] = useState<ViolationStat | null>(null);
  const [showViolations, setShowViolations] = useState(false);
  const [videos, setVideos] = useState<VideoWithLectureCode[]>([]);
  const [showVideoSelector, setShowVideoSelector] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [useCustomId, setUseCustomId] = useState(true); // Default to using lecture_code_id

  // Handle pre-selected lecture ID from URL
  useEffect(() => {
    if (preSelectedLectureId) {
      setLectureId(preSelectedLectureId);
      // Auto-fetch codes for the pre-selected lecture
      fetchCodesForLecture(preSelectedLectureId);
    }
  }, [preSelectedLectureId]);

  // Fetch violation statistics
  useEffect(() => {
    fetchViolationStats();
    loadVideosWithLectureCodes();
  }, []);

  // Close video selector when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('.video-selector-container')) {
        setShowVideoSelector(false);
      }
    };

    if (showVideoSelector) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showVideoSelector]);

  const loadVideosWithLectureCodes = async () => {
    try {
      const { data, error } = await supabase.rpc("get_videos_with_lecture_codes");
      if (!error && data) {
        setVideos(data);
      }
    } catch (err) {
      console.error("Error loading videos:", err);
    }
  };

  const fetchCodesForLecture = async (id: string) => {
    setLoading(true);
    try {
      // Try to fetch by custom lecture_code_id first
      let { data, error } = await supabase.rpc("get_lecture_codes_by_custom_id", {
        p_lecture_code_id: id,
      });

      // If that fails or returns nothing, try UUID
      if (error || !data || data.length === 0) {
        const uuidResult = await supabase.rpc("get_lecture_codes_admin", {
          p_lecture_id: id,
        });
        if (!uuidResult.error) {
          data = uuidResult.data;
        }
      }

      setCodes(data || []);
    } catch (err) {
      console.error("Error fetching codes:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchViolationStats = async () => {
    try {
      const { data, error } = await supabase.rpc("get_violation_statistics");
      if (!error && data && data.length > 0) {
        setViolations(data[0]);
      }
    } catch (err) {
      console.error("Error fetching violation stats:", err);
    }
  };

  const generateCodes = async () => {
    if (!lectureId.trim()) {
      alert("Please enter a lecture ID");
      return;
    }

    setGenerating(true);
    try {
      // Try custom ID function first, fall back to UUID function
      let data, error;
      
      if (useCustomId) {
        const result = await supabase.rpc("generate_lecture_codes_by_custom_id", {
          p_lecture_code_id: lectureId.trim(),
          p_created_by: user?.id,
        });
        data = result.data;
        error = result.error;
      }

      // If custom ID fails, try UUID
      if (error || !data || data.length === 0) {
        const uuidResult = await supabase.rpc("generate_lecture_codes", {
          p_lecture_id: lectureId,
          p_created_by: user?.id,
        });
        data = uuidResult.data;
        error = uuidResult.error;
      }

      if (error) throw error;

      if (data && data.length > 0) {
        alert(`Successfully generated ${data.length} unique codes for students!`);
        fetchCodes();
      } else {
        alert("No new codes generated. All students already have codes for this lecture.");
      }
    } catch (err) {
      console.error("Error generating codes:", err);
      alert("Error generating codes. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const fetchCodes = async () => {
    if (!lectureId.trim()) return;

    setLoading(true);
    try {
      const { data, error } = await supabase.rpc("get_lecture_codes_admin", {
        p_lecture_id: lectureId,
      });

      if (error) throw error;
      setCodes(data || []);
    } catch (err) {
      console.error("Error fetching codes:", err);
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = () => {
    if (codes.length === 0) {
      alert("No codes to export");
      return;
    }

    const headers = ["Student Name", "Email", "Code", "Status", "Used At"];
    const rows = codes.map((code) => [
      code.student_name,
      code.student_email,
      code.unique_code,
      code.is_used ? "Used" : "Active",
      code.used_at ? new Date(code.used_at).toLocaleString() : "-",
    ]);

    const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `lecture-codes-${lectureId}.csv`;
    link.click();
  };

  const exportToPDF = () => {
    if (codes.length === 0) {
      alert("No codes to export");
      return;
    }

    // Simple text format for now - can be enhanced with a PDF library
    const content = codes
      .map((code) => {
        return `
Student: ${code.student_name}
Email: ${code.student_email}
Code: ${code.unique_code}
Status: ${code.is_used ? "USED" : "ACTIVE"}
${"-".repeat(40)}
        `;
      })
      .join("\n");

    const fullContent = `
SMART LECTURE CODES
Lecture ID: ${lectureId}
Generated: ${new Date().toLocaleString()}
Total Students: ${codes.length}
Used Codes: ${codes.filter((c) => c.is_used).length}

${content}
    `;

    const blob = new Blob([fullContent], { type: "text/plain;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `lecture-codes-${lectureId}.txt`;
    link.click();
  };

  const usedCount = codes.filter((c) => c.is_used).length;
  const activeCount = codes.length - usedCount;

  return (
    <div className="space-y-6">
      {/* Header Stats */}
      {violations && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-lg border border-red-200 dark:border-red-800">
            <div className="flex items-center gap-2 mb-2">
              <Ban className="w-5 h-5 text-red-600 dark:text-red-400" />
              <span className="text-sm font-medium text-red-900 dark:text-red-200">
                Active Bans
              </span>
            </div>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400">
              {violations.active_bans}
            </p>
          </div>
          <div className="bg-orange-50 dark:bg-orange-900/20 p-4 rounded-lg border border-orange-200 dark:border-orange-800">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-orange-600 dark:text-orange-400" />
              <span className="text-sm font-medium text-orange-900 dark:text-orange-200">
                Violations Today
              </span>
            </div>
            <p className="text-2xl font-bold text-orange-600 dark:text-orange-400">
              {violations.violations_today}
            </p>
          </div>
          <div className="bg-yellow-50 dark:bg-yellow-900/20 p-4 rounded-lg border border-yellow-200 dark:border-yellow-800">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
              <span className="text-sm font-medium text-yellow-900 dark:text-yellow-200">
                Weekly Violations
              </span>
            </div>
            <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
              {violations.violations_this_week}
            </p>
          </div>
          <div className="bg-purple-50 dark:bg-purple-900/20 p-4 rounded-lg border border-purple-200 dark:border-purple-800">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <span className="text-sm font-medium text-purple-900 dark:text-purple-200">
                Total Violations
              </span>
            </div>
            <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {violations.total_violations}
            </p>
          </div>
        </div>
      )}

      {/* Generate Codes Section */}
      <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Key className="w-5 h-5 text-blue-600" />
          Generate Lecture Codes
        </h3>

        {/* Toggle between Custom ID and UUID */}
        <div className="flex items-center gap-4 mb-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={useCustomId}
              onChange={() => setUseCustomId(true)}
              className="w-4 h-4 text-blue-600"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Use Custom Lecture ID</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              checked={!useCustomId}
              onChange={() => setUseCustomId(false)}
              className="w-4 h-4 text-blue-600"
            />
            <span className="text-sm text-gray-700 dark:text-gray-300">Use Video UUID</span>
          </label>
        </div>

        {/* Video Selector (when using custom ID) */}
        {useCustomId && videos.length > 0 && (
          <div className="mb-4 video-selector-container">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Select Lecture (with Custom ID)
            </label>
            <div className="relative">
              <button
                onClick={() => setShowVideoSelector(!showVideoSelector)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-left text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent flex items-center justify-between"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gray-400" />
                  {lectureId && videos.find(v => v.lecture_code_id === lectureId)
                    ? `${videos.find(v => v.lecture_code_id === lectureId)?.title} (${lectureId})`
                    : "Select a lecture..."}
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform ${showVideoSelector ? 'rotate-180' : ''}`} />
              </button>

              {showVideoSelector && (
                <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-auto">
                  <div className="p-2">
                    <div className="relative mb-2">
                      <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Search lectures..."
                        className="w-full pl-8 pr-3 py-1.5 border border-gray-200 dark:border-gray-600 rounded-md text-sm bg-gray-50 dark:bg-gray-800"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  {videos
                    .filter(v => 
                      v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                      v.lecture_code_id.toLowerCase().includes(searchTerm.toLowerCase())
                    )
                    .map((video) => (
                      <button
                        key={video.id}
                        onClick={() => {
                          setLectureId(video.lecture_code_id);
                          setShowVideoSelector(false);
                        }}
                        className="w-full px-4 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-600 transition-colors"
                      >
                        <div className="font-medium text-sm text-gray-900 dark:text-white">
                          {video.title}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          ID: <span className="font-mono text-blue-600">{video.lecture_code_id}</span>
                          {video.course_title && ` • ${video.course_title}`}
                          {video.secondary_level && ` • ${video.secondary_level}`}
                        </div>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Manual Input */}
        <div className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              {useCustomId ? "Custom Lecture ID" : "Video UUID"}
            </label>
            <input
              type="text"
              value={lectureId}
              onChange={(e) => setLectureId(e.target.value)}
              placeholder={useCustomId ? "e.g., LEC-001, UNIT-5-VID-1" : "Enter video UUID"}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {useCustomId 
                ? "Admin-defined ID for easy reference (e.g., LEC-001)" 
                : "Internal video UUID from the database"}
            </p>
          </div>
          <button
            onClick={generateCodes}
            disabled={generating || !lectureId.trim()}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition-colors flex items-center gap-2"
          >
            {generating ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Key className="w-4 h-4" />
            )}
            {generating ? "Generating..." : "Generate Codes"}
          </button>
          <button
            onClick={fetchCodes}
            disabled={loading || !lectureId.trim()}
            className="px-6 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-400 text-white font-medium rounded-lg transition-colors"
          >
            {loading ? "Loading..." : "View Codes"}
          </button>
        </div>
      </div>

      {/* Codes Table */}
      {codes.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex justify-between items-center">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-green-600" />
                Student Codes
              </h3>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Total: {codes.length} | Used: {usedCount} | Active: {activeCount}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={exportToCSV}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-lg transition-colors flex items-center gap-2"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Export CSV
              </button>
              <button
                onClick={exportToPDF}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg transition-colors flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Export TXT
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                    Student Name
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                    Email
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                    Code
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">
                    Used At
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {codes.map((code) => (
                  <tr key={code.student_id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                      {code.student_name}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {code.student_email}
                    </td>
                    <td className="px-4 py-3">
                      <code className="px-2 py-1 bg-gray-100 dark:bg-gray-700 rounded text-sm font-mono text-gray-900 dark:text-white">
                        {code.unique_code}
                      </code>
                    </td>
                    <td className="px-4 py-3">
                      {code.is_used ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 rounded-full text-xs font-medium">
                          <CheckCircle className="w-3 h-3" />
                          Used
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-medium">
                          <Key className="w-3 h-3" />
                          Active
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {code.used_at
                        ? new Date(code.used_at).toLocaleString()
                        : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Anti-Sharing Warning */}
      <div className="bg-gradient-to-r from-red-500 to-orange-500 p-4 rounded-xl text-white">
        <div className="flex items-start gap-3">
          <Shield className="w-6 h-6 mt-0.5" />
          <div>
            <h4 className="font-semibold mb-1">Anti-Sharing Protection Active</h4>
            <p className="text-sm text-white/90">
              If a student tries to use another student's code, they will be 
              <strong> immediately banned for 21 days</strong>. All violation attempts are logged 
              with IP address and device fingerprint for forensic evidence.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
