// Supabase Error Handler Utility
// Phase 7: Enhanced Error Handling

export const handleSupabaseError = (error: any): string => {
  console.error('Supabase Error:', {
    message: error.message,
    details: error.details,
    hint: error.hint,
    code: error.code,
    fullError: error
  });

  // Custom error messages in Arabic and English
  const errorMessages: { [key: string]: { ar: string; en: string } } = {
    '23505': { 
      ar: 'هذا السجل موجود بالفعل', 
      en: 'This record already exists' 
    },
    '42501': { 
      ar: 'لا تملك صلاحيات كافية', 
      en: 'Insufficient permissions' 
    },
    'PGRST116': { 
      ar: 'لم يتم العثور على البيانات', 
      en: 'Data not found' 
    },
    'PGRST301': { 
      ar: 'خطأ في طلب البيانات', 
      en: 'Error in data request' 
    },
    '22P02': { 
      ar: 'تنسيق البيانات غير صحيح', 
      en: 'Invalid data format' 
    },
  };

  const lang = 'en'; // Default to English
  const errorCode = error.code || '';
  
  if (errorMessages[errorCode]) {
    return errorMessages[errorCode][lang];
  }

  // Default error message
  return error.message || 'An unexpected error occurred';
};

export const logError = (context: string, error: any) => {
  console.error(`[${context}]`, {
    timestamp: new Date().toISOString(),
    error: {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint
    }
  });
};

export const isNetworkError = (error: any): boolean => {
  return !error.code && !error.message;
};

export const isAuthError = (error: any): boolean => {
  return error.code === 'PGRST301' || 
         error.message?.includes('JWT') ||
         error.message?.includes('auth');
};