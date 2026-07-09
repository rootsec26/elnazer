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
import { GraduationCap, Users, Star, Search } from "lucide-react";
import { normalizeAcademicLevel } from "../constants/academic";

interface Course {
  id: string;
  title: string;
  description: string;
  price: number;
  course_image?: string | null;
  academic_level?: string | null;
  is_published: boolean;
  created_at: string;
  instructor_name?: string;
  average_rating?: number;
  total_students?: number;
}

export default function CoursesPage() {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (!user) {
      setCourses([]);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchCourses = async () => {
      try {
        setLoading(true);

        let query = supabase.from("courses").select("*");

        if (!isAdmin) {
          query = query.eq("is_published", true);

          const rawLevel = user?.user_metadata?.academic_level;
          const normalizedLevel = normalizeAcademicLevel(rawLevel);
          if (normalizedLevel) {
            query = query.or(`academic_level.eq.${normalizedLevel},academic_level.is.null`);
          }
        }

        const { data: coursesData, error } = await query.order("created_at", { ascending: false });

        if (error) throw error;

        if (coursesData && !cancelled) {
          const processedCourses = coursesData.map((course) => {
            const priceNumber =
              typeof course.price === "number"
                ? course.price
                : typeof course.price === "string"
                  ? Number(course.price)
                  : 0;
            return {
              ...course,
              price: Number.isFinite(priceNumber) ? priceNumber : 0,
              instructor_name: "Instructor",
              average_rating: 0,
              total_students: 0,
            };
          });

          setCourses(processedCourses);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Error fetching courses:", error);
          setCourses([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchCourses();

    return () => {
      cancelled = true;
    };
  }, [user, isAdmin]);

  const filteredCourses = courses.filter((course) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      course.title.toLowerCase().includes(term) ||
      course.description?.toLowerCase().includes(term)
    );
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
          <p className="text-brand-gray">Loading courses...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto p-6">
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white mb-4">Available Courses</h1>
        <p className="text-xl text-brand-gray">Browse and enroll in our available courses</p>
      </div>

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
      </div>

      {filteredCourses.length === 0 ? (
        <div className="text-center py-12 rounded-xl bg-[#111111] border border-gray-800">
          <GraduationCap className="w-16 h-16 text-brand-gray mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-white mb-2">No courses available</h3>
          <p className="text-brand-gray">
            {searchTerm ? "Try changing your search criteria" : "New courses will be added soon!"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourses.map((course) => (
            <Card
              key={course.id}
              className="cursor-pointer bg-[#111111] border-gray-800 hover:border-brand-gold/50 hover:shadow-[0_0_30px_rgba(245,158,11,0.1)] transition-all duration-300 overflow-hidden"
              onClick={() => navigate(`/courses/${course.id}`)}
            >
              {course.course_image && (
                <div className="h-48 overflow-hidden">
                  <img
                    src={course.course_image}
                    alt={course.title}
                    className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
                  />
                </div>
              )}
              <CardHeader>
                <div className="flex justify-between items-start mb-2">
                  <Badge
                    variant={course.price === 0 ? "secondary" : "default"}
                    className={
                      course.price === 0
                        ? "bg-brand-gold/10 text-brand-gold border-brand-gold/30"
                        : "bg-brand-blue/10 text-brand-blue border-brand-blue/30"
                    }
                  >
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
                  {course.average_rating > 0 && renderStars(course.average_rating)}
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-sm text-brand-gray">
                      {course.academic_level || "All Levels"}
                    </span>
                    <Button size="sm">View Details</Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-12 bg-[#111111] border border-gray-800 rounded-xl p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center">
          <div>
            <div className="text-2xl font-bold text-brand-gold mb-1">{courses.length}</div>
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
