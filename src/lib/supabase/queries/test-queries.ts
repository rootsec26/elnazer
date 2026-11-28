// Test file to verify all queries are working correctly
import {
  getGrades,
  getUnitsByGrade,
  getVideosByUnit,
  getFilesByUnit,
  getVocabularyByUnit,
  getQuizzesByUnit,
  getAnnouncementsByUnit,
} from './index';

/**
 * Test all queries with a sample grade
 * This function can be called to verify the connection and queries are working
 */
export async function testAllQueries(): Promise<void> {
  console.log('🧪 Testing Supabase Queries...\n');

  try {
    // Test 1: Get all grades
    console.log('1️⃣ Testing getGrades()...');
    const grades = await getGrades();
    console.log(`✅ Found ${grades.length} grades:`, grades);
    console.log('');

    if (grades.length === 0) {
      console.warn('⚠️ No grades found. Make sure you have seed data in the database.');
      return;
    }

    // Test 2: Get units for the first grade
    const testGrade = grades[0];
    console.log(`2️⃣ Testing getUnitsByGrade("${testGrade}")...`);
    const units = await getUnitsByGrade(testGrade);
    console.log(`✅ Found ${units.length} units for ${testGrade}`);
    console.log('');

    if (units.length === 0) {
      console.warn('⚠️ No units found for this grade.');
      return;
    }

    const testUnit = units[0];
    console.log(`📦 Testing with unit: ${testUnit.unit_name} (ID: ${testUnit.id})`);
    console.log('');

    // Test 3: Get videos for the unit
    console.log('3️⃣ Testing getVideosByUnit()...');
    const videos = await getVideosByUnit(testGrade, testUnit.unit_name);
    console.log(`✅ Found ${videos.length} videos`);
    console.log('');

    // Test 4: Get files for the unit
    console.log('4️⃣ Testing getFilesByUnit()...');
    const files = await getFilesByUnit(testGrade, testUnit.unit_name);
    console.log(`✅ Found ${files.length} files`);
    console.log('');

    // Test 5: Get vocabulary for the unit
    console.log('5️⃣ Testing getVocabularyByUnit()...');
    const vocabulary = await getVocabularyByUnit(testUnit.id);
    console.log(`✅ Found ${vocabulary.length} vocabulary words`);
    console.log('');

    // Test 6: Get quizzes for the unit
    console.log('6️⃣ Testing getQuizzesByUnit()...');
    const quizzes = await getQuizzesByUnit(testGrade, testUnit.unit_name);
    console.log(`✅ Found ${quizzes.length} quizzes`);
    console.log('');

    // Test 7: Get announcements for the unit
    console.log('7️⃣ Testing getAnnouncementsByUnit()...');
    const announcements = await getAnnouncementsByUnit(testGrade, testUnit.unit_name);
    console.log(`✅ Found ${announcements.length} announcements`);
    console.log('');

    console.log('🎉 All queries tested successfully!');
    console.log('\n📊 Summary:');
    console.log(`   - Grades: ${grades.length}`);
    console.log(`   - Units (for ${testGrade}): ${units.length}`);
    console.log(`   - Videos: ${videos.length}`);
    console.log(`   - Files: ${files.length}`);
    console.log(`   - Vocabulary: ${vocabulary.length}`);
    console.log(`   - Quizzes: ${quizzes.length}`);
    console.log(`   - Announcements: ${announcements.length}`);
  } catch (error) {
    console.error('❌ Error testing queries:', error);
    throw error;
  }
}

// Auto-run tests if this file is executed directly
if (require.main === module) {
  testAllQueries()
    .then(() => {
      console.log('\n✅ Test completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Test failed:', error);
      process.exit(1);
    });
}