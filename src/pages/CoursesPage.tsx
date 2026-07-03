import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "../components/ui";
import { GraduationCap, Users, Star, Search, Filter, School } from "lucide-react";

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  is_published: boolean;
  created_at: string;
  instructor_name?: string;
  average_rating?: number;
  total_students?: number;
}

export default function CoursesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState<"all" | "free" | "paid">("all");
  const [studentLevel, setStudentLevel] = useState<string | null>(null);

  useEffect(() => {
    // Fetch student's academic level first
    if (user) {
      const academicLevel = user.user_metadata?.academic_level;
      setStudentLevel(academicLevel || null);
    }
    fetchCourses();
  }, [user]);

  const fetchCourses = async () => {
    try {
      setLoading(true);

      const { data: coursesData, error } = await supabase
        .from("courses")
        .select("*")
        .eq("is_published", true)
        .order("created_at", { ascending: false });

      if (error) throw error;

      if (coursesData) {
        // Fetch instructor names separately
        const instructorIds = [...new Set(coursesData.map((c) => c.instructor_id).filter(Boolean))];
        let instructorMap: Record<string, string> = {};
        if (instructorIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, display_name")
            .in("id", instructorIds);
          profiles?.forEach((p) => { instructorMap[p.id] = p.display_name || "Instructor"; });
        }

        // Fetch enrollment counts separately
        const courseIds = coursesData.map((c) => c.id);
        let enrollmentCounts: Record<string, number> = {};
        if (courseIds.length > 0) {
          const { data: enrollments } = await supabase
            .from("enrollments")
            .select("course_id, status")
            .in("course_id", courseIds);
          enrollments?.forEach((e: any) => {
            if (e.status === "active") {
              enrollmentCounts[e.course_id] = (enrollmentCounts[e.course_id] || 0) + 1;
            }
          });
        }

        // Fetch ratings separately
        let ratingSums: Record<string, { total: number; count: number }> = {};
        if (courseIds.length > 0) {
          const { data: reviews } = await supabase
            .from("reviews")
            .select("course_id, rating")
            .in("course_id", courseIds);
          reviews?.forEach((r: any) => {
            if (!ratingSums[r.course_id]) ratingSums[r.course_id] = { total: 0, count: 0 };
            ratingSums[r.course_id].total += r.rating;
            ratingSums[r.course_id].count += 1;
          });
        }

        const processedCourses = coursesData.map((course) => {
          const priceNumber =
            typeof course.price === "number"
              ? course.price
              : typeof course.price === "string"
                ? Number(course.price)
                : 0;
          const rs = ratingSums[course.id];
          return {
            ...course,
            price: Number.isFinite(priceNumber) ? priceNumber : 0,
            instructor_name: instructorMap[course.instructor_id] || "Instructor",
            average_rating: rs && rs.count > 0 ? rs.total / rs.count : 0,
            total_students: enrollmentCounts[course.id] || 0,
          };
        });

        setCourses(processedCourses);
      }
    } catch (error) {
      console.error("[DEBUG] Full Fetch Error Details:", JSON.stringify(error, null, 2));
      setCourses([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredCourses = courses.filter((course) => {
    const matchesSearch =
      course.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      course.instructor_name?.toLowerCase().includes(searchTerm.toLowerCase());

    const price = typeof course.price === "number" ? course.price : Number(course.price);
    const safePrice = Number.isFinite(price) ? price : 0;

    const matchesFilter =
      filter === "all" ||
      (filter === "free" && safePrice <= 0) ||
      (filter === "paid" && safePrice > 0);

    return matchesSearch && matchesFilter;
  });

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`w-4 h-4 ${
              star <= rating ? "text-brand-gold fill-brand-gold" : "text-gray-700"
            }`}
          />
        ))}
        <span className="text-sm text-brand-gray mr-2">
          ({rating.toFixed(1)})
        </span>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-gold mx-auto mb-4"></div>
          <p className="text-brand-gray">
            Loading courses...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white mb-4">
          Available Courses
        </h1>
        <p className="text-xl text-brand-gray">
          Choose the right course for your academic level
        </p>
        {studentLevel && (
          <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-brand-gold/10 border border-brand-gold/30 rounded-full">
            <School className="w-4 h-4 text-brand-gold" />
            <span className="text-brand-gold font-semibold">{studentLevel}</span>
          </div>
        )}
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col sm:flex-row gap-4 mb-8">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-brand-gray" />
          <input
            type="text"
            placeholder="Search courses..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-zinc-800 rounded-lg bg-zinc-950/50 backdrop-blur-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
          />
        </div>
        <div className="flex gap-2">
          <Button
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
            size="sm"
          >
            All
          </Button>
          <Button
            variant={filter === "free" ? "default" : "outline"}
            onClick={() => setFilter("free")}
            size="sm"
          >
            Free
          </Button>
          <Button
            variant={filter === "paid" ? "default" : "outline"}
            onClick={() => setFilter("paid")}
            size="sm"
          >
            Paid
          </Button>
        </div>
      </div>

      {/* Courses Grid */}
      {filteredCourses.length === 0 ? (
        <div className="text-center py-12 rounded-xl bg-[#111111] border border-gray-800">
          <GraduationCap className="w-16 h-16 text-brand-gray mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">
            No courses available
          </h3>
          <p className="text-brand-gray">
            {searchTerm || filter !== "all"
              ? "Try changing your search criteria"
              : studentLevel
                ? `No courses available for ${studentLevel} yet. Check back soon!`
                : "New courses will be added soon!"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card
              key={course.id}
              className="cursor-pointer bg-[#111111] border-gray-800 hover:border-brand-gold/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.1)] transition-all duration-300"
              onClick={() => navigate(`/courses/${course.id}`)}
            >
              <CardHeader>
                <div className="flex justify-between items-start mb-2">
                  <Badge variant={course.price === 0 ? "secondary" : "default"} className={course.price === 0 ? "bg-brand-gold/10 text-brand-gold border-brand-gold/30" : "bg-brand-blue/10 text-brand-blue border-brand-blue/30"}>
                    {course.price === 0 ? "Free" : `${course.price} EGP`}
                  </Badge>
                </div>
                <CardTitle className="text-xl line-clamp-2 text-white">
                  {course.title}
                </CardTitle>
                <CardDescription className="line-clamp-3 text-brand-gray">
                  {course.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex items-center text-sm text-brand-gray">
                    <Users className="w-4 h-4 mr-1" />
                    {course.total_students} students
                  </div>

                  {course.average_rating > 0 &&
                    renderStars(course.average_rating)}

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm text-brand-gray">
                      Instructor: {course.instructor_name}
                    </span>
                    <Button size="sm">View Details</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Stats Footer */}
      <div className="mt-12 bg-[#111111] border border-gray-800 rounded-xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div>
            <div className="text-2xl font-bold text-brand-gold mb-1">
              {courses.length}
            </div>
            <div className="text-brand-gray">Available Courses</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-brand-blue mb-1">
              {courses.filter((c) => c.price === 0).length}
            </div>
            <div className="text-brand-gray">Free Courses</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-brand-gold mb-1">
              {courses.reduce((sum, c) => sum + (c.total_students || 0), 0)}
            </div>
            <div className="text-brand-gray">Enrolled Students</div>
          </div>
        </div>
      </div>
    </div>
  );
}
