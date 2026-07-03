#!/bin/bash
# Setup Script for الناظر Platform
# Run this to deploy all Edge Functions and configurations

echo "🚀 Setting up الناظر Platform..."
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if supabase CLI is installed
if ! command -v supabase &> /dev/null; then
    echo -e "${RED}❌ Supabase CLI not found!${NC}"
    echo "Install it: npm install -g supabase"
    exit 1
fi

echo -e "${YELLOW}📦 Deploying Edge Functions...${NC}"

# Deploy Edge Functions
echo "Deploying security-analyzer..."
supabase functions deploy security-analyzer || echo -e "${RED}Failed to deploy security-analyzer${NC}"

echo "Deploying signed-url-generator..."
supabase functions deploy signed-url-generator || echo -e "${RED}Failed to deploy signed-url-generator${NC}"

echo "Deploying finalize-upload..."
supabase functions deploy finalize-upload || echo -e "${RED}Failed to deploy finalize-upload${NC}"

echo "Deploying chunk-upload..."
supabase functions deploy chunk-upload || echo -e "${RED}Failed to deploy chunk-upload${NC}"

echo ""
echo -e "${YELLOW}🔧 Checking Environment Variables...${NC}"
echo "Make sure these are set in your .env.local:"
echo "  - VITE_SUPABASE_URL"
echo "  - VITE_SUPABASE_ANON_KEY"
echo "  - VITE_UPSTASH_REDIS_REST_URL (optional)"
echo "  - VITE_UPSTASH_REDIS_REST_TOKEN (optional)"
echo ""

echo -e "${YELLOW}🧪 Running Tests...${NC}"

# Test 1: Check if site is running
echo "Testing site availability..."
curl -s -o /dev/null -w "%{http_code}" https://elnazer.vercel.app > /tmp/status.txt
if [ "$(cat /tmp/status.txt)" == "200" ]; then
    echo -e "${GREEN}✅ Site is up${NC}"
else
    echo -e "${RED}❌ Site returned $(cat /tmp/status.txt)${NC}"
fi

# Test 2: Check Supabase connection
echo "Testing Supabase connection..."
curl -s "${VITE_SUPABASE_URL}/rest/v1/courses?limit=1" \
    -H "apikey: ${VITE_SUPABASE_ANON_KEY}" \
    -H "Authorization: Bearer ${VITE_SUPABASE_ANON_KEY}" > /dev/null

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Supabase connected${NC}"
else
    echo -e "${RED}❌ Supabase connection failed${NC}"
fi

echo ""
echo -e "${GREEN}🎉 Setup complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Update .env.local with your actual values"
echo "2. Run: npm run dev"
echo "3. Test the platform at http://localhost:5173"
echo ""
echo "To run load tests:"
echo "  npm install -g artillery"
echo "  artillery run load-test.yml"
