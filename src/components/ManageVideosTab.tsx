import { useState, useEffect, useCallback } from "react";
import { PlayCircle, Trash2, RefreshCw, Search, Filter, ShieldAlert } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { getSystemLabels } from "../constants/systems";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { useLanguage } from "../contexts/LanguageContext";
import toast from "react-hot-toast";

interface VideoItem {
  id: number;
  title: string;
  url: string;
  type: string;
  unit_id: number | null;
  course_id: string | null;
  created_at: string;
  source: "unit" | "course";
}

interface CourseItem {
  id: string;
  title: string;
}

export function ManageVideosTab() {
  const { isAdmin, adminRole } = useAuth();
  const { language } = useLanguage();
  const { systems } = useAcademicSystems();
  const isSuperAdmin = adminRole === "super_admin";
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>("");
  const [selectedSystem, setSelectedSystem] = useState<string>("");

  const fetchVideos = useCallback(async (courseFilter?: string, systemFilter?: string) => {
    setLoading(true);

    try {
      const allVideos: VideoItem[] = [];

      // Build course query (may have filter)
      let courseQuery = supabase
        .from("course_videos")
        .select("id, title, video_url, course_id, created_at, system")
        .order("created_at", { ascending: false });

      if (courseFilter) {
        courseQuery = courseQuery.eq("course_id", courseFilter);
      }

      // Fetch unit videos and course videos in parallel
      const [
        { data: unitData, error: unitError },
        { data: courseData, error: courseError },
      ] = await Promise.all([
        supabase
          .from("content_items")
          .select("id, title, url, type, unit_id, course_id, created_at")
          .eq("type", "video")
          .order("created_at", { ascending: false }),
        courseQuery,
      ]);

      if (!unitError && unitData) {
        unitData.forEach((item: any) => {
          allVideos.push({
            id: item.id,
            title: item.title,
            url: item.url || "",
            type: item.type,
            unit_id: item.unit_id,
            course_id: item.course_id ? String(item.course_id) : null,
            created_at: item.created_at,
            source: "unit",
          });
        });
      }

      if (!courseError && courseData) {
        courseData.forEach((item: any) => {
          allVideos.push({
            id: item.id,
            title: item.title,
            url: item.video_url || "",
            type: "video",
            unit_id: null,
            course_id: item.course_id ? String(item.course_id) : null,
            created_at: item.created_at,
            source: "course",
          });
        });
      }

      // Sort all by created_at descending
      allVideos.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      // Apply filters client-side to avoid 500 errors from missing columns
      let filtered = allVideos;
      if (courseFilter) {
        filtered = filtered.filter((v) => v.source === "course" || v.course_id === courseFilter);
      }
      if (systemFilter) {
        filtered = filtered.filter((v) => (v as any).system === systemFilter);
      }

      setVideos(filtered);
    } catch (err) {
      console.error("[ManageVideosTab] Failed to fetch:", err);
      toast.error("Failed to load videos.");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCourses = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title")
        .order("title");

      if (error) {
        console.error("[ManageVideosTab] Failed to fetch courses:", error);
        return;
      }
      setCourses(data || []);
    } catch (err) {
      console.error("[ManageVideosTab] Failed to fetch courses:", err);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchCourses();
      fetchVideos(selectedCourseId || undefined);
    } else {
      setLoading(false);
    }
  }, [fetchVideos, fetchCourses, isAdmin, adminRole]);

  useEffect(() => {
    if (isAdmin) {
      fetchVideos(selectedCourseId || undefined);
    }
  }, [selectedCourseId, selectedSystem, isAdmin, fetchVideos]);

  const handleDelete = async (video: VideoItem) => {
    if (!isSuperAdmin) {
      toast.error("Only super admins can delete videos");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete this video?\n\n"${video.title}"\n\nSource: ${video.source === "course" ? "Course" : "Unit"}\nThis cannot be undone.`
    );
    if (!confirmed) return;

    try {
      // Delete from storage if URL exists
      if (video.url) {
        try {
          const urlParts = video.url.split("/");
          const objectIndex = urlParts.indexOf("object");
          if (objectIndex !== -1 && urlParts[objectIndex + 1]) {
            const bucket = urlParts[objectIndex + 1];
            const pathParts = urlParts.slice(objectIndex + 2);
            const filePath = decodeURIComponent(pathParts.join("/"));
            await supabase.storage.from(bucket).remove([filePath]);
          }
        } catch (storageErr) {
          console.warn("[ManageVideosTab] Storage delete failed (continuing):", storageErr);
        }
      }

      // Delete from the correct table based on source
      if (video.source === "course") {
        const { error } = await supabase
          .from("course_videos")
          .delete()
          .eq("id", video.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("content_items")
          .delete()
          .eq("id", video.id);
        if (error) throw error;
      }

      toast.success("Video deleted successfully");
      setVideos((prev) => prev.filter((v) => !(v.id === video.id && v.source === video.source)));
    } catch (err) {
      console.error("[ManageVideosTab] Delete failed:", err);
      toast.error("Failed to delete video");
    }
  };

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShieldAlert className="w-16 h-16 text-red-400 mb-4" />
        <h3 className="text-lg font-semibold text-gray-300 mb-2">Access Denied</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">You need admin or super_admin role to manage videos.</p>
      </div>
    );
  }

  const filteredVideos = videos.filter((v) =>
    !searchQuery || v.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Manage Videos</h2>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            {videos.length} video{videos.length !== 1 ? "s" : ""} (units + courses)
          </p>
        </div>
        <button
          onClick={() => fetchVideos(selectedCourseId || undefined)}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-300 bg-white/[0.05] border border-white/[0.08] rounded-lg hover:bg-white/[0.08] hover:text-white transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-gray-400" />
          <input
            type="text"
            placeholder="Search videos by title..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold/40 transition-colors"
          />
        </div>
        <div className="sm:w-64">
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full px-3 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-sm text-white focus:outline-none focus:border-gold/40 transition-colors"
          >
            <option value="">All Sources</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:w-48">
          <select
            value={selectedSystem}
            onChange={(e) => setSelectedSystem(e.target.value)}
            className="w-full px-3 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-sm text-white focus:outline-none focus:border-gold/40 transition-colors"
          >
            <option value="">All Systems</option>
            {systems.map((sys) => (
              <option key={sys.id} value={sys.id}>
                {getSystemLabels(sys.id, language === "ar" ? "ar" : "en").title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-gold/30 border-t-gold" />
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="text-center py-20">
          <PlayCircle className="w-16 h-16 text-gray-700 dark:text-gray-200 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-300 mb-2">
            {searchQuery ? "No videos match your search" : "No Videos Yet"}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {searchQuery ? "Try a different search term" : "Videos will appear here once uploaded"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVideos.map((video) => (
            <div
              key={`${video.source}-${video.id}`}
              className="group bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden hover:border-white/[0.12] transition-all duration-300"
            >
              <div className="aspect-video bg-gradient-to-br from-gray-800/50 to-gray-900/50 relative flex items-center justify-center">
                <PlayCircle className="w-12 h-12 text-gray-600 dark:text-gray-400 group-hover:text-gold/60 transition-colors" />
                <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-medium rounded bg-black/50 text-gray-400 dark:text-gray-500">
                  {video.source === "course" ? "Course" : "Unit"}
                </span>
              </div>

              <div className="p-4">
                <h3 className="font-semibold text-white text-sm mb-1 line-clamp-2 group-hover:text-gold transition-colors">
                  {video.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-4">
                  <span className="text-gray-600 dark:text-gray-400">
                    {new Date(video.created_at).toLocaleDateString()}
                  </span>
                </div>

                {isSuperAdmin && (
                  <button
                    onClick={() => handleDelete(video)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 hover:text-red-300 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Video
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ManageVideosTab;
