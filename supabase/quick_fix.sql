-- Quick Fix for RLS and Permissions

-- Enable RLS
ALTER TABLE student_mistakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;

-- Drop existing policies
DROP POLICY IF EXISTS "temp_all" ON student_mistakes;
DROP POLICY IF EXISTS "temp_all" ON quizzes;
DROP POLICY IF EXISTS "temp_all" ON units;

-- Create open policies for testing
CREATE POLICY "temp_all" ON student_mistakes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "temp_all" ON quizzes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "temp_all" ON units FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Grant permissions
GRANT ALL ON student_mistakes TO authenticated;
GRANT ALL ON quizzes TO authenticated;
GRANT ALL ON units TO authenticated;

SELECT 'RLS fixed!' as status;