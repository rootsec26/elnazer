import { useState } from 'react';
import { supabase } from '@/lib/supabase';

interface RegistrationData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  studentNumber: string;
  guardianNumber: string;
  academicLevel: string;
  department: string;
}

export function StudentRegistrationForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState<RegistrationData>({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    studentNumber: '',
    guardianNumber: '',
    academicLevel: '',
    department: ''
  });

  const validateForm = (): string | null => {
    if (!formData.email.includes('@')) {
      return 'Invalid email address';
    }
    if (formData.password.length < 6) {
      return 'Password must be at least 6 characters';
    }
    if (formData.firstName.length < 2) {
      return 'First name is required (at least 2 characters)';
    }
    if (formData.lastName.length < 2) {
      return 'Last name is required (at least 2 characters)';
    }
    if (formData.studentNumber.length < 3) {
      return 'Student number is required (at least 3 characters)';
    }
    if (formData.guardianNumber.length < 10) {
      return 'Guardian number is required (at least 10 digits)';
    }
    return null;
  };

  const checkStudentNumberExists = async (number: string): Promise<boolean> => {
    const { data, error } = await supabase
      .rpc('check_student_number_exists', { 
        p_student_number: number 
      });
    
    if (error) {
      console.error('Error checking student number:', error);
      return false;
    }
    
    return data || false;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      // 1. Validate form data
      const validationError = validateForm();
      if (validationError) {
        throw new Error(validationError);
      }

      // 2. Check if student number already exists
      const exists = await checkStudentNumberExists(formData.studentNumber);
      if (exists) {
        throw new Error('Student number already exists, please use a different number');
      }

      // 3. Register user in auth.users
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            first_name: formData.firstName,
            last_name: formData.lastName,
          }
        }
      });

      if (authError) {
        if (authError.message.includes('email')) {
          throw new Error('Email address already in use');
        }
        throw authError;
      }

      if (!authData.user) {
        throw new Error('An error occurred while creating the account');
      }

      // 4. Create student data in database
      const { error: studentError } = await supabase.rpc('create_student_profile', {
        p_user_id: authData.user.id,
        p_student_number: formData.studentNumber,
        p_guardian_number: formData.guardianNumber,
        p_first_name: formData.firstName,
        p_last_name: formData.lastName,
        p_academic_level: formData.academicLevel,
        p_department: formData.department
      });

      if (studentError) {
        // If student data creation failed, delete auth account
        await supabase.auth.admin.deleteUser(authData.user.id);
        throw new Error('An error occurred while saving student data: ' + studentError.message);
      }

      setSuccess(true);
      
      // Reset form
      setFormData({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        studentNumber: '',
        guardianNumber: '',
        academicLevel: '',
        department: ''
      });

    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  return (
    <div className="max-w-md mx-auto p-6 bg-card rounded-lg shadow-lg dark:shadow-none">
      <h2 className="text-2xl font-bold mb-6 text-center text-gray-800 dark:text-foreground">
        New Student Registration
      </h2>

      {error && (
        <div className="mb-4 p-3 bg-red-100 dark:bg-red-500/15 text-red-700 dark:text-red-400 rounded-lg">
          {error}
        </div>
      )}

      {success && (
        <div className="mb-4 p-3 bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400 rounded-lg">
          Registration successful! Please activate your account via email.
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* First Name */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            First Name <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            name="firstName"
            value={formData.firstName}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="e.g., John"
          />
        </div>

        {/* Last Name */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Last Name <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            name="lastName"
            value={formData.lastName}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="e.g., Smith"
          />
        </div>

        {/* Student Number - Required */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Student Number <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="text"
            name="studentNumber"
            value={formData.studentNumber}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="e.g., 2024001"
          />
          <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">This number is unique for each student</p>
        </div>

        {/* Guardian Number - Required */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Guardian Number <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="tel"
            name="guardianNumber"
            value={formData.guardianNumber}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="e.g., +1234567890"
            dir="ltr"
          />
          <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">Phone number of the guardian</p>
        </div>

        {/* Academic Level */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Academic Level
          </label>
          <select
            name="academicLevel"
            value={formData.academicLevel}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100 dark:text-slate-200"
          >
            <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">-- Select Level --</option>
            <option value="First Secondary" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">First Secondary</option>
            <option value="Second Secondary" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Second Secondary</option>
            <option value="Third Secondary" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Third Secondary</option>
          </select>
        </div>

        {/* Department */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Department
          </label>
          <select
            name="department"
            value={formData.department}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-900 text-zinc-100 dark:text-slate-200"
          >
            <option value="" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">-- Select Department --</option>
            <option value="Science" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Science</option>
            <option value="Literature" className="bg-zinc-900 text-zinc-100 dark:text-slate-200">Literature</option>
          </select>
        </div>

        {/* Email */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Email <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            required
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="student@example.com"
            dir="ltr"
          />
        </div>

        {/* Password */}
        <div>
          <label className="block text-sm font-medium text-zinc-300 dark:text-slate-200 mb-1">
            Password <span className="text-red-500 dark:text-red-400">*</span>
          </label>
          <input
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            required
            minLength={6}
            className="w-full px-3 py-2 border border-zinc-800 rounded-lg focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 bg-zinc-950/50 backdrop-blur-sm text-zinc-100 dark:text-slate-200 placeholder-zinc-500"
            placeholder="******"
            dir="ltr"
          />
          <p className="text-xs text-zinc-500 dark:text-muted-foreground mt-1">At least 6 characters</p>
        </div>

        {/* Register Button */}
        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 bg-blue-600 text-white rounded-lg font-medium 
                     hover:bg-blue-700 focus:ring-4 focus:ring-blue-300 
                     disabled:opacity-50 disabled:cursor-not-allowed
                     transition-colors duration-200"
        >
          {loading ? (
            <span className="flex items-center justify-center">
              <svg className="animate-spin h-5 w-5 mr-2" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
              </svg>
              Registering...
            </span>
          ) : (
            'Register'
          )}
        </button>
      </form>

      {/* Required Fields */}
      <p className="mt-4 text-xs text-gray-500 dark:text-muted-foreground text-center">
        <span className="text-red-500 dark:text-red-400">*</span> Required Fields
      </p>
    </div>
  );
}

export default StudentRegistrationForm;
