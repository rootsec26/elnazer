import { useState, useEffect, useCallback } from "react";
import { FileText, Trash2, RefreshCw, Search, ShieldAlert, File } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

interface FileItem {
  id: number;
  title: string;
  url: string;
  type: string;
  unit_id: number;
  created_at: string;
}

export function ManageFilesTab() {
  const { isAdmin, adminRole } = useAuth();
  const isSuperAdmin = adminRole === "super_admin";
  const [files, setFiles] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchFiles = useCallback(async () => {
    setLoading(true);
    console.log("[ManageFilesTab] Querying table: content_items (type=file)");

    try {
      const { data, error } = await supabase
        .from("content_items")
        .select("id, title, url, type, unit_id, created_at")
        .eq("type", "file")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("[ManageFilesTab] Supabase error:", error);
        console.error("[ManageFilesTab] Error code:", error.code);
        console.error("[ManageFilesTab] Error message:", error.message);
        throw error;
      }

      console.log("[ManageFilesTab] content_items returned", data?.length ?? 0, "records");
      console.log("[ManageFilesTab] Sample data:", data?.slice(0, 3));
      setFiles(data || []);
    } catch (err) {
      console.error("[ManageFilesTab] Failed to fetch:", err);
      toast.error("Failed to load files.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    console.log("[ManageFilesTab] Mounted, isAdmin:", isAdmin, "adminRole:", adminRole);
    if (isAdmin) {
      fetchFiles();
    } else {
      setLoading(false);
    }
  }, [fetchFiles, isAdmin, adminRole]);

  const handleDelete = async (file: FileItem) => {
    if (!isSuperAdmin) {
      toast.error("Only super admins can delete files");
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to delete this file?\n\n"${file.title}"\n\nThis cannot be undone.`
    );
    if (!confirmed) return;

    const idToDelete = file.id;
    console.log("Attempting to delete ID:", idToDelete, "Type:", typeof idToDelete);

    try {
      // Delete from storage if URL exists
      if (file.url) {
        try {
          const urlParts = file.url.split("/");
          const objectIndex = urlParts.indexOf("object");
          if (objectIndex !== -1 && urlParts[objectIndex + 1]) {
            const bucket = urlParts[objectIndex + 1];
            const pathParts = urlParts.slice(objectIndex + 2);
            const filePath = decodeURIComponent(pathParts.join("/"));
            console.log("[ManageFilesTab] Deleting from storage:", bucket, filePath);
            await supabase.storage.from(bucket).remove([filePath]);
          }
        } catch (storageErr) {
          console.warn("[ManageFilesTab] Storage delete failed (continuing):", storageErr);
        }
      }

      // Delete from content_items
      console.log("[ManageFilesTab] Deleting from content_items where id =", idToDelete);
      const { error } = await supabase
        .from("content_items")
        .delete()
        .eq("id", idToDelete);

      if (error) {
        console.error("[ManageFilesTab] Delete error:", error);
        throw error;
      }

      toast.success("File deleted successfully");
      setFiles((prev) => prev.filter((f) => f.id !== idToDelete));
    } catch (err) {
      console.error("[ManageFilesTab] Delete failed:", err);
      toast.error("Failed to delete file");
    }
  };

  // Access denied view
  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <ShieldAlert className="w-16 h-16 text-red-400 mb-4" />
        <h3 className="text-lg font-semibold text-gray-300 mb-2">Access Denied</h3>
        <p className="text-sm text-gray-500">You need admin or super_admin role to manage files.</p>
      </div>
    );
  }

  const getFileTypeColor = (type: string) => {
    switch (type?.toLowerCase()) {
      case "pdf":
        return "text-red-400 bg-red-500/10";
      case "doc":
      case "docx":
        return "text-blue-400 bg-blue-500/10";
      case "ppt":
      case "pptx":
        return "text-orange-400 bg-orange-500/10";
      case "xls":
      case "xlsx":
        return "text-green-400 bg-green-500/10";
      case "jpg":
      case "jpeg":
      case "png":
        return "text-purple-400 bg-purple-500/10";
      default:
        return "text-gray-400 bg-gray-500/10";
    }
  };

  const filteredFiles = files.filter((f) =>
    !searchQuery || f.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Manage Files</h2>
          <p className="text-sm text-gray-400 mt-1">
            {files.length} file{files.length !== 1 ? "s" : ""} from content_items
          </p>
        </div>
        <button
          onClick={fetchFiles}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-300 bg-white/[0.05] border border-white/[0.08] rounded-lg hover:bg-white/[0.08] hover:text-white transition-all disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="text"
          placeholder="Search files by title..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gold/40 transition-colors"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-gold/30 border-t-gold" />
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="text-center py-20">
          <FileText className="w-16 h-16 text-gray-700 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-300 mb-2">
            {searchQuery ? "No files match your search" : "No Files Yet"}
          </h3>
          <p className="text-sm text-gray-500">
            {searchQuery ? "Try a different search term" : "Files will appear here once uploaded"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredFiles.map((file) => (
            <div
              key={file.id}
              className="group bg-white/[0.03] border border-white/[0.06] rounded-xl overflow-hidden hover:border-white/[0.12] transition-all duration-300"
            >
              <div className="h-24 bg-gradient-to-br from-gray-800/50 to-gray-900/50 relative flex items-center justify-center">
                <File className={`w-10 h-10 ${getFileTypeColor(file.type).split(" ")[0]}`} />
                <span className={`absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold uppercase rounded ${getFileTypeColor(file.type)}`}>
                  {file.type}
                </span>
                <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-medium rounded bg-black/50 text-gray-400">
                  ID: {file.id}
                </span>
              </div>

              <div className="p-4">
                <h3 className="font-semibold text-white text-sm mb-1 line-clamp-2 group-hover:text-gold transition-colors">
                  {file.title}
                </h3>
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-4">
                  <span className="text-gray-600">
                    {new Date(file.created_at).toLocaleDateString()}
                  </span>
                </div>

                {isSuperAdmin && (
                  <button
                    onClick={() => handleDelete(file)}
                    className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 hover:text-red-300 transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete File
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

export default ManageFilesTab;
