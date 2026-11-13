import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { uploadVideoToCloudinary } from '../lib/cloudinaryUpload';
import { supabase } from '../lib/supabase';
import { toast } from 'react-hot-toast';
import { Upload, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export default function AddLessonPage() {
  const navigate = useNavigate();
  const { user, isAdmin, adminRole } = useAuth();
  const { language, t, dir } = useLanguage();

  const [title, setTitle] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  if (!user || !(isAdmin || adminRole === 'doctor' || adminRole === 'super_admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600 dark:text-muted-foreground">{language === "ar" ? "ليس لديك صلاحية لإضافة دروس." : "You do not have permission to add lessons."}</p>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!title.trim() || !videoFile) {
      toast.error(language === "ar" ? 'يرجى تقديم عنوان واختيار ملف فيديو.' : 'Please provide a title and select a video file.');
      return;
    }
    
    try {
      setUploading(true);
      setStatusMessage(language === "ar" ? 'جاري رفع الفيديو إلى Cloudinary...' : 'Uploading video to Cloudinary...');
      
      const result = await uploadVideoToCloudinary(videoFile);

      // CloudinaryUploadResult exposes `url`; some edge-function versions may
      // still return the raw Cloudinary field `secure_url`. Resolve safely.
      const uploadedUrl =
        result?.url || (result as { secure_url?: string } | null)?.secure_url || '';

      if (!uploadedUrl) {
        throw new Error(
          language === "ar"
            ? 'لم يتم إرجاع رابط الفيديو من خدمة الرفع.'
            : 'Upload service did not return a video URL.'
        );
      }

      setStatusMessage(language === "ar" ? 'جاري حفظ الدرس في قاعدة البيانات...' : 'Saving lesson to database...');
      const { error } = await supabase.from('course_videos').insert({
        title: title.trim(),
        video_url: uploadedUrl,
        language: 'en', // Adjusted for English platform
        order_index: 0,
      });

      if (error) throw error;
      
      toast.success(language === "ar" ? 'تم نشر الدرس بنجاح!' : 'Lesson published successfully!');
      navigate('/admin');
    } catch (err: any) {
      console.error(err);
      toast.error(language === "ar" ? "حدث خطأ أثناء الرفع." : "An error occurred during upload.");
    } finally {
      setUploading(false);
      setStatusMessage('');
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">{language === "ar" ? "إضافة درس جديد" : "Add New Lesson"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">{language === "ar" ? "عنوان الدرس" : "Lesson Title"}</label>
            <Input 
              placeholder={language === "ar" ? "مثال، الوحدة 1: المضارع البسيط" : "e.g., Unit 1: Present Simple"} 
              value={title} 
              onChange={e => setTitle(e.target.value)} 
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">{language === "ar" ? "ملف الفيديو" : "Video File"}</label>
            <input 
              type="file" 
              accept="video/*" 
              onChange={e => setVideoFile(e.target.files?.[0] ?? null)} 
              className="w-full text-sm text-gray-500 dark:text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 dark:file:bg-blue-500/10 file:text-blue-700 dark:file:text-blue-400 hover:file:bg-blue-100 dark:hover:file:bg-blue-500/15" 
            />
          </div>
          
          {statusMessage && <p className="text-sm text-gray-600 dark:text-muted-foreground">{statusMessage}</p>}
          
          <Button onClick={handleSubmit} disabled={uploading} className="w-full flex items-center justify-center">
            {uploading ? (
              <>
                <Upload className="animate-spin mr-2 w-5 h-5" />
                {language === "ar" ? "جاري الرفع..." : "Uploading..."}
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 w-5 h-5" />
                {language === "ar" ? "نشر الدرس" : "Publish Lesson"}
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}