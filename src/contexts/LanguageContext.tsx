import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
} from "react";

export type Language = "en" | "ar";
export type Dir = "ltr" | "rtl";

export const LANG_STORAGE_KEY = "platform_lang";
export const LEGACY_LANG_STORAGE_KEY = "preferred_lang";
export const DEFAULT_LANGUAGE: Language = "ar";

export type TranslationKey =
  // ── Brand / Nav ──
  | "brandName"
  | "brandTagline"
  | "nav.home"
  | "nav.news"
  | "nav.subjects"
  | "nav.courses"
  | "nav.quizzes"
  | "nav.leaderboard"
  | "nav.addSummary"
  | "nav.summaries"
  | "nav.admin"
  | "nav.profile"
  | "nav.mistakes"
  | "nav.logout"
  | "nav.privacy"
  // ── Auth ──
  | "auth.signUp"
  | "auth.login"
  | "auth.continueGoogle"
  | "auth.connecting"
  | "auth.backHome"
  | "auth.alreadyHaveAccount"
  | "auth.signInLink"
  | "auth.joinMessage"
  | "auth.signInMessage"
  | "auth.googleError"
  | "auth.signInTitle"
  | "auth.signUpTitle"
  | "auth.dontHaveAccount"
  | "auth.signUpLink"
  | "auth.notRegistered"
  | "auth.alreadyRegistered"
  // ── Actions ──
  | "actions.qr"
  | "actions.scanQr"
  | "actions.openOnMobile"
  | "actions.viewPendingMistakes"
  // ── Aria ──
  | "aria.navMenu"
  | "aria.closeMenu"
  // ── Language ──
  | "lang.switchToArabic"
  | "lang.switchToEnglish"
  | "lang.currentLang"
  // ── Sidebar ──
  | "sidebar.account"
  | "sidebar.loading"
  // ── HomePage ──
  | "home.level1"
  | "home.level1Desc"
  | "home.level1Badge"
  | "home.level2"
  | "home.level2Desc"
  | "home.level2Badge"
  | "home.level3"
  | "home.level3Desc"
  | "home.level3Badge"
  | "home.aboutBadge"
  | "home.aboutHeading1"
  | "home.aboutHeading2"
  | "home.aboutHeading3"
  | "home.aboutDesc"
  | "home.featureVideo"
  | "home.featureResources"
  | "home.featureQuizzes"
  | "home.progressTitle"
  | "home.progressDesc"
  | "home.supportTitle"
  | "home.supportDesc"
  | "home.statStudents"
  | "home.statStudentsSub"
  | "home.statVideos"
  | "home.statVideosSub"
  | "home.statMaterials"
  | "home.statMaterialsSub"
  | "home.statInteractive"
  | "home.statInteractiveSub"
  | "home.chooseLevel"
  | "home.chooseLevelHighlight"
  | "home.chooseLevelDesc"
  | "home.accessMaterials"
  | "home.featuredMaterials"
  | "home.viewAll"
  | "home.loadingSummaries"
  | "home.noSummaries"
  | "home.noSummariesDesc"
  | "home.editSummary"
  | "home.instructorName"
  | "home.instructorBadge"
  | "home.instructorTagline"
  // ── ChooseLevelSection (Systems & Grades) ──
  | "home.systemsTitle"
  | "home.systemsHighlight"
  | "home.systemsDesc"
  | "home.systemGeneral"
  | "home.systemGeneralDesc"
  | "home.systemGeneralBadge"
  | "home.systemAzhari"
  | "home.systemAzhariDesc"
  | "home.systemAzhariBadge"
  | "home.systemBaccalaureate"
  | "home.systemBaccalaureateDesc"
  | "home.systemBaccalaureateBadge"
  | "home.systemPreparatory"
  | "home.systemPreparatoryDesc"
  | "home.systemPreparatoryBadge"
  | "home.chooseGrade"
  | "home.chooseGradeDesc"
  | "home.backToSystems"
  | "home.grade1"
  | "home.grade2"
  | "home.grade3"
  | "home.gradePrep1"
  | "home.gradePrep2"
  | "home.gradePrep3"
  | "home.yourLevelBadge"
  // ── NewsPage ──
  | "news.badge"
  | "news.heading1"
  | "news.heading2"
  | "news.headingHighlight"
  | "news.desc"
  | "news.addBtn"
  | "news.searchPlaceholder"
  | "news.filterAll"
  | "news.filterImportant"
  | "news.filterUpdates"
  | "news.filterVeryImportant"
  | "news.sortLatest"
  | "news.sortOldest"
  | "news.noNews"
  | "news.noNewsDesc"
  | "news.summary"
  | "news.appeal"
  | "news.delete"
  | "news.unknown"
  | "news.fillFields"
  | "news.addedSuccess"
  | "news.newNewsNeedsReview"
  | "news.newNewsPublished"
  | "news.addError"
  // ── SubjectsPage ──
  | "subjects.badge"
  | "subjects.heading"
  | "subjects.headingHighlight"
  | "subjects.desc"
  | "subjects.startLearning"
  // ── SubjectsGrid ──
  | "subjectsGrid.explore"
  | "subjectsGrid.noSubjects"
  | "subjectsGrid.noSubjectsDesc"
  // ── CoursesPage ──
  | "courses.badge"
  | "courses.heading1"
  | "courses.headingHighlight"
  | "courses.desc"
  | "courses.searchPlaceholder"
  | "courses.noCourses"
  | "courses.noCoursesSearch"
  | "courses.noCoursesSoon"
  | "courses.availableCourses"
  | "courses.bundles"
  | "courses.activeEnrollments"
  | "courses.students"
  | "courses.totalLessons"
  | "courses.lessons"
  | "courses.allLevels"
  | "courses.free"
  | "courses.continueLearning"
  | "courses.viewDetails"
  | "courses.untitled"
  | "courses.noDescription"
  | "courses.instructor"
  | "courses.welcomeTitle"
  | "courses.welcomeBody"
  // ── ProfilePage ──
  | "profile.pleaseSignIn"
  | "profile.signInDesc"
  | "profile.signIn"
  | "profile.myProfile"
  | "profile.manageAccount"
  | "profile.superAdmin"
  | "profile.doctorAdmin"
  | "profile.assistantAdmin"
  | "profile.student"
  | "profile.refreshStatus"
  | "profile.displayName"
  | "profile.displayNamePlaceholder"
  | "profile.save"
  | "profile.notSet"
  | "profile.emailAddress"
  | "profile.memberSince"
  | "profile.lastSignIn"
  | "profile.notAvailable"
  | "profile.notificationSettings"
  | "profile.manageNotifications"
  | "profile.backToHome"
  | "profile.adminPanel"
  | "profile.editProfile"
  | "profile.nameError"
  // ── QuizDashboardPage ──
  | "quiz.title"
  | "quiz.desc"
  | "quiz.grade"
  | "quiz.allGrades"
  | "quiz.unit"
  | "quiz.allUnits"
  | "quiz.deleteConfirm"
  // ── Footer ──
  | "footer.brandDesc"
  | "footer.quickLinks"
  | "footer.supportHeading"
  | "footer.supportDesc"
  | "footer.whatsappMido"
  | "footer.whatsappNada"
  | "footer.developedBy"
  | "footer.developedByLabel"
  | "footer.aiStudent"
  | "footer.copyright"
  | "footer.whatsappMsg"
  // ── FeatureCards ──
  | "features.videoTitle"
  | "features.videoSub"
  | "features.filesTitle"
  | "features.filesSub"
  | "features.quizzesTitle"
  | "features.quizzesSub"
  | "features.certsTitle"
  | "features.certsSub"
  // ── Common ──
  | "common.loading"
  | "common.error"
  | "common.retry"
  | "common.save"
  | "common.cancel"
  | "common.delete"
  | "common.edit"
  | "common.search"
  | "common.close"
  | "common.back"
  | "common.next"
  | "common.submit"
  | "common.yes"
  | "common.no"
  | "common.or"
  | "common.and"
  | "common.noData"
  | "common.showing"
  | "common.of"
  | "common.level"
  | "common.allLevels"
  // ── HomePage (About description split) ──
  | "home.aboutDescPart1"
  | "home.aboutDescHighlight"
  | "home.aboutDescPart2"
  | "home.aboutDescName"
  | "home.aboutDescPart3"
  | "home.instructorShortName"
  // ── NewsPage (extended) ──
  | "news.headingLead"
  | "news.headingAccent"
  | "news.headingTail"
  | "news.bannerAlt"
  | "news.gridView"
  | "news.listView"
  | "news.newNewsAdminBody"
  | "news.publishedBody"
  | "news.typeAnnouncement"
  | "news.typeUpdate"
  | "news.typeVeryImportant"
  // ── SummariesListPage ──
  | "summaries.title"
  | "summaries.subtitle"
  | "summaries.searchPlaceholder"
  | "summaries.allLevels"
  | "summaries.allSubjects"
  | "summaries.activeFilters"
  | "summaries.searchFilterLabel"
  | "summaries.clearAll"
  | "summaries.resultsCount"
  | "summaries.resultsCountOne"
  | "summaries.loading"
  | "summaries.noSummaries"
  | "summaries.emptyAll"
  | "summaries.emptyFiltered"
  | "summaries.readMore"
  // ── PrivacyPolicyPage ──
  | "privacy.title"
  | "privacy.subtitle"
  | "privacy.introTitle"
  | "privacy.introBody"
  | "privacy.collectTitle"
  | "privacy.collectIntro"
  | "privacy.item1"
  | "privacy.item2"
  | "privacy.item3"
  | "privacy.item4"
  | "privacy.item5"
  | "privacy.item6"
  | "privacy.moreDetails"
  | "privacy.moreDetailsHint"
  | "privacy.protectionTitle"
  | "privacy.protectionBody"
  | "privacy.questionsTitle"
  | "privacy.questionsDesc"
  | "privacy.contactWhatsapp"
  // ── PrivacyDetailsPage ──
  | "privacy.details.backLink"
  | "privacy.details.title"
  | "privacy.details.subtitle"
  | "privacy.details.purposeLabel"
  | "privacy.details.detailsLabel"
  | "privacy.details.securityTitle"
  | "privacy.details.securityBody1"
  | "privacy.details.securityBody2"
  | "privacy.necessity.auth"
  | "privacy.necessity.content"
  | "privacy.necessity.personalization"
  | "privacy.necessity.engagement"
  | "privacy.necessity.tracking"
  | "privacy.necessity.optional"
  | "privacy.type1.title"
  | "privacy.type1.purpose"
  | "privacy.type1.detail1"
  | "privacy.type1.detail2"
  | "privacy.type1.detail3"
  | "privacy.type2.title"
  | "privacy.type2.purpose"
  | "privacy.type2.detail1"
  | "privacy.type2.detail2"
  | "privacy.type2.detail3"
  | "privacy.type3.title"
  | "privacy.type3.purpose"
  | "privacy.type3.detail1"
  | "privacy.type3.detail2"
  | "privacy.type3.detail3"
  | "privacy.type4.title"
  | "privacy.type4.purpose"
  | "privacy.type4.detail1"
  | "privacy.type4.detail2"
  | "privacy.type4.detail3"
  | "privacy.type5.title"
  | "privacy.type5.purpose"
  | "privacy.type5.detail1"
  | "privacy.type5.detail2"
  | "privacy.type5.detail3"
  | "privacy.type6.title"
  | "privacy.type6.purpose"
  | "privacy.type6.detail1"
  | "privacy.type6.detail2"
  | "privacy.type6.detail3"
  // ── StudentTermsModal ──
  | "terms.title"
  | "terms.subtitle"
  | "terms.warningTitle"
  | "terms.warningBody"
  | "terms.rule1.title"
  | "terms.rule1.body"
  | "terms.rule1.note"
  | "terms.rule2.title"
  | "terms.rule2.body"
  | "terms.rule2.note"
  | "terms.rule3.title"
  | "terms.rule3.body1"
  | "terms.rule3.body2"
  | "terms.rule3.note"
  | "terms.rule4.title"
  | "terms.rule4.body"
  | "terms.agreeTitle"
  | "terms.agreeDesc"
  | "terms.errorSave"
  | "terms.errorUnexpected"
  | "terms.decline"
  | "terms.processing"
  | "terms.accept"
  // ── AppealFormModal ──
  | "appeal.title"
  | "appeal.submit"
  | "appeal.submitting"
  | "appeal.contentLabel"
  | "appeal.contentTypeLabel"
  | "appeal.typeSummary"
  | "appeal.typeNews"
  | "appeal.noteLabel"
  | "appeal.noteName"
  | "appeal.reasonLabel"
  | "appeal.reasonPlaceholder"
  | "appeal.reason.inaccurate"
  | "appeal.reason.copyright"
  | "appeal.reason.inappropriate"
  | "appeal.reason.spam"
  | "appeal.reason.other"
  | "appeal.descriptionLabel"
  | "appeal.descriptionPlaceholder"
  | "appeal.footerNote"
  | "appeal.notifyTitle"
  | "appeal.notifyBody"
  // ── DigitalBadges ──
  | "badges.rarity.common"
  | "badges.rarity.uncommon"
  | "badges.rarity.rare"
  | "badges.rarity.epic"
  | "badges.rarity.legendary"
  | "badges.earned"
  | "badges.locked"
  | "badges.progress"
  | "badges.points"
  | "badges.newBadge"
  | "badges.pointsEarned"
  | "badges.category.all"
  | "badges.category.achievements"
  | "badges.category.streaks"
  | "badges.category.quizMaster"
  | "badges.category.special"
  | "badges.loading"
  | "badges.title"
  | "badges.subtitle"
  | "badges.collected"
  | "badges.recentlyEarned"
  | "badges.yourBadges"
  | "badges.noBadges"
  | "badges.noBadgesHint"
  // ── HighlightText ──
  | "highlight.clickToLearn"
  | "highlight.searchPlaceholder"
  | "highlight.lookUp";

