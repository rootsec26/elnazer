import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { Subject } from "../types/database";

const SUBJECTS_QUERY_KEY = ["subjects"] as const;

async function fetchSubjects(): Promise<Subject[]> {
  const { data, error } = await supabase
    .from("subjects")
    .select("*")
    .eq("name", "English") // Only English subjects
    .order("name", { ascending: true });

  if (error) throw error;
  return (data || []) as Subject[];
}

export function useSubjects() {
  const queryClient = useQueryClient();

  const { data: subjects = [], isLoading: loading, refetch } = useQuery({
    queryKey: SUBJECTS_QUERY_KEY,
    queryFn: fetchSubjects,
    staleTime: 60 * 60 * 1000, // subjects change rarely — 1h
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, showOnHome }: { id: string; showOnHome: boolean }) => {
      const { error } = await supabase
        .from("subjects")
        .update({ show_on_home: showOnHome })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SUBJECTS_QUERY_KEY });
    },
  });

  const updateSubjectVisibility = async (id: string, showOnHome: boolean) => {
    try {
      await updateMutation.mutateAsync({ id, showOnHome });
    } catch (error) {
      console.error("Error updating subject visibility:", error);
      throw error;
    }
  };

  return {
    subjects,
    loading,
    fetchSubjects: () => refetch(),
    updateSubjectVisibility,
  };
}
