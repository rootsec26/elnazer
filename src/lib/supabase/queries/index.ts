// Unit Content Queries - Main Export File
// This file exports all query functions for the 5 content tabs

// Units and Grades
export {
  getUnitsByGrade,
  getGrades,
  getAllGrades,
  getUnitById,
} from './units';

// Videos
export {
  getVideosByUnit,
  getVideoById,
  createVideo,
  updateVideo,
  deleteVideo,
  getVideosByLevelAndUnit,
} from './videos';

// Files
export {
  getFilesByUnit,
  getFileById,
  createFile,
  updateFile,
  deleteFile,
  getFilesByLevelAndUnit,
} from './files';

// Vocabulary
export {
  getVocabularyByUnit,
  getVocabularyById,
  createVocabulary,
  updateVocabulary,
  deleteVocabulary,
  getVocabularyByLevelAndUnit,
} from './vocabulary';

// Quizzes
export {
  getQuizzesByUnit,
  getQuizById,
  createQuiz,
  updateQuiz,
  deleteQuiz,
  getQuizzesByLevelAndUnit,
  getActiveQuizzesByUnit,
} from './quizzes';

// Announcements
export {
  getAnnouncementsByUnit,
  getAnnouncementById,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getAnnouncementsByLevelAndUnit,
  getUrgentAnnouncementsByUnit,
} from './announcements';