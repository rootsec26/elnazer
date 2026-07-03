@echo off
chcp 65001 >nul
REM Setup Script for الناظر Platform (Windows)
REM Run this to check configuration

echo 🚀 Setting up الناظر Platform...
echo.

echo 📦 Checking Supabase CLI...
supabase --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Supabase CLI not found!
    echo Install it: npm install -g supabase
    exit /b 1
)

echo ✅ Supabase CLI found

echo.
echo 🔧 Checking Environment Variables...
echo Make sure these are set in your .env.local:
echo   - VITE_SUPABASE_URL
echo   - VITE_SUPABASE_ANON_KEY
echo   - VITE_UPSTASH_REDIS_REST_URL (optional)
echo   - VITE_UPSTASH_REDIS_REST_TOKEN (optional)
echo.

echo 📝 Current .env.local:
type .env.local 2>nul || echo ❌ .env.local not found!

echo.
echo 🧪 Testing Connections...

echo Testing Supabase connection...
curl -s "%VITE_SUPABASE_URL%/rest/v1/courses?limit=1" -H "apikey: %VITE_SUPABASE_ANON_KEY%" -H "Authorization: Bearer %VITE_SUPABASE_ANON_KEY%" >nul
if errorlevel 1 (
    echo ❌ Supabase connection failed
) else (
    echo ✅ Supabase connected
)

echo.
echo 🎯 Next Steps:
echo 1. Deploy Edge Functions manually:
echo    supabase functions deploy security-analyzer
echo    supabase functions deploy signed-url-generator
echo    supabase functions deploy finalize-upload
echo    supabase functions deploy chunk-upload
echo.
echo 2. Update .env.local with your actual values
echo 3. Run: npm run dev
echo 4. Test at: http://localhost:5173
echo.
echo 🎉 Setup check complete!
pause