type Translations = Record<TranslationKey, string>;

export const translations: Record<Language, Translations> = {
  en: {
    // ── Brand / Nav ──
    brandName: "Al-Nazir",
    brandTagline: "English Platform",
    "nav.home": "Home",
    "nav.news": "News",
    "nav.subjects": "Subjects",
    "nav.courses": "Courses",
    "nav.quizzes": "Quizzes",
    "nav.leaderboard": "Leaderboard",
    "nav.addSummary": "Add Summary",
    "nav.summaries": "Summaries",
    "nav.admin": "Admin",
    "nav.profile": "Profile",
    "nav.mistakes": "Mistakes",
    "nav.logout": "Logout",
    "nav.privacy": "Privacy Policy",
    // ── Auth ──
    "auth.signUp": "Sign Up",
    "auth.login": "Log In",
    "auth.continueGoogle": "Continue with Google",
    "auth.connecting": "Connecting...",
    "auth.backHome": "Back to home",
    "auth.alreadyHaveAccount": "Already have an account? ",
    "auth.signInLink": "Sign in",
    "auth.joinMessage": "Join Al-Nazir for your English learning journey",
    "auth.signInMessage": "Sign in with your Google account to continue.",
    "auth.googleError": "Unable to start Google sign-in. Please try again.",
    "auth.signInTitle": "Sign In",
    "auth.signUpTitle": "Sign Up",
    "auth.dontHaveAccount": "Don't have an account? ",
    "auth.signUpLink": "Sign up",
    "auth.notRegistered": "Account not found. Please sign up first.",
    "auth.alreadyRegistered": "An account with this email already exists. Please sign in.",
    // ── Actions ──
    "actions.qr": "QR",
    "actions.scanQr": "Scan QR to open platform",
    "actions.openOnMobile": "Open on Mobile (QR)",
    "actions.viewPendingMistakes": "View Pending Mistakes",
    // ── Aria ──
    "aria.navMenu": "Navigation menu",
    "aria.closeMenu": "Close menu",
    // ── Language ──
    "lang.switchToArabic": "Switch to العربية",
    "lang.switchToEnglish": "Switch to English",
    "lang.currentLang": "EN",
    // ── Sidebar ──
    "sidebar.account": "Account",
    "sidebar.loading": "Loading...",
    // ── HomePage ──
    "home.level1": "1st Secondary",
    "home.level1Desc": "Begin your English journey with foundational grammar and vocabulary",
    "home.level1Badge": "Term 1 & 2",
    "home.level2": "2nd Secondary",
    "home.level2Desc": "Advance your skills with literature and complex structures",
    "home.level2Badge": "Full Syllabus",
    "home.level3": "3rd Secondary",
    "home.level3Desc": "Master English with advanced composition and analysis",
    "home.level3Badge": "Thanaweya Amma",
    "home.aboutBadge": "ABOUT US",
    "home.aboutHeading1": "About",
    "home.aboutHeading2": "Al-Nazir",
    "home.aboutHeading3": "Platform",
    "home.aboutDesc": "Al-Nazir English Platform is an interactive learning space designed to help students master English language skills with confidence. Created by Mr. Mohamed Abdelnaby, the platform provides high-quality video lessons, study materials, quizzes, and tracking tools to support your learning journey.",
    "home.featureVideo": "HD Video Lessons For All Levels",
    "home.featureResources": "Study Resources & Guides",
    "home.featureQuizzes": "Interactive Quizzes & Tests",
    "home.progressTitle": "Progress Tracking",
    "home.progressDesc": "Track your progress and improve step by step",
    "home.supportTitle": "Expert Support",
    "home.supportDesc": "Get help from our team anytime you need",
    "home.statStudents": "Active Students",
    "home.statStudentsSub": "Learning with us every day",
    "home.statVideos": "Video Lessons",
    "home.statVideosSub": "High-quality content for all levels",
    "home.statMaterials": "Study Materials",
    "home.statMaterialsSub": "PDFs, worksheets and guides",
    "home.statInteractive": "Interactive Learning",
    "home.statInteractiveSub": "Engaging content for every student",
    "home.chooseLevel": "Choose Your",
    "home.chooseLevelHighlight": "Level",
    "home.chooseLevelDesc": "Select your secondary year to access tailored English learning materials",
    "home.accessMaterials": "Access Materials",
    "home.featuredMaterials": "Featured Materials",
    "home.viewAll": "View All",
    "home.loadingSummaries": "Loading summaries...",
    "home.noSummaries": "No approved summaries for active subjects currently",
    "home.noSummariesDesc": "New summaries and materials will appear here as soon as they're approved.",
    "home.editSummary": "Edit Summary",
    "home.instructorName": "Mr. Mohamed Abdelnaby (Mr. MIDO)",
    "home.instructorBadge": "Founder & English Instructor",
    "home.instructorTagline": "Empowering Secondary Students for Excellence",
    // ── ChooseLevelSection (Systems & Grades) ──
    "home.systemsTitle": "Choose Your",
    "home.systemsHighlight": "System",
    "home.systemsDesc": "Select your academic system to access tailored English learning materials",
    "home.systemGeneral": "General Secondary",
    "home.systemGeneralDesc": "Secondary education for students aged 15-18",
    "home.systemGeneralBadge": "1st/2nd/3rd Secondary",
    "home.systemAzhari": "Azhari Secondary",
    "home.systemAzhariDesc": "Secondary education under Al-Azhar",
    "home.systemAzhariBadge": "Azhari 1st/2nd/3rd Secondary",
    "home.systemBaccalaureate": "Baccalaureate",
    "home.systemBaccalaureateDesc": "2nd Secondary only (Baccalaureate track)",
    "home.systemBaccalaureateBadge": "Baccalaureate 2nd Secondary",
    "home.systemPreparatory": "Preparatory School",
    "home.systemPreparatoryDesc": "Preparatory education for intermediate stage",
    "home.systemPreparatoryBadge": "1st/2nd/3rd Preparatory",
    "home.chooseGrade": "Choose Your",
    "home.chooseGradeDesc": "Select your grade level within the chosen system",
    "home.backToSystems": "Back to Systems",
    "home.grade1": "1st Secondary",
    "home.grade2": "2nd Secondary",
    "home.grade3": "3rd Secondary",
    "home.gradePrep1": "1st Preparatory",
    "home.gradePrep2": "2nd Preparatory",
    "home.gradePrep3": "3rd Preparatory",
    "home.yourLevelBadge": "Your Level",
    // ── NewsPage ──
    "news.badge": "STAY UPDATED",
    "news.heading1": "News &",
    "news.heading2": "Announcements",
    "news.headingHighlight": "Important",
    "news.desc": "Stay up to date with everything that matters in your academic journey",
    "news.addBtn": "+ Add important news",
    "news.searchPlaceholder": "Search news...",
    "news.filterAll": "All",
    "news.filterImportant": "Important Announcements",
    "news.filterUpdates": "Updates",
    "news.filterVeryImportant": "Very Important",
    "news.sortLatest": "Latest",
    "news.sortOldest": "Oldest",
    "news.noNews": "No news yet",
    "news.noNewsDesc": "Try changing your search criteria or be the first to add important news",
    "news.summary": "Summary:",
    "news.appeal": "Appeal",
    "news.delete": "Delete",
    "news.unknown": "Unknown",
    "news.fillFields": "Please fill in all required fields",
    "news.addedSuccess": "News added successfully!",
    "news.newNewsNeedsReview": "New news needs review",
    "news.newNewsPublished": "New news!",
    "news.addError": "An error occurred while adding news",
    // ── SubjectsPage ──
    "subjects.badge": "Explore & Learn",
    "subjects.heading": "English",
    "subjects.headingHighlight": "Subjects",
    "subjects.desc": "Choose a subject to explore English learning materials carefully designed for your success.",
    "subjects.startLearning": "Start Learning",
    // ── SubjectsGrid ──
    "subjectsGrid.explore": "Explore Materials",
    "subjectsGrid.noSubjects": "No Subjects Available",
    "subjectsGrid.noSubjectsDesc": "English learning materials will be added soon",
    // ── CoursesPage ──
    "courses.badge": "ACADEMIC COURSES & BUNDLES",
    "courses.heading1": "Master English With",
    "courses.headingHighlight": "Premium Courses",
    "courses.desc": "Explore interactive masterclasses, curriculum bundles, and exam prep courses designed specifically for secondary school success.",
    "courses.searchPlaceholder": "Search courses, grammar topics, or bundles...",
    "courses.noCourses": "No Courses Available",
    "courses.noCoursesSearch": "We couldn't find any courses matching your search. Try different keywords!",
    "courses.noCoursesSoon": "New courses will be added soon — check back later!",
    "courses.availableCourses": "Available Courses",
    "courses.bundles": "Bundles",
    "courses.activeEnrollments": "Active Enrolments",
    "courses.students": "Students",
    "courses.totalLessons": "Total Lessons",
    "courses.lessons": "Lessons",
    "courses.allLevels": "All Levels",
    "courses.free": "Free",
    "courses.continueLearning": "Continue Learning",
    "courses.viewDetails": "View Course Details",
    "courses.untitled": "Untitled Course",
    "courses.noDescription": "No description provided.",
    "courses.instructor": "Instructor",
    "courses.welcomeTitle": "Welcome to the course!",
    "courses.welcomeBody": "You now have full access to all lessons in this course.",
    // ── ProfilePage ──
    "profile.pleaseSignIn": "Please Sign In First",
    "profile.signInDesc": "Please sign in to view your profile",
    "profile.signIn": "Sign In",
    "profile.myProfile": "My Profile",
    "profile.manageAccount": "Manage your account settings",
    "profile.superAdmin": "Super Admin",
    "profile.doctorAdmin": "Doctor Admin",
    "profile.assistantAdmin": "Assistant Admin",
    "profile.student": "Student",
    "profile.refreshStatus": "Refresh Status",
    "profile.displayName": "DISPLAY NAME",
    "profile.displayNamePlaceholder": "Enter your display name",
    "profile.save": "Save",
    "profile.notSet": "Not set",
    "profile.emailAddress": "EMAIL ADDRESS",
    "profile.memberSince": "MEMBER SINCE",
    "profile.lastSignIn": "LAST SIGN IN",
    "profile.notAvailable": "Not available",
    "profile.notificationSettings": "Notification Settings",
    "profile.manageNotifications": "Manage your notification preferences",
    "profile.backToHome": "Back to Home",
    "profile.adminPanel": "Admin Panel",
    "profile.editProfile": "Edit Profile",
    "profile.nameError": "An error occurred while updating the display name",
    // ── QuizDashboardPage ──
    "quiz.title": "Quizzes",
    "quiz.desc": "Browse, take, and manage your quizzes",
    "quiz.grade": "Grade",
    "quiz.allGrades": "All Grades",
    "quiz.unit": "Unit",
    "quiz.allUnits": "All Units",
    "quiz.deleteConfirm": "Are you sure you want to delete this quiz?",
    // ── Footer ──
    "footer.brandDesc": "A premium English learning platform for secondary school students. Master grammar, literature, and communication skills with expert-curated content.",
    "footer.quickLinks": "Quick Links",
    "footer.supportHeading": "Support & Help",
    "footer.supportDesc": "Have a question or encountered an issue?",
    "footer.whatsappMido": "WhatsApp Mr. Mido",
    "footer.whatsappNada": "WhatsApp Mrs. Nada",
    "footer.developedBy": "Developed By",
    "footer.developedByLabel": "Developed by",
    "footer.aiStudent": "AI Student",
    "footer.copyright": "All Rights Reserved",
    "footer.whatsappMsg": "Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!",
    // ── FeatureCards ──
    "features.videoTitle": "Video Lessons",
    "features.videoSub": "HD tutorials",
    "features.filesTitle": "Study Files",
    "features.filesSub": "PDFs & Docs",
    "features.quizzesTitle": "Quizzes",
    "features.quizzesSub": "Online exams",
    "features.certsTitle": "Certificates",
    "features.certsSub": "Earn rewards",
    // ── Common ──
    "common.loading": "Loading...",
    "common.error": "An error occurred",
    "common.retry": "Retry",
    "common.save": "Save",
    "common.cancel": "Cancel",
    "common.delete": "Delete",
    "common.edit": "Edit",
    "common.search": "Search",
    "common.close": "Close",
    "common.back": "Back",
    "common.next": "Next",
    "common.submit": "Submit",
    "common.yes": "Yes",
    "common.no": "No",
    "common.or": "or",
    "common.and": "and",
    "common.noData": "No data available",
    "common.showing": "Showing",
    "common.of": "of",
    "common.level": "Level",
    "common.allLevels": "All Levels",
    // ── HomePage (About description split) ──
    "home.aboutDescPart1":
      "Al-Nazir English Platform is an interactive learning space designed to help students master",
    "home.aboutDescHighlight": "English language skills",
    "home.aboutDescPart2": "with confidence. Created by",
    "home.aboutDescName": "Mr. Mohamed Abdelnaby",
    "home.aboutDescPart3":
      ", the platform provides high-quality video lessons, study materials, quizzes, and tracking tools to support your learning journey.",
    "home.instructorShortName": "Mr. MIDO",
    // ── NewsPage (extended) ──
    "news.headingLead": "News &",
    "news.headingAccent": "Important",
    "news.headingTail": "Announcements",
    "news.bannerAlt": "News & Announcements Banner",
    "news.gridView": "Grid view",
    "news.listView": "List view",
    "news.newNewsAdminBody":
      'A new {type} news item titled "{title}" was submitted and needs review.',
    "news.publishedBody": 'New news published: "{title}"',
    "news.typeAnnouncement": "announcement",
    "news.typeUpdate": "update",
    "news.typeVeryImportant": "very important",
    // ── SummariesListPage ──
    "summaries.title": "All Summaries",
    "summaries.subtitle":
      "Browse all available summaries across every subject and academic level",
    "summaries.searchPlaceholder": "Search summaries...",
    "summaries.allLevels": "All Levels",
    "summaries.allSubjects": "All Subjects",
    "summaries.activeFilters": "Active filters:",
    "summaries.searchFilterLabel": 'Search: "{n}"',
    "summaries.clearAll": "Clear all",
    "summaries.resultsCount": "{n} summaries found",
    "summaries.resultsCountOne": "1 summary found",
    "summaries.loading": "Loading summaries...",
    "summaries.noSummaries": "No Summaries Found",
    "summaries.emptyAll": "No summaries have been published yet.",
    "summaries.emptyFiltered":
      "No summaries match your search criteria. Try adjusting your filters.",
    "summaries.readMore": "Read more →",
    // ── PrivacyPolicyPage ──
    "privacy.title": "Privacy Policy",
    "privacy.subtitle":
      "We prioritize the privacy of your data and the security of your information.",
    "privacy.introTitle": "Introduction",
    "privacy.introBody":
      "This Privacy Policy explains how we collect, use, and protect your information when you use the Al-Nazir English Platform. We are committed to protecting your privacy and ensuring the security of your personal data.",
    "privacy.collectTitle": "Information We Collect",
    "privacy.collectIntro":
      "We collect information that you provide directly when creating an account or using our services:",
    "privacy.item1": "Full name and email address during registration",
    "privacy.item2": "Academic level and educational background",
    "privacy.item3": "Study materials and resources you upload",
    "privacy.item4": "Comments, ratings, and content interactions",
    "privacy.item5": "Performance data in quizzes and examinations",
    "privacy.item6": "Profile picture (if added to your account)",
    "privacy.moreDetails": "More Details",
    "privacy.moreDetailsHint":
      "Learn why we collect each type of information and how we use it",
    "privacy.protectionTitle": "Data Protection",
    "privacy.protectionBody":
      "We use advanced encryption technologies and international security protocols to protect your data from unauthorized access. All data is securely stored using Supabase cloud services with enterprise-grade security measures including SSL encryption, row-level security (RLS), and regular security audits.",
    "privacy.questionsTitle": "Have Any Questions?",
    "privacy.questionsDesc":
      "If you have any questions about our privacy policy, please don't hesitate to contact us.",
    "privacy.contactWhatsapp": "Contact via WhatsApp",
    // ── PrivacyDetailsPage ──
    "privacy.details.backLink": "Back to Privacy Policy",
    "privacy.details.title": "Collected Information Details",
    "privacy.details.subtitle":
      "A detailed explanation of each type of information we collect and why we collect it",
    "privacy.details.purposeLabel": "Purpose of Collection:",
    "privacy.details.detailsLabel": "Details and Explanation:",
    "privacy.details.securityTitle": "Our Commitment to Security and Privacy",
    "privacy.details.securityBody1":
      "All collected information is protected with the latest encryption and security technologies. We do not use your data for commercial purposes or share it with third parties.",
    "privacy.details.securityBody2":
      "You can request deletion of your data or modify privacy settings at any time through your profile page.",
    "privacy.necessity.auth": "Essential for Auth",
    "privacy.necessity.content": "Essential for Functions",
    "privacy.necessity.personalization": "Useful for Personalization",
    "privacy.necessity.engagement": "Useful for Improvement",
    "privacy.necessity.tracking": "Useful for Tracking",
    "privacy.necessity.optional": "Optional",
    "privacy.type1.title": "Full Name and Email Address during Registration",
    "privacy.type1.purpose": "Authentication and Communication",
    "privacy.type1.detail1":
      "Your full name is used to display your identity in your profile and content interactions",
    "privacy.type1.detail2":
      "Email address is essential for account authentication and sending important notifications",
    "privacy.type1.detail3":
      "All data is encrypted and stored securely in the database with SSL protection",
    "privacy.type2.title": "Academic Level and Educational Background",
    "privacy.type2.purpose": "Personalizing Learning Experience",
    "privacy.type2.detail1":
      "Helps display content appropriate for your academic level",
    "privacy.type2.detail2":
      "Facilitates finding study materials related to your specialization",
    "privacy.type2.detail3":
      "Improves accuracy of recommendations and suggested content",
    "privacy.type3.title": "Study Materials and Resources You Upload",
    "privacy.type3.purpose": "Knowledge Sharing and Educational Content",
    "privacy.type3.detail1":
      "Content you upload is saved to share with other students",
    "privacy.type3.detail2":
      "Helps build a comprehensive and useful study library",
    "privacy.type3.detail3":
      "All content is verified for quality before being published",
    "privacy.type4.title": "Comments, Ratings, and Content Interactions",
    "privacy.type4.purpose": "Improving Content Quality and Engagement",
    "privacy.type4.detail1": "Helps understand user opinions and improve content",
    "privacy.type4.detail2": "Builds an interactive and helpful study community",
    "privacy.type4.detail3":
      "Helps identify the highest quality and most useful content",
    "privacy.type5.title": "Performance Data in Quizzes and Examinations",
    "privacy.type5.purpose": "Tracking Academic Progress",
    "privacy.type5.detail1":
      "Helps analyze strengths and weaknesses in different subjects",
    "privacy.type5.detail2":
      "Provides useful statistics to improve study methods",
    "privacy.type5.detail3":
      "Keeps results confidential and does not share with others",
    "privacy.type6.title": "Profile Picture (if added to your profile)",
    "privacy.type6.purpose": "Enhancing Personal Interaction",
    "privacy.type6.detail1":
      "Your photo appears in your profile and in comments/interactions",
    "privacy.type6.detail2":
      "Helps build a trusted personal identity in the study community",
    "privacy.type6.detail3":
      "Can be deleted or changed at any time from profile settings",
    // ── StudentTermsModal ──
    "terms.title": "Terms & Conditions",
    "terms.subtitle": "Please read carefully before accessing the course",
    "terms.warningTitle": "IMPORTANT: Strict Platform Rules",
    "terms.warningBody":
      "Violation of these rules will result in automatic bans. No exceptions.",
    "terms.rule1.title": "1. Account Logout Limit",
    "terms.rule1.body":
      "You may NOT log out more than **2 times in 24 hours**. On the **3rd logout**, you will receive an **automatic 4-week (28-day) ban**.",
    "terms.rule1.note":
      "⚠️ Each logout is tracked with your IP address and device.",
    "terms.rule2.title": "2. Lecture Code Attempts (PERMANENT BAN)",
    "terms.rule2.body":
      "You have **3 attempts** to enter the correct lecture code. After **3 wrong attempts**, you will be **PERMANENTLY BANNED** from accessing that course.",
    "terms.rule2.note":
      "🚫 To restore access, the admin MUST contact the platform engineer manually. This process may take several days.",
    "terms.rule3.title": "3. Device Switching Detection",
    "terms.rule3.body1":
      "The platform detects when you switch devices. **On the 2nd device switch**, you will be automatically logged out.",
    "terms.rule3.body2":
      "On the **3rd device switch**, you will receive an **automatic 10-day ban**.",
    "terms.rule3.note": "📱 Your device fingerprint is tracked for security.",
    "terms.rule4.title": "4. No Account Sharing",
    "terms.rule4.body":
      "Sharing your account or codes with others will result in immediate permanent ban and possible legal action.",
    "terms.agreeTitle":
      "I have read, understood, and agree to ALL the terms above.",
    "terms.agreeDesc":
      "I understand that violating any rule will result in automatic bans without warning, and some bans require contacting the platform engineer to lift.",
    "terms.errorSave": "Failed to save acceptance. Please try again.",
    "terms.errorUnexpected": "An unexpected error occurred.",
    "terms.decline": "Decline (No Access)",
    "terms.processing": "Processing...",
    "terms.accept": "I Agree & Accept",
    // ── AppealFormModal ──
    "appeal.title": "Submit Appeal",
    "appeal.submit": "Submit Appeal",
    "appeal.submitting": "Submitting...",
    "appeal.contentLabel": "Content:",
    "appeal.contentTypeLabel": "Content type:",
    "appeal.typeSummary": "Summary",
    "appeal.typeNews": "News",
    "appeal.noteLabel": "Note:",
    "appeal.noteName": "The appeal will be submitted under the name:",
    "appeal.reasonLabel": "Appeal reason *",
    "appeal.reasonPlaceholder": "Select a reason...",
    "appeal.reason.inaccurate": "Inaccurate content",
    "appeal.reason.copyright": "Copyright violation",
    "appeal.reason.inappropriate": "Inappropriate content",
    "appeal.reason.spam": "Spam or promotional content",
    "appeal.reason.other": "Other reason",
    "appeal.descriptionLabel": "Problem description (optional)",
    "appeal.descriptionPlaceholder": "Please describe the problem in detail...",
    "appeal.footerNote":
      "Your appeal will be reviewed by the admin team. Thank you for helping improve content quality.",
    "appeal.notifyTitle": "New content appeal",
    "appeal.notifyBody":
      'An appeal has been submitted on {type} "{title}" for reason: {reason}',
    // ── DigitalBadges ──
    "badges.rarity.common": "Common",
    "badges.rarity.uncommon": "Uncommon",
    "badges.rarity.rare": "Rare",
    "badges.rarity.epic": "Epic",
    "badges.rarity.legendary": "Legendary",
    "badges.earned": "Earned",
    "badges.locked": "Locked",
    "badges.progress": "{n}% progress",
    "badges.points": "+{n} pts",
    "badges.newBadge": "New Badge!",
    "badges.pointsEarned": "+{n} points earned",
    "badges.category.all": "All Badges",
    "badges.category.achievements": "Achievements",
    "badges.category.streaks": "Streaks",
    "badges.category.quizMaster": "Quiz Master",
    "badges.category.special": "Special",
    "badges.loading": "Loading badges...",
    "badges.title": "Digital Badges",
    "badges.subtitle": "Earn badges by completing achievements and streaks",
    "badges.collected": "Badges Collected",
    "badges.recentlyEarned": "Recently Earned",
    "badges.yourBadges": "Your Badges",
    "badges.noBadges": "No badges yet",
    "badges.noBadgesHint": "Complete quizzes to earn badges",
    // ── HighlightText ──
    "highlight.clickToLearn": "Click to learn more",
    "highlight.searchPlaceholder": "Search glossary...",
    "highlight.lookUp": "Look up in Glossary",
  },
  ar: {
    // ── Brand / Nav ──
    brandName: "الناظر",
    brandTagline: "منصة اللغة الإنجليزية",
    "nav.home": "الرئيسية",
    "nav.news": "الأخبار",
    "nav.subjects": "المواد",
    "nav.courses": "الكورسات",
    "nav.quizzes": "الاختبارات",
    "nav.leaderboard": "لوحة الصدارة",
    "nav.addSummary": "إضافة ملخص",
    "nav.summaries": "الملخصات",
    "nav.admin": "الإدارة",
    "nav.profile": "الملف الشخصي",
    "nav.mistakes": "الأخطاء",
    "nav.logout": "تسجيل الخروج",
    "nav.privacy": "سياسة الخصوصية",
    // ── Auth ──
    "auth.signUp": "إنشاء حساب",
    "auth.login": "تسجيل الدخول",
    "auth.continueGoogle": "المتابعة بحساب جوجل",
    "auth.connecting": "جاري الاتصال...",
    "auth.backHome": "العودة للرئيسية",
    "auth.alreadyHaveAccount": "لديك حساب بالفعل؟ ",
    "auth.signInLink": "تسجيل الدخول",
    "auth.joinMessage": "انضم إلى الناظر لرحلة تعلم الإنجليزية",
    "auth.signInMessage": "سجّل الدخول بحساب جوجل للمتابعة.",
    "auth.googleError": "تعذر بدء تسجيل الدخول بجوجل. يرجى المحاولة مرة أخرى.",
    "auth.signInTitle": "تسجيل الدخول",
    "auth.signUpTitle": "إنشاء حساب جديد",
    "auth.dontHaveAccount": "ليس لديك حساب؟ ",
    "auth.signUpLink": "إنشاء حساب",
    "auth.notRegistered": "هذا الحساب غير موجود، يرجى إنشاء حساب جديد أولاً.",
    "auth.alreadyRegistered": "لديك حساب بالفعل على المنصة. يرجى تسجيل الدخول.",
    // ── Actions ──
    "actions.qr": "QR",
    "actions.scanQr": "امسح الرمز لفتح المنصة",
    "actions.openOnMobile": "افتح على الهاتف (QR)",
    "actions.viewPendingMistakes": "عرض الأخطاء المعلقة",
    // ── Aria ──
    "aria.navMenu": "قائمة التنقل",
    "aria.closeMenu": "إغلاق القائمة",
    // ── Language ──
    "lang.switchToArabic": "التبديل إلى العربية",
    "lang.switchToEnglish": "Switch to English",
    "lang.currentLang": "عربي",
    // ── Sidebar ──
    "sidebar.account": "الحساب",
    "sidebar.loading": "جاري التحميل...",
    // ── HomePage ──
    "home.level1": "أولى ثانوي",
    "home.level1Desc": "ابدأ رحلتك في الإنجليزية مع القواعد والمفردات الأساسية",
    "home.level1Badge": "الفصل الأول والثاني",
    "home.level2": "ثانية ثانوي",
    "home.level2Desc": "طوّر مهاراتك مع الأدب والتركيبات المعقدة",
    "home.level2Badge": "المنهج الكامل",
    "home.level3": "ثالثة ثانوي",
    "home.level3Desc": "أتقن الإنجليزية مع الكتابة المتقدمة والتحليل",
    "home.level3Badge": "Thanaweya Amma",
    "home.aboutBadge": "من نحن",
    "home.aboutHeading1": "عن",
    "home.aboutHeading2": "الناظر",
    "home.aboutHeading3": "المنصة",
    "home.aboutDesc": "منصة الناظر للغة الإنجليزية هي مساحة تعلم تفاعلية مصممة لمساعدة الطلاب على إتقان مهارات اللغة الإنجليزية بثقة. أنشأها الأستاذ محمد عبد النبي، وتوفر المنصة دروس فيديو عالية الجودة، ومواد دراسية، واختبارات، وأدوات تتبع لدعم رحلة تعلمك.",
    "home.featureVideo": "دروس فيديو بدقة عالية لجميع المستويات",
    "home.featureResources": "موارد ودروس دراسية",
    "home.featureQuizzes": "اختبارات وامتحانات تفاعلية",
    "home.progressTitle": "تتبع التقدم",
    "home.progressDesc": "تابع تقدمك وتحسن خطوة بخطوة",
    "home.supportTitle": "دعم متخصص",
    "home.supportDesc": "احصل على المساعدة من فريقنا في أي وقت تحتاجه",
    "home.statStudents": "طلاب نشطون",
    "home.statStudentsSub": "يتعلمون معنا كل يوم",
    "home.statVideos": "دروس فيديو",
    "home.statVideosSub": "محتوى عالي الجودة لجميع المستويات",
    "home.statMaterials": "مواد دراسية",
    "home.statMaterialsSub": "ملفات PDF وورش عمل وأدلة",
    "home.statInteractive": "تعلم تفاعلي",
    "home.statInteractiveSub": "محتوى جذاب لكل طالب",
    "home.chooseLevel": "اختر",
    "home.chooseLevelHighlight": "مستواك",
    "home.chooseLevelDesc": "اختر سنة الثانوية للوصول إلى مواد تعلم الإنجليزية المخصصة لك",
    "home.accessMaterials": "الوصول للمواد",
    "home.featuredMaterials": "مواد مميزة",
    "home.viewAll": "عرض الكل",
    "home.loadingSummaries": "جاري تحميل الملخصات...",
    "home.noSummaries": "لا توجد ملخصات معتمدة حالياً للمواد النشطة",
    "home.noSummariesDesc": "ستظهر الملخصات والمواد الجديدة هنا بمجرد اعتمادها.",
    "home.editSummary": "تعديل الملخص",
    "home.instructorName": "الأستاذ محمد عبد النبي (أ. ميدو)",
    "home.instructorBadge": "مؤسس ومدرس الإنجليزية",
    "home.instructorTagline": "تمكين طلاب المرحلة الثانوية للتميز",
    // ── ChooseLevelSection (Systems & Grades) ──
    "home.systemsTitle": "اختر",
    "home.systemsHighlight": "النظام",
    "home.systemsDesc": "اختر النظام الأكاديمي للوصول إلى مواد تعلم الإنجليزية المخصصة لك",
    "home.systemGeneral": "الثانوية العامة",
    "home.systemGeneralDesc": "ثانوية عامة للطلاب من 15-18 عاماً",
    "home.systemGeneralBadge": "أولى / ثانية / ثالثة ثانوي",
    "home.systemAzhari": "الثانوية الأزهرية",
    "home.systemAzhariDesc": "ثانوية أزهرية",
    "home.systemAzhariBadge": "أولى أزهر / ثانية أزهر / ثالثة أزهر",
    "home.systemBaccalaureate": "البكالوريا - 2 ثانوي",
    "home.systemBaccalaureateDesc": "البكالوريا - الصف الثاني ثانوي",
    "home.systemBaccalaureateBadge": "بكالوريا - ثانوي ثاني",
    "home.systemPreparatory": "المرحلة الإعدادية",
    "home.systemPreparatoryDesc": "المرحلة الإعدادية",
    "home.systemPreparatoryBadge": "أولى / ثانية / ثالثة إعدادي",
    "home.chooseGrade": "اختر",
    "home.chooseGradeDesc": "اختر الصف الدراسي داخل النظام المختار",
    "home.backToSystems": "العودة للأنظمة",
    "home.grade1": "أولى ثانوي",
    "home.grade2": "ثانية ثانوي",
    "home.grade3": "ثالثة ثانوي",
    "home.gradePrep1": "أولى إعدادي",
    "home.gradePrep2": "ثانية إعدادي",
    "home.gradePrep3": "ثالثة إعدادي",
    "home.yourLevelBadge": "مستواك",
    // ── NewsPage ──
    "news.badge": "ابقَ على اطلاع",
    "news.heading1": "الأخبار و",
    "news.heading2": "الإعلانات",
    "news.headingHighlight": "المهمة",
    "news.desc": "تابع كل ما هو مهم في رحلتك الأكاديمية",
    "news.addBtn": "+ إضافة خبر مهم",
    "news.searchPlaceholder": "البحث في الأخبار...",
    "news.filterAll": "الكل",
    "news.filterImportant": "إعلانات مهمة",
    "news.filterUpdates": "تحديثات",
    "news.filterVeryImportant": "مهم جداً",
    "news.sortLatest": "الأحدث",
    "news.sortOldest": "الأقدم",
    "news.noNews": "لا توجد أخبار بعد",
    "news.noNewsDesc": "جرّب تغيير معايير البحث أو كن أول من يضيف خبراً مهماً",
    "news.summary": "ملخص:",
    "news.appeal": "استئناف",
    "news.delete": "حذف",
    "news.unknown": "غير معروف",
    "news.fillFields": "يرجى ملء جميع الحقول المطلوبة",
    "news.addedSuccess": "تمت إضافة الخبر بنجاح!",
    "news.newNewsNeedsReview": "خبر جديد يحتاج مراجعة",
    "news.newNewsPublished": "خبر جديد!",
    "news.addError": "حدث خطأ أثناء إضافة الخبر",
    // ── SubjectsPage ──
    "subjects.badge": "استكشف وتعلم",
    "subjects.heading": "المواد",
    "subjects.headingHighlight": "الإنجليزية",
    "subjects.desc": "اختر مادة لاستكشاف مواد تعلم الإنجليزية المصممة بعناية لنجاحك.",
    "subjects.startLearning": "ابدأ التعلم",
    // ── SubjectsGrid ──
    "subjectsGrid.explore": "استكشف المواد",
    "subjectsGrid.noSubjects": "لا توجد مواد متاحة",
    "subjectsGrid.noSubjectsDesc": "ستضاف مواد تعلم الإنجليزية قريباً",
    // ── CoursesPage ──
    "courses.badge": "كورسات ومجموعات أكاديمية",
    "courses.heading1": "أتقن الإنجليزية مع",
    "courses.headingHighlight": "كورسات متميزة",
    "courses.desc": "استكشف الدورات التفاعلية والمجموعات المناهجية وكورسات التحضير للامتحانات المصممة خصيصاً لنجاح المرحلة الثانوية.",
    "courses.searchPlaceholder": "ابحث عن كورسات، مواضيع قواعد، أو مجموعات...",
    "courses.noCourses": "لا توجد كورسات متاحة",
    "courses.noCoursesSearch": "لم نتمكن من إيجاد كورسات تطابق بحثك. جرّب كلمات مختلفة!",
    "courses.noCoursesSoon": "ستضاف كورسات جديدة قريباً — تحقق لاحقاً!",
    "courses.availableCourses": "الكورسات المتاحة",
    "courses.bundles": "المجموعات",
    "courses.activeEnrollments": "التسجيلات النشطة",
    "courses.students": "الطلاب",
    "courses.totalLessons": "إجمالي الدروس",
    "courses.lessons": "دروس",
    "courses.allLevels": "جميع المستويات",
    "courses.free": "مجاني",
    "courses.continueLearning": "متابعة التعلم",
    "courses.viewDetails": "عرض تفاصيل الكورس",
    "courses.untitled": "كورس بدون عنوان",
    "courses.noDescription": "لم يتم تقديم وصف.",
    "courses.instructor": "المدرس",
    "courses.welcomeTitle": "مرحباً بك في الكورس!",
    "courses.welcomeBody": "لديك الآن وصول كامل لجميع دروس هذا الكورس.",
    // ── ProfilePage ──
    "profile.pleaseSignIn": "يرجى تسجيل الدخول أولاً",
    "profile.signInDesc": "يرجى تسجيل الدخول لعرض ملفك الشخصي",
    "profile.signIn": "تسجيل الدخول",
    "profile.myProfile": "ملفي الشخصي",
    "profile.manageAccount": "إدارة إعدادات حسابك",
    "profile.superAdmin": "مدير عام",
    "profile.doctorAdmin": "مدير طبي",
    "profile.assistantAdmin": "مساعد إداري",
    "profile.student": "طالب",
    "profile.refreshStatus": "تحديث الحالة",
    "profile.displayName": "الاسم المعروض",
    "profile.displayNamePlaceholder": "أدخل اسمك المعروض",
    "profile.save": "حفظ",
    "profile.notSet": "غير محدد",
    "profile.emailAddress": "البريد الإلكتروني",
    "profile.memberSince": "عضو منذ",
    "profile.lastSignIn": "آخر تسجيل دخول",
    "profile.notAvailable": "غير متاح",
    "profile.notificationSettings": "إعدادات الإشعارات",
    "profile.manageNotifications": "إدارة تفضيلات الإشعارات",
    "profile.backToHome": "العودة للرئيسية",
    "profile.adminPanel": "لوحة الإدارة",
    "profile.editProfile": "تعديل الملف الشخصي",
    "profile.nameError": "حدث خطأ أثناء تحديث الاسم المعروض",
    // ── QuizDashboardPage ──
    "quiz.title": "الاختبارات",
    "quiz.desc": "تصفح واستعد وأدر اختباراتك",
    "quiz.grade": "الصف",
    "quiz.allGrades": "جميع الصفوف",
    "quiz.unit": "الوحدة",
    "quiz.allUnits": "جميع الوحدات",
    "quiz.deleteConfirm": "هل أنت متأكد أنك تريد حذف هذا الاختبار؟",
    // ── Footer ──
    "footer.brandDesc": "منصة تعلم الإنجليزية المتميزة لطلاب المرحلة الثانوية. أتقن القواعد والأدب ومهارات التواصل مع محتوى يُعد بخبرة.",
    "footer.quickLinks": "روابط سريعة",
    "footer.supportHeading": "الدعم والمساعدة",
    "footer.supportDesc": "لديك سؤال أو واجهت مشكلة؟",
    "footer.whatsappMido": "واتساب الأستاذ ميدو",
    "footer.whatsappNada": "واتساب الأستاذة ندى",
    "footer.developedBy": "تم التطوير بواسطة",
    "footer.developedByLabel": "تطوير",
    "footer.aiStudent": "طالب ذكاء اصطناعي",
    "footer.copyright": "جميع الحقوق محفوظة",
    "footer.whatsappMsg": "مرحباً! أنا مهتم بمعرفة المزيد عن دوراتكم الإنجليزية والبرامج المتاحة. هل يمكنكم تزويدني بمزيد من التفاصيل عن الدورات والجداول والرسوم؟ شكراً لكم!",
    // ── FeatureCards ──
    "features.videoTitle": "دروس فيديو",
    "features.videoSub": "دروس عالية الجودة",
    "features.filesTitle": "ملفات دراسية",
    "features.filesSub": "PDF ومستندات",
    "features.quizzesTitle": "اختبارات",
    "features.quizzesSub": "امتحانات أونلاين",
    "features.certsTitle": "شهادات",
    "features.certsSub": "احصل على مكافآت",
    // ── Common ──
    "common.loading": "جاري التحميل...",
    "common.error": "حدث خطأ",
    "common.retry": "إعادة المحاولة",
    "common.save": "حفظ",
    "common.cancel": "إلغاء",
    "common.delete": "حذف",
    "common.edit": "تعديل",
    "common.search": "بحث",
    "common.close": "إغلاق",
    "common.back": "رجوع",
    "common.next": "التالي",
    "common.submit": "إرسال",
    "common.yes": "نعم",
    "common.no": "لا",
    "common.or": "أو",
    "common.and": "و",
    "common.noData": "لا توجد بيانات",
    "common.showing": "عرض",
    "common.of": "من",
    "common.level": "المستوى",
    "common.allLevels": "جميع المستويات",
    // ── HomePage (About description split) ──
    "home.aboutDescPart1":
      "منصة الناظر للغة الإنجليزية هي مساحة تعلم تفاعلية مصممة لمساعدة الطلاب على إتقان",
    "home.aboutDescHighlight": "مهارات اللغة الإنجليزية",
    "home.aboutDescPart2": "بثقة. أنشأها",
    "home.aboutDescName": "الأستاذ محمد عبد النبي",
    "home.aboutDescPart3":
      "، وتوفر المنصة دروس فيديو عالية الجودة، ومواد دراسية، واختبارات، وأدوات تتبع لدعم رحلة تعلمك.",
    "home.instructorShortName": "أ. ميدو",
    // ── NewsPage (extended) ──
    "news.headingLead": "الأخبار و",
    "news.headingAccent": "الإعلانات",
    "news.headingTail": "المهمة",
    "news.bannerAlt": "لافتة الأخبار والإعلانات",
    "news.gridView": "عرض شبكي",
    "news.listView": "عرض قائمة",
    "news.newNewsAdminBody":
      'تم إضافة خبر جديد من نوع {type} بعنوان "{title}" ويحتاج إلى مراجعة.',
    "news.publishedBody": 'تم نشر خبر جديد: "{title}"',
    "news.typeAnnouncement": "إعلان",
    "news.typeUpdate": "تحديث",
    "news.typeVeryImportant": "مهم جداً",
    // ── SummariesListPage ──
    "summaries.title": "جميع الملخصات",
    "summaries.subtitle":
      "تصفح جميع الملخصات المتاحة في كل المواد والمستويات الأكاديمية",
    "summaries.searchPlaceholder": "ابحث في الملخصات...",
    "summaries.allLevels": "جميع المستويات",
    "summaries.allSubjects": "جميع المواد",
    "summaries.activeFilters": "عوامل التصفية النشطة:",
    "summaries.searchFilterLabel": 'البحث: "{n}"',
    "summaries.clearAll": "مسح الكل",
    "summaries.resultsCount": "تم العثور على {n} ملخص",
    "summaries.resultsCountOne": "تم العثور على ملخص واحد",
    "summaries.loading": "جاري تحميل الملخصات...",
    "summaries.noSummaries": "لا توجد ملخصات",
    "summaries.emptyAll": "لم يتم نشر أي ملخصات بعد.",
    "summaries.emptyFiltered":
      "لا توجد ملخصات تطابق معايير البحث. جرّب تعديل عوامل التصفية.",
    "summaries.readMore": "اقرأ المزيد ←",
    // ── PrivacyPolicyPage ──
    "privacy.title": "سياسة الخصوصية",
    "privacy.subtitle": "نولي خصوصية بياناتك وأمان معلوماتك أولوية قصوى.",
    "privacy.introTitle": "مقدمة",
    "privacy.introBody":
      "توضح سياسة الخصوصية هذه كيف نجمع معلوماتك ونستخدمها ونحميها عند استخدامك منصة الناظر للغة الإنجليزية. نحن ملتزمون بحماية خصوصيتك وضمان أمان بياناتك الشخصية.",
    "privacy.collectTitle": "المعلومات التي نجمعها",
    "privacy.collectIntro":
      "نجمع المعلومات التي تقدمها مباشرة عند إنشاء حساب أو استخدام خدماتنا:",
    "privacy.item1": "الاسم الكامل والبريد الإلكتروني أثناء التسجيل",
    "privacy.item2": "المستوى الأكاديمي والخلفية التعليمية",
    "privacy.item3": "المواد والمصادر الدراسية التي ترفعها",
    "privacy.item4": "التعليقات والتقييمات والتفاعلات مع المحتوى",
    "privacy.item5": "بيانات الأداء في الاختبارات والامتحانات",
    "privacy.item6": "الصورة الشخصية (إذا أضفتها إلى حسابك)",
    "privacy.moreDetails": "المزيد من التفاصيل",
    "privacy.moreDetailsHint":
      "تعرّف على سبب جمعنا لكل نوع من المعلومات وكيفية استخدامها",
    "privacy.protectionTitle": "حماية البيانات",
    "privacy.protectionBody":
      "نستخدم تقنيات تشفير متقدمة وبروتوكولات أمان عالمية لحماية بياناتك من الوصول غير المصرح به. يتم تخزين جميع البيانات بشكل آمن باستخدام خدمات Supabase السحابية مع إجراءات أمنية بمستوى المؤسسات تشمل تشفير SSL وأمان مستوى الصفوف (RLS) وتدقيقات أمنية دورية.",
    "privacy.questionsTitle": "هل لديك أي أسئلة؟",
    "privacy.questionsDesc":
      "إذا كانت لديك أي أسئلة حول سياسة الخصوصية، فلا تتردد في التواصل معنا.",
    "privacy.contactWhatsapp": "تواصل عبر واتساب",
    // ── PrivacyDetailsPage ──
    "privacy.details.backLink": "العودة إلى سياسة الخصوصية",
    "privacy.details.title": "تفاصيل المعلومات المجمعة",
    "privacy.details.subtitle":
      "شرح تفصيلي لكل نوع من المعلومات التي نجمعها وسبب جمعها",
    "privacy.details.purposeLabel": "الغرض من الجمع:",
    "privacy.details.detailsLabel": "التفاصيل والتوضيح:",
    "privacy.details.securityTitle": "التزامنا بالأمان والخصوصية",
    "privacy.details.securityBody1":
      "جميع المعلومات المجمعة محمية بأحدث تقنيات التشفير والأمان. نحن لا نستخدم بياناتك لأغراض تجارية ولا نشاركها مع أطراف ثالثة.",
    "privacy.details.securityBody2":
      "يمكنك طلب حذف بياناتك أو تعديل إعدادات الخصوصية في أي وقت من خلال صفحة ملفك الشخصي.",
    "privacy.necessity.auth": "أساسي للمصادقة",
    "privacy.necessity.content": "أساسي للوظائف",
    "privacy.necessity.personalization": "مفيد للتخصيص",
    "privacy.necessity.engagement": "مفيد للتحسين",
    "privacy.necessity.tracking": "مفيد للتتبع",
    "privacy.necessity.optional": "اختياري",
    "privacy.type1.title": "الاسم الكامل والبريد الإلكتروني أثناء التسجيل",
    "privacy.type1.purpose": "المصادقة والتواصل",
    "privacy.type1.detail1":
      "يُستخدم اسمك الكامل لعرض هويتك في ملفك الشخصي وعند التفاعل مع المحتوى",
    "privacy.type1.detail2":
      "البريد الإلكتروني ضروري لمصادقة الحساب وإرسال الإشعارات المهمة",
    "privacy.type1.detail3":
      "جميع البيانات مشفرة ومخزنة بشكل آمن في قاعدة البيانات بحماية SSL",
    "privacy.type2.title": "المستوى الأكاديمي والخلفية التعليمية",
    "privacy.type2.purpose": "تخصيص تجربة التعلم",
    "privacy.type2.detail1": "يساعد في عرض المحتوى المناسب لمستواك الأكاديمي",
    "privacy.type2.detail2": "يسهل العثور على المواد الدراسية المتعلقة بتخصصك",
    "privacy.type2.detail3": "يحسن دقة التوصيات والمحتوى المقترح",
    "privacy.type3.title": "المواد والمصادر الدراسية التي ترفعها",
    "privacy.type3.purpose": "مشاركة المعرفة والمحتوى التعليمي",
    "privacy.type3.detail1": "يتم حفظ المحتوى الذي ترفعه لمشاركته مع الطلاب الآخرين",
    "privacy.type3.detail2": "يساعد في بناء مكتبة دراسية شاملة ومفيدة",
    "privacy.type3.detail3": "يتم التحقق من جودة كل المحتوى قبل نشره",
    "privacy.type4.title": "التعليقات والتقييمات والتفاعلات مع المحتوى",
    "privacy.type4.purpose": "تحسين جودة المحتوى والتفاعل",
    "privacy.type4.detail1": "يساعد في فهم آراء المستخدمين وتحسين المحتوى",
    "privacy.type4.detail2": "يبني مجتمعاً دراسياً تفاعلياً ومفيداً",
    "privacy.type4.detail3": "يساعد في تحديد المحتوى الأعلى جودة والأكثر فائدة",
    "privacy.type5.title": "بيانات الأداء في الاختبارات والامتحانات",
    "privacy.type5.purpose": "تتبع التقدم الأكاديمي",
    "privacy.type5.detail1": "يساعد في تحليل نقاط القوة والضعف في المواد المختلفة",
    "privacy.type5.detail2": "يوفر إحصائيات مفيدة لتحسين طرق الدراسة",
    "privacy.type5.detail3": "تبقى النتائج سرية ولا تتم مشاركتها مع الآخرين",
    "privacy.type6.title": "الصورة الشخصية (إذا أضفتها إلى ملفك)",
    "privacy.type6.purpose": "تعزيز التفاعل الشخصي",
    "privacy.type6.detail1": "تظهر صورتك في ملفك الشخصي وفي التعليقات والتفاعلات",
    "privacy.type6.detail2": "يساعد في بناء هوية شخصية موثوقة في المجتمع الدراسي",
    "privacy.type6.detail3": "يمكن حذفها أو تغييرها في أي وقت من إعدادات الملف الشخصي",
    // ── StudentTermsModal ──
    "terms.title": "الشروط والأحكام",
    "terms.subtitle": "يرجى القراءة بعناية قبل الوصول إلى الكورس",
    "terms.warningTitle": "مهم: قواعد صارمة للمنصة",
    "terms.warningBody": "مخالفة هذه القواعد تؤدي إلى حظر تلقائي. دون أي استثناء.",
    "terms.rule1.title": "1. حد تسجيل الخروج من الحساب",
    "terms.rule1.body":
      "لا يجوز لك تسجيل الخروج أكثر من **مرتين خلال 24 ساعة**. عند **تسجيل الخروج الثالث**، ستحصل على **حظر تلقائي لمدة 4 أسابيع (28 يوماً)**.",
    "terms.rule1.note": "⚠️ يتم تتبع كل عملية تسجيل خروج عبر عنوان IP وجهازك.",
    "terms.rule2.title": "2. محاولات كود المحاضرة (حظر دائم)",
    "terms.rule2.body":
      "لديك **3 محاولات** لإدخال كود المحاضرة الصحيح. بعد **3 محاولات خاطئة**، سيتم **حظرك نهائياً** من الوصول إلى ذلك الكورس.",
    "terms.rule2.note":
      "🚫 لاستعادة الوصول، يجب على الإدارة التواصل يدوياً مع مهندس المنصة. قد تستغرق هذه العملية عدة أيام.",
    "terms.rule3.title": "3. اكتشاف تبديل الأجهزة",
    "terms.rule3.body1":
      "تكتشف المنصة عند تبديلك للأجهزة. **عند التبديل الثاني للجهاز**، سيتم تسجيل خروجك تلقائياً.",
    "terms.rule3.body2":
      "عند **التبديل الثالث للجهاز**، ستحصل على **حظر تلقائي لمدة 10 أيام**.",
    "terms.rule3.note": "📱 يتم تتبع بصمة جهازك لأغراض أمنية.",
    "terms.rule4.title": "4. عدم مشاركة الحساب",
    "terms.rule4.body":
      "مشاركة حسابك أو الأكواد مع الآخرين تؤدي إلى حظر دائم فوري وربما إجراءات قانونية.",
    "terms.agreeTitle": "لقد قرأت وفهمت وأوافق على جميع الشروط المذكورة أعلاه.",
    "terms.agreeDesc":
      "أفهم أن مخالفة أي قاعدة ستؤدي إلى حظر تلقائي دون تحذير، وأن بعض الحظر يتطلب التواصل مع مهندس المنصة لرفعه.",
    "terms.errorSave": "فشل حفظ الموافقة. يرجى المحاولة مرة أخرى.",
    "terms.errorUnexpected": "حدث خطأ غير متوقع.",
    "terms.decline": "رفض (بدون وصول)",
    "terms.processing": "جاري المعالجة...",
    "terms.accept": "أوافق وأقبل",
    // ── AppealFormModal ──
    "appeal.title": "إرسال استئناف",
    "appeal.submit": "إرسال الاستئناف",
    "appeal.submitting": "جاري الإرسال...",
    "appeal.contentLabel": "المحتوى:",
    "appeal.contentTypeLabel": "نوع المحتوى:",
    "appeal.typeSummary": "ملخص",
    "appeal.typeNews": "خبر",
    "appeal.noteLabel": "ملاحظة:",
    "appeal.noteName": "سيتم إرسال الاستئناف باسم:",
    "appeal.reasonLabel": "سبب الاستئناف *",
    "appeal.reasonPlaceholder": "اختر السبب...",
    "appeal.reason.inaccurate": "محتوى غير دقيق",
    "appeal.reason.copyright": "انتهاك حقوق النشر",
    "appeal.reason.inappropriate": "محتوى غير لائق",
    "appeal.reason.spam": "محتوى مزعج أو ترويجي",
    "appeal.reason.other": "سبب آخر",
    "appeal.descriptionLabel": "وصف المشكلة (اختياري)",
    "appeal.descriptionPlaceholder": "يرجى وصف المشكلة بالتفصيل...",
    "appeal.footerNote":
      "سيتم مراجعة استئنافك من قبل فريق الإدارة. شكراً لمساعدتك في تحسين جودة المحتوى.",
    "appeal.notifyTitle": "استئناف جديد على المحتوى",
    "appeal.notifyBody":
      'تم إرسال استئناف على {type} بعنوان "{title}" والسبب: {reason}',
    // ── DigitalBadges ──
    "badges.rarity.common": "عادي",
    "badges.rarity.uncommon": "غير شائع",
    "badges.rarity.rare": "نادر",
    "badges.rarity.epic": "ملحمي",
    "badges.rarity.legendary": "أسطوري",
    "badges.earned": "تم الحصول عليه",
    "badges.locked": "مقفل",
    "badges.progress": "تقدم {n}%",
    "badges.points": "+{n} نقطة",
    "badges.newBadge": "شارة جديدة!",
    "badges.pointsEarned": "+{n} نقطة مكتسبة",
    "badges.category.all": "جميع الشارات",
    "badges.category.achievements": "الإنجازات",
    "badges.category.streaks": "السلاسل",
    "badges.category.quizMaster": "سيد الاختبارات",
    "badges.category.special": "خاص",
    "badges.loading": "جاري تحميل الشارات...",
    "badges.title": "الشارات الرقمية",
    "badges.subtitle": "احصل على شارات من خلال إنجاز الإنجازات والحفاظ على السلاسل",
    "badges.collected": "شارة تم جمعها",
    "badges.recentlyEarned": "حصلت عليها مؤخراً",
    "badges.yourBadges": "شاراتك",
    "badges.noBadges": "لا توجد شارات بعد",
    "badges.noBadgesHint": "أكمل الاختبارات لتحصل على شارات",
    // ── HighlightText ──
    "highlight.clickToLearn": "انقر لمعرفة المزيد",
    "highlight.searchPlaceholder": "ابحث في المسرد...",
    "highlight.lookUp": "ابحث في المسرد",
  },
};

