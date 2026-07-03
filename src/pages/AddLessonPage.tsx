import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Input, Card, CardHeader, CardTitle, CardContent } from '../components/ui';
import { uploadVideoToCloudinary } from '../lib/cloudinaryUpload';
import { supabase } from '../lib/supabase';
import { toast } from 'react-hot-toast';
import { Upload, CheckCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export default function AddLessonPage() {
  const navigate = useNavigate();
  const { user, isAdmin, adminRole } = useAuth();

  const [title, setTitle] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  if (!user || !(isAdmin || adminRole === 'doctor' || adminRole === 'super_admin')) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">You do not have permission to add lessons.</p>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!title.trim() || !videoFile) {
      toast.error('Please provide a title and select a video file.');
      return;
    }
    
    try {
      setUploading(true);
      setStatusMessage('Uploading video to Cloudinary...');
      
      const { secure_url } = await uploadVideoToCloudinary(videoFile);
      
      setStatusMessage('Saving lesson to database...');
      const { error } = await supabase.from('course_videos').insert({
        title: title.trim(),
        video_url: secure_url,
        language: 'en', // Adjusted for English platform
        order_index: 0,
      });

      if (error) throw error;
      
      toast.success('Lesson published successfully!');
      navigate('/admin');
    } catch (err: any) {
      console.error(err);
      toast.error("An error occurred during upload.");
    } finally {
      setUploading(false);
      setStatusMessage('');
    }
  };

  return (
    <div className="max-w-2xl mx-auto p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl font-bold">Add New Lesson</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="block mb-1 font-medium">Lesson Title</label>
            <Input 
              placeholder="e.g., Unit 1: Present Simple" 
              value={title} 
              onChange={e => setTitle(e.target.value)} 
            />
          </div>
          <div>
            <label className="block mb-1 font-medium">Video File</label>
            <input 
              type="file" 
              accept="video/*" 
              onChange={e => setVideoFile(e.target.files?.[0] ?? null)} 
              className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" 
            />
          </div>
          
          {statusMessage && <p className="text-sm text-gray-600">{statusMessage}</p>}
          
          <Button onClick={handleSubmit} disabled={uploading} className="w-full flex items-center justify-center">
            {uploading ? (
              <>
                <Upload className="animate-spin mr-2 w-5 h-5" />
                Uploading...
              </>
            ) : (
              <>
                <CheckCircle className="mr-2 w-5 h-5" />
                Publish Lesson
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}