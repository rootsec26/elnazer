import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { QuizWithRatings } from "../types/database";
import { queryCache, cacheTTL } from "../lib/queryCache";
import { useAuth } from "../contexts/AuthContext";

interface UseQuizzesOptions {
    page?: number;
    limit?: number;
    searchTerm?: string;
    courseFilter?: string;
}

interface UseQuizzesReturn {
    quizzes: QuizWithRatings[];
    loading: boolean;
    totalCount: number;
    currentPage: number;
    totalPages: number;
    setPage: (page: number) => void;
    fetchQuizzes: (skipCache?: boolean) => Promise<void>;
    deleteQuiz: (id: string) => Promise<void>;
    updateStatus: (id: string, status: "approved" | "rejected") => Promise<void>;
}

const ITEMS_PER_PAGE = 20;

export function useQuizzes(options: UseQuizzesOptions = {}): UseQuizzesReturn {
    const { session } = useAuth();
    const {
        page = 1,
        limit = ITEMS_PER_PAGE,
        searchTerm = "",
        courseFilter = "",
    } = options;

    const [quizzes, setQuizzes] = useState<QuizWithRatings[]>([]);
    const [loading, setLoading] = useState(true);
    const [totalCount, setTotalCount] = useState(0);
    const [currentPage, setCurrentPage] = useState(page);

    const totalPages = Math.ceil(totalCount / limit);

    const fetchQuizzes = useCallback(async (skipCache = false) => {
        try {
            setLoading(true);

            const cacheKey = `admin_quizzes_v3_page_${currentPage}_search_${searchTerm}_course_${courseFilter}`;

            // Check cache first (only for first page without search)
            if (!skipCache && currentPage === 1 && !searchTerm && !courseFilter) {
                const cached = queryCache.get<{ quizzes: QuizWithRatings[]; count: number }>(cacheKey);
                if (cached) {
                    setQuizzes(cached.quizzes);
                    setTotalCount(cached.count);
                    setLoading(false);
                    return;
                }
            }

            // Calculate range for server-side pagination
            const from = (currentPage - 1) * limit;
            const to = from + limit - 1;

            // Build query
            let query = supabase
                .from("quizzes_with_ratings")
                .select("id, title, description, user_id, source_type, summary_id, created_at, subject, department, year, status, avg_rating, reviews_count", { count: "exact" });

            // Apply search filter
            if (searchTerm) {
                query = query.or(`title.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%`);
            }

            // Apply course filter
            if (courseFilter) {
                query = query.eq("course_id", parseInt(courseFilter));
            }

            // Apply pagination and ordering
            const { data, error, count } = await query
                .order("created_at", { ascending: false })
                .range(from, to);

            if (error) {
                console.error("[Queries] quizzes_with_ratings fetch failed:", { code: error.code, message: error.message, details: error.details, hint: error.hint });
                throw error;
            }

            const quizData = data || [];
            const total = count || 0;

            setQuizzes(quizData);
            setTotalCount(total);

            // Cache first page results
            if (currentPage === 1 && !searchTerm && !courseFilter) {
                queryCache.set(cacheKey, { quizzes: quizData, count: total }, cacheTTL.summaries);
            }
        } catch (err: any) {
            console.error("[Queries] useQuizzes exception:", err?.message || err);
        } finally {
            setLoading(false);
        }
    }, [currentPage, limit, searchTerm, courseFilter]);

    const deleteQuiz = async (id: string) => {
        try {
            const { error } = await supabase
                .from("quizzes")
                .delete()
                .eq("id", id);

            if (error) {
                if (error.code === "42501" || error.message?.includes("violates row-level security")) {
                    alert("Permission denied. You need admin access to delete quizzes. Run the RLS fix SQL in your Supabase Dashboard.");
                } else {
                    alert(`Failed to delete quiz: ${error.message}`);
                }
                return;
            }

            // Invalidate all quiz caches and refetch
            queryCache.delete("admin_quizzes_v3_page_1__");
            await fetchQuizzes(true);
        } catch (error: any) {
            alert(`Error deleting quiz: ${error?.message || "Unknown error"}`);
        }
    };

    const updateStatus = async (id: string, status: "approved" | "rejected") => {
        try {
            const { error } = await supabase
                .from("quizzes")
                .update({ status })
                .eq("id", id);

            if (error) throw error;

            // Invalidate all quiz caches and refetch
            queryCache.delete("admin_quizzes_v3_page_1__");
            await fetchQuizzes(true);
        } catch (error: any) {
            alert(`Failed to update quiz status: ${error?.message || "Unknown error"}`);
        }
    };

    const setPage = (newPage: number) => {
        setCurrentPage(newPage);
    };

    useEffect(() => {
        // Only fetch when session is established (not null)
        if (session !== null) {
            console.log("[useQuizzes] Session established, fetching quizzes");
            fetchQuizzes();
        } else {
            console.log("[useQuizzes] No session, skipping quiz fetch");
            setQuizzes([]);
            setLoading(false);
        }
    }, [session, fetchQuizzes]);

    return {
        quizzes,
        loading,
        totalCount,
        currentPage,
        totalPages,
        setPage,
        fetchQuizzes,
        deleteQuiz,
        updateStatus,
    };
}