interface LanguageContextType {
  language: Language;
  dir: Dir;
  t: (key: TranslationKey) => string;
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;
}

const LanguageContext = createContext<LanguageContextType | undefined>(
  undefined
);

function getInitialLanguage(): Language {
  try {
    const saved =
      localStorage.getItem(LANG_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_LANG_STORAGE_KEY);
    if (saved === "en" || saved === "ar") return saved;
  } catch {
    // localStorage unavailable — fall through to default
  }
  return DEFAULT_LANGUAGE;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  const applyDocumentDirection = useCallback((lang: Language) => {
    const dir: Dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;
  }, []);

  useEffect(() => {
    applyDocumentDirection(language);
  }, [language, applyDocumentDirection]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // localStorage unavailable — keep in-memory state only
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "en" ? "ar" : "en");
  }, [language, setLanguage]);

  const t = useCallback(
    (key: TranslationKey): string => {
      const dict = translations[language];
      if (dict && Object.prototype.hasOwnProperty.call(dict, key)) {
        return dict[key];
      }
      // Fallback chain: English dictionary → the key itself (never undefined)
      const enDict = translations.en as Record<string, string>;
      if (Object.prototype.hasOwnProperty.call(enDict, key)) {
        return enDict[key];
      }
      if (import.meta.env.DEV) {
        console.warn(`[i18n] Missing translation key: "${key}"`);
      }
      return String(key);
    },
    [language]
  );

  return (
    <LanguageContext.Provider
      value={{
        language,
        dir: language === "ar" ? "rtl" : "ltr",
        t,
        toggleLanguage,
        setLanguage,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
