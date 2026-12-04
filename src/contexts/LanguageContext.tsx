import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
  useCallback,
  useMemo,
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
  | "nav.store"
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
  | "auth.captchaError"
  | "auth.captchaRequired"
  | "auth.captchaExpired"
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
  | "home.chooseGradeHighlight"
  | "home.chooseGradeDesc"
  | "home.backToSystems"
  | "home.grade1"
  | "home.grade2"
  | "home.grade3"
  | "home.gradePrep1"
  | "home.gradePrep2"
  | "home.gradePrep3"
  | "home.fullCurriculum"
  | "home.yourLevelBadge"
  | "home.levelImageSoon"
  | "home.pickYear"
  | "home.scrollHint"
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
  | "admin.news.mustBeLoggedIn"
  | "admin.news.uploadError"
  | "admin.news.addTitle"
  | "admin.news.addSubtitle"
  | "admin.news.titleLabel"
  | "admin.news.titlePlaceholder"
  | "admin.news.typeLabel"
  | "admin.news.typeImportant"
  | "admin.news.typeCustom"
  | "admin.news.customCategoryLabel"
  | "admin.news.customCategoryPlaceholder"
  | "admin.news.contentLabel"
  | "admin.news.contentPlaceholder"
  | "admin.news.levelLabel"
  | "admin.news.departmentLabel"
  | "admin.news.allDepartments"
  | "admin.news.subjectLabel"
  | "admin.news.subjectPlaceholder"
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
  // ── Username ──
  | "username.label"
  | "username.placeholder"
  | "username.hint"
  | "username.checking"
  | "username.available"
  | "username.taken"
  | "username.invalid"
  | "username.checkUnavailable"
  | "username.updateError"
  | "username.modalTitle"
  | "username.modalDesc"
  | "username.modalSubmit"
  | "username.profileTitle"
  | "username.profileDesc"
  | "username.saved"
  | "username.cooldown"
  | "username.tooDifferent"
  | "username.reserved"
  // ── Community ──
  | "nav.community"
  | "community.homeTitle"
  | "community.homeDesc"
  | "community.yourHandle"
  | "community.openGroup"
  | "community.members"
  | "community.back"
  | "community.placeholder"
  | "community.send"
  | "community.reply"
  | "community.cancelReply"
  | "community.pinned"
  | "community.deletedMessage"
  | "community.download"
  | "community.empty"
  | "community.loading"
  | "community.error"
  | "community.announcementBanner"
  | "community.mutedBanner"
  | "community.bannedBanner"
  | "community.attach"
  | "community.photo"
  | "community.file"
  | "community.adminPanel"
  | "community.announcementMode"
  | "community.pin"
  | "community.unpin"
  | "community.deleteMessage"
  | "community.mute1h"
  | "community.mute24h"
  | "community.ban"
  | "community.unban"
  | "community.unmute"
  | "community.noMembers"
  | "community.verifiedBadge"
  | "community.batchGroup"
  | "community.batchSubtitle"
  | "community.requestJoin"
  | "community.joinPending"
  | "community.joinRejected"
  | "community.rejoin"
  | "community.whyUsernameTitle"
  | "community.whyUsernameDesc"
  | "community.privateSoonTitle"
  | "community.privateSoonDesc"
  | "community.report"
  | "community.reportTitle"
  | "community.reportSent"
  | "community.reportAgainst"
  | "community.reportReason"
  | "community.reportDetails"
  | "community.reportDetailsPlaceholder"
  | "community.reportSubmit"
  | "community.reasonSpam"
  | "community.reasonHarassment"
  | "community.reasonImpersonation"
  | "community.reasonInappropriate"
  | "community.reasonOther"
  | "community.removeMember"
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
  | "highlight.lookUp"
  // ── Aura (AI tutor) ──
  | "nav.aura"
  | "aura.title"
  | "aura.subtitle"
  | "aura.chooseLesson"
  | "aura.noLessons"
  | "aura.personaLabel"
  | "aura.peer"
  | "aura.peerDesc"
  | "aura.examiner"
  | "aura.examinerDesc"
  | "aura.modeLabel"
  | "aura.englishOnly"
  | "aura.arabicAssist"
  | "aura.start"
  | "aura.starting"
  | "aura.newSession"
  | "aura.inputPlaceholder"
  | "aura.send"
  | "aura.thinking"
  | "aura.verdictPending"
  | "aura.round"
  | "aura.inputDisabled"
  | "aura.back"
  | "aura.statusActive"
  | "aura.statusVerdict"
  | "aura.maxRounds"
  | "aura.resumed"
  | "aura.restricted"
  | "aura.rateLimited"
  | "aura.notEligible"
  | "aura.lockedTitle"
  | "aura.lockedDesc"
  | "aura.lockedCta"
  | "aura.termsTitle"
  | "aura.termsLine1"
  | "aura.termsLine2"
  | "aura.gateTitle"
  | "aura.gateSubtitle"
  | "aura.gateCond1"
  | "aura.gateCond1Done"
  | "aura.gateCond1Pending"
  | "aura.gateCond2"
  | "aura.gateCond2Status"
  | "aura.gateCtaSubscribe"
  | "aura.gateCtaProgress"
  | "aura.modeTutor"
  | "aura.modeTutorDesc"
  | "aura.modeChat"
  | "aura.modeChatDesc"
  | "aura.free.pickSubtitle"
  | "aura.free.chatsTitle"
  | "aura.free.newChat"
  | "aura.free.chatsEmpty"
  | "aura.free.emptyTitle"
  | "aura.free.emptySubtitle"
  | "aura.free.sug1"
  | "aura.free.sug2"
  | "aura.free.sug3"
  | "aura.free.sug4"
  | "aura.free.subtitle"
  | "aura.free.generating"
  | "aura.free.placeholder"
  | "aura.free.send"
  | "aura.free.stop"
  | "aura.free.regenerate"
  | "aura.free.copy"
  | "aura.free.copied"
  | "aura.free.rename"
  | "aura.free.delete"
  | "aura.free.confirmDelete"
  | "aura.free.cancel"
  | "aura.free.retry"
  | "aura.free.errRateLimit"
  | "aura.free.errDaily"
  | "aura.free.errPaused"
  | "aura.free.errDisabled"
  | "aura.free.errRestricted"
  | "aura.free.errOffline"
  | "aura.free.errTimeout"
  | "aura.free.errUpstream"
  | "aura.free.errGeneric"
  | "admin.s360.title"
  | "admin.s360.loading"
  | "admin.s360.retry"
  | "admin.s360.exportCsv"
  | "admin.s360.banned"
  | "admin.s360.ban"
  | "admin.s360.liftBan"
  | "admin.s360.banTitle"
  | "admin.s360.banReason"
  | "admin.s360.banReasonRequired"
  | "admin.s360.permanent"
  | "admin.s360.confirmBan"
  | "admin.s360.cancel"
  | "admin.s360.confirmYes"
  | "admin.s360.pickCourse"
  | "admin.s360.enroll"
  | "admin.s360.unenroll"
  | "admin.s360.enrollOk"
  | "admin.s360.unenrollOk"
  | "admin.s360.banOk"
  | "admin.s360.liftOk"
  | "admin.s360.actionFailed"
  | "admin.s360.reviewTitle"
  | "admin.s360.attempt"
  | "admin.s360.notePlaceholder"
  | "admin.s360.addNote"
  | "admin.s360.emptyNotes"
  | "admin.s360.emptyCourses"
  | "admin.s360.emptyProgress"
  | "admin.s360.emptyQuizzes"
  | "admin.s360.emptyActivity"
  | "admin.s360.enrolledAt"
  | "admin.s360.itemsDone"
  | "admin.s360.noUnit"
  | "admin.s360.profileInfo"
  | "admin.s360.name"
  | "admin.s360.email"
  | "admin.s360.phone"
  | "admin.s360.parentPhone"
  | "admin.s360.level"
  | "admin.s360.registered"
  | "admin.s360.lastLogin"
  | "admin.s360.emailConfirmed"
  | "admin.s360.statCourses"
  | "admin.s360.statTotal"
  | "admin.s360.statLectures"
  | "admin.s360.statInProgress"
  | "admin.s360.statWatch"
  | "admin.s360.statQuizzes"
  | "admin.s360.statFiles"
  | "admin.s360.statLastActivity"
  | "admin.s360.quizAvg"
  | "admin.s360.quizBest"
  | "admin.s360.quizWorst"
  | "admin.s360.auraSessions"
  | "admin.s360.auraCompleted"
  | "admin.s360.auraVerdicts"
  | "admin.s360.auraBadges"
  | "admin.s360.auraFreeChats"
  | "admin.s360.auraFreeMsgs"
  | "admin.s360.auraFlags"
  | "admin.s360.auraPrivacy"
  | "admin.s360.reviewFlags"
  | "admin.s360.tab.overview"
  | "admin.s360.tab.courses"
  | "admin.s360.tab.progress"
  | "admin.s360.tab.quizzes"
  | "admin.s360.tab.aura"
  | "admin.s360.tab.activity"
  | "admin.s360.tab.notes"
  | "aura.getResult"
  | "aura.gettingResult"
  | "aura.resultTitle"
  | "aura.overallScore"
  | "aura.dimAccuracy"
  | "aura.dimSimplicity"
  | "aura.dimDefense"
  | "aura.dimExamples"
  | "aura.dimLanguage"
  | "aura.strengths"
  | "aura.gapsToImprove"
  | "aura.improvementPlan"
  | "aura.modelAnswer"
  | "aura.badgeEarned"
  | "aura.badgeNotEarned"
  | "aura.previewNote"
  | "aura.reasonOverall"
  | "aura.reasonAccuracy"
  | "aura.reasonCritical"
  | "aura.reasonRounds"
  | "aura.reasonWords"
  | "aura.tryAgain"
  | "aura.viewBadges"
  | "aura.voice"
  | "aura.recording"
  | "aura.stopRecording"
  | "aura.voiceDenied"
  | "aura.voicePrivacy"
  | "aura.voicePrivacyOk"
  | "aura.transcribing"
  | "aura.voiceUnavailable"
  | "aura.ttsOn"
  | "aura.ttsOff"
  | "aura.stopSpeaking"
  | "aura.printReport"
  | "aura.history"
  | "aura.historyTitle"
  | "aura.historyEmpty"
  | "aura.scoreOverTime"
  | "aura.badgeStatus"
  // ── Teacher public profile ("Mr Mido") ──
  | "teacher.verifiedBadge"
  | "teacher.followOn"
  | "teacher.facebookAria"
  | "teacher.officialAccount"
  | "teacher.openProfile"
  | "teacher.widgetAria"
  | "teacher.pageTitle"
  | "teacher.metaDescription"
  | "teacher.statStudents"
  | "teacher.statVideos"
  | "teacher.statCourses"
  | "teacher.statQuizzes"
  | "teacher.statNews"
  | "teacher.statSummaries"
  | "teacher.statsTitle"
  | "teacher.aboutTitle"
  | "teacher.experience"
  | "teacher.years"
  | "teacher.wordTitle"
  | "teacher.latestTitle"
  | "teacher.kindVideo"
  | "teacher.kindNews"
  | "teacher.followTitle"
  | "teacher.auraPromoTitle"
  | "teacher.auraPromoDesc"
  | "teacher.roleLine"
  | "teacher.startNow"
  | "teacher.emptyState"
  | "teacher.admin.displayName"
  | "teacher.admin.years"
  | "teacher.admin.taglineEn"
  | "teacher.admin.taglineAr"
  | "teacher.admin.bioEn"
  | "teacher.admin.bioAr"
  | "teacher.admin.messageEn"
  | "teacher.admin.messageAr"
  | "teacher.admin.photo"
  | "teacher.admin.uploadPhoto"
  | "teacher.admin.socialLinks"
  | "teacher.admin.addLink"
  | "teacher.admin.showStats"
  | "teacher.admin.save"
  | "teacher.admin.preview"
  | "teacher.admin.saved"
  | "teacher.admin.uploaded"
  | "teacher.admin.imageOnly"
  | "teacher.admin.maxSize"
  | "teacher.admin.invalidLink"
  | "teacher.admin.invalidPhoto"
  | "teacher.admin.invalidYears"
  // ── Parent Report (public share link) ──
  | "parentReport.pageTitle"
  | "parentReport.studentFallback"
  | "parentReport.visitsTitle"
  | "parentReport.vsPrevWeek"
  | "parentReport.pagesViewed"
  | "parentReport.chipNew"
  | "parentReport.quizzesTitle"
  | "parentReport.quizAttempts"
  | "parentReport.quizAvgScore"
  | "parentReport.completedTitle"
  | "parentReport.itemsCompleted"
  | "parentReport.videosTitle"
  | "parentReport.videoViews"
  | "parentReport.videosCompleted"
  | "parentReport.auraTitle"
  | "parentReport.auraSessions"
  | "parentReport.level"
  | "parentReport.points"
  | "parentReport.streak"
  | "parentReport.printBtn"
  | "parentReport.invalidLink"
  | "parentReport.connectionError"
  | "parentReport.retry"
  | "parentReport.emptyBody"
  | "parentReport.footer"
  | "parentReport.activeToday"
  | "parentReport.activeYesterday"
  | "parentReportAdmin.badgeNone"
  | "parentReportAdmin.badgeActive"
  | "parentReportAdmin.badgeExpired"
  | "parentReportAdmin.badgeRevoked"
  | "parentReportAdmin.expiresOn"
  | "parentReportAdmin.lastViewed"
  | "parentReportAdmin.views"
  | "parentReportAdmin.manageBtn"
  | "parentReportAdmin.dialogTitle"
  | "parentReportAdmin.labelField"
  | "parentReportAdmin.labelPlaceholder"
  | "parentReportAdmin.labelHint"
  | "parentReportAdmin.createBtn"
  | "parentReportAdmin.createNewBtn"
  | "parentReportAdmin.confirmForce"
  | "parentReportAdmin.forceWarning"
  | "parentReportAdmin.cancel"
  | "parentReportAdmin.onceWarning"
  | "parentReportAdmin.linkLabel"
  | "parentReportAdmin.copy"
  | "parentReportAdmin.copied"
  | "parentReportAdmin.whatsappTitle"
  | "parentReportAdmin.phoneLabel"
  | "parentReportAdmin.phoneInvalid"
  | "parentReportAdmin.sendWhatsApp"
  | "parentReportAdmin.revoke"
  | "parentReportAdmin.revokeConfirm"
  | "parentReportAdmin.revokeFailed"
  | "parentReportAdmin.revoked"
  | "parentReportAdmin.errorGeneric"
  | "parentReportAdmin.devUrlWarning"
  | "parentReportAdmin.noUrlError";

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
    "nav.store": "Book Store",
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
    "auth.captchaError": "Security check failed. Please solve the captcha and try again.",
    "auth.captchaRequired": "Please complete the security check to continue.",
    "auth.captchaExpired": "The check expired — please solve it again.",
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
    "home.chooseGradeHighlight": "Grade",
    "home.chooseGradeDesc": "Select your grade level within the chosen system",
    "home.backToSystems": "Back to Systems",
    "home.grade1": "1st Secondary",
    "home.grade2": "2nd Secondary",
    "home.grade3": "3rd Secondary",
    "home.gradePrep1": "1st Preparatory",
    "home.gradePrep2": "2nd Preparatory",
    "home.gradePrep3": "3rd Preparatory",
    "home.fullCurriculum": "Full Curriculum",
    "home.yourLevelBadge": "Your Level",
    "home.levelImageSoon": "Image coming soon",
    "home.pickYear": "Pick your year",
    "home.scrollHint": "Scroll to explore each stage",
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
    "admin.news.mustBeLoggedIn": "You must be logged in to add news",
    "admin.news.uploadError": "An error occurred while uploading files",
    "admin.news.addTitle": "Add news",
    "admin.news.addSubtitle": "Share an announcement, update or important notice with students",
    "admin.news.titleLabel": "Title",
    "admin.news.titlePlaceholder": "News title",
    "admin.news.typeLabel": "Type",
    "admin.news.typeImportant": "Important",
    "admin.news.typeCustom": "Custom category",
    "admin.news.customCategoryLabel": "Custom category",
    "admin.news.customCategoryPlaceholder": "e.g. Exam schedule",
    "admin.news.contentLabel": "Content",
    "admin.news.contentPlaceholder": "Write the news content...",
    "admin.news.levelLabel": "Level",
    "admin.news.departmentLabel": "Department",
    "admin.news.allDepartments": "All departments",
    "admin.news.subjectLabel": "Subject",
    "admin.news.subjectPlaceholder": "Optional subject",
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
    // ── Username ──
    "username.label": "Username",
    "username.placeholder": "student_name",
    "username.hint": "3-30 chars: lowercase letters, numbers, _ only",
    "username.checking": "Checking availability...",
    "username.available": "Username is available",
    "username.taken": "This username is already taken",
    "username.invalid": "Use 3-30 lowercase letters, numbers, or underscores",
    "username.checkUnavailable": "Could not check username availability. Try again.",
    "username.updateError": "Could not update username. Try again.",
    "username.modalTitle": "Choose your username",
    "username.modalDesc": "Pick a unique username for your Al-Nazir profile. You need it to continue.",
    "username.modalSubmit": "Save username",
    "username.profileTitle": "USERNAME",
    "username.profileDesc": "Your public @username on Al-Nazir",
    "username.saved": "Username updated successfully",
    "username.cooldown": "You can change your username again {days} day(s) after your last change",
    "username.tooDifferent": "The new username is too different from your current one — keep it recognizably similar so people know it's you",
    "username.reserved": "This username is reserved and can't be used",
    // ── Community ──
    "nav.community": "Platform Group",
    "community.homeTitle": "Platform Group",
    "community.homeDesc": "Join the official group for all batches — study discussions, questions, and real-time chat with classmates.",
    "community.yourHandle": "Your handle",
    "community.openGroup": "Open group",
    "community.members": "Members",
    "community.back": "Back",
    "community.placeholder": "Message Al-Nazir...",
    "community.send": "Send",
    "community.reply": "Reply",
    "community.cancelReply": "Cancel reply",
    "community.pinned": "Pinned message",
    "community.deletedMessage": "This message was deleted",
    "community.download": "Download",
    "community.empty": "No messages yet. Start the conversation!",
    "community.loading": "Loading community...",
    "community.error": "Something went wrong. Please try again.",
    "community.announcementBanner": "Announcement mode is on — only admins can send messages.",
    "community.mutedBanner": "You are muted. You can read but not send right now.",
    "community.bannedBanner": "You are banned from this group.",
    "community.attach": "Attach",
    "community.photo": "Photo",
    "community.file": "PDF / file",
    "community.adminPanel": "Admin controls",
    "community.announcementMode": "Announcement mode",
    "community.pin": "Pin message",
    "community.unpin": "Unpin message",
    "community.deleteMessage": "Delete message",
    "community.mute1h": "Mute 1h",
    "community.mute24h": "Mute 24h",
    "community.ban": "Ban",
    "community.unban": "Unban",
    "community.unmute": "Unmute",
    "community.noMembers": "No members yet",
    "community.verifiedBadge": "Verified",
    "community.batchGroup": "{level} Group",
    "community.batchSubtitle": "Discussions and resources for {level} students",
    "community.requestJoin": "Request to join",
    "community.joinPending": "Your request is pending — an admin will review it soon.",
    "community.joinRejected": "Your join request was declined.",
    "community.rejoin": "Send request again",
    "community.whyUsernameTitle": "Why do we use @username?",
    "community.whyUsernameDesc": "Your @username is how classmates recognize you inside the groups — it keeps discussions clear and avoids confusion. It's optional: set it anytime from your profile.",
    "community.privateSoonTitle": "Private messaging is live",
    "community.privateSoonDesc": "Tap any member's avatar or the messages icon to request a private chat — it unlocks after their approval and your secret code.",
    "community.report": "Report",
    "community.reportTitle": "Report student",
    "community.reportSent": "Report sent — an admin will review it.",
    "community.reportAgainst": "Reporting:",
    "community.reportReason": "Reason",
    "community.reportDetails": "Details (optional)",
    "community.reportDetailsPlaceholder": "Describe what happened...",
    "community.reportSubmit": "Send report",
    "community.reasonSpam": "Spam",
    "community.reasonHarassment": "Harassment or bullying",
    "community.reasonImpersonation": "Impersonation",
    "community.reasonInappropriate": "Inappropriate content",
    "community.reasonOther": "Other",
    "community.removeMember": "Remove",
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
    "footer.copyright": "All rights reserved",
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
    // ── Aura (AI tutor) ──
    "nav.aura": "AuraAI",
    "aura.title": "AuraAI — English Tutor",
    "aura.subtitle": "Learn conditionals through conversation. AuraAI won't lecture you — YOU explain!",
    "aura.chooseLesson": "Choose a lesson",
    "aura.noLessons": "No lessons available yet",
    "aura.personaLabel": "AuraAI persona",
    "aura.peer": "Classmate",
    "aura.peerDesc": "Your close buddy who asks you to explain simply",
    "aura.examiner": "Examiner",
    "aura.examinerDesc": "A strict examiner who challenges every answer",
    "aura.modeLabel": "Explanation language",
    "aura.englishOnly": "English only",
    "aura.arabicAssist": "Arabic assist",
    "aura.start": "Start session",
    "aura.starting": "Getting ready...",
    "aura.newSession": "New session",
    "aura.inputPlaceholder": "Type your explanation in English...",
    "aura.send": "Send",
    "aura.thinking": "AuraAI is thinking...",
    "aura.verdictPending": "AuraAI is reviewing your last answer...",
    "aura.round": "Round",
    "aura.inputDisabled": "Session is not active",
    "aura.back": "Back",
    "aura.statusActive": "Active",
    "aura.statusVerdict": "Under review",
    "aura.maxRounds": "Up to 5 rounds per session",
    "aura.resumed": "Resumed your previous session",
    "aura.restricted": "Your account is restricted",
    "aura.rateLimited": "Rate limit reached. Try again later.",
    "aura.notEligible": "AuraAI is available for enrolled students and active learners.",
    "aura.lockedTitle": "AuraAI is for enrolled students",
    "aura.lockedDesc": "Subscribe to a course or start learning on the platform to unlock AuraAI — your AI English tutor.",
    "aura.lockedCta": "Browse courses",
    "aura.termsTitle": "AuraAI usage terms",
    "aura.termsLine1": "1. Active subscription in a paid course.",
    "aura.termsLine2": "2. Account older than 30 days + at least 6 platform opens in the last 30 days.",
    "aura.gateTitle": "Access to AuraAI is currently locked",
    "aura.gateSubtitle": "To chat with AuraAI, you must meet both conditions:",
    "aura.gateCond1": "Subscription in a paid course",
    "aura.gateCond1Done": "Subscribed",
    "aura.gateCond1Pending": "Not subscribed",
    "aura.gateCond2": "Completed one month since registration + opened the platform at least 6 times",
    "aura.gateCond2Status": "Registered {days} days ago — opens this month: {count}/6",
    "aura.gateCtaSubscribe": "Subscribe to a paid course",
    "aura.gateCtaProgress": "Track your progress / account details",
    "aura.modeTutor": "English Tutor",
    "aura.modeTutorDesc": "Learn through Socratic conversation — explain, get quizzed, earn a score and badges.",
    "aura.modeChat": "Free chat with AuraAI",
    "aura.modeChatDesc": "Ask anything in Arabic or English and get a direct answer.",
    "aura.free.pickSubtitle": "Choose how you want to learn with AuraAI today",
    "aura.free.chatsTitle": "Chats",
    "aura.free.newChat": "New chat",
    "aura.free.chatsEmpty": "No conversations yet",
    "aura.free.emptyTitle": "Hi! Ask me anything",
    "aura.free.emptySubtitle": "Your smart assistant — Arabic & English, direct answers.",
    "aura.free.sug1": "Explain the Present Perfect simply",
    "aura.free.sug2": "Correct this sentence for me",
    "aura.free.sug3": "Translate this paragraph for me",
    "aura.free.sug4": "Give me an English study plan",
    "aura.free.subtitle": "Ask anything — Arabic or English",
    "aura.free.generating": "AuraAI is typing…",
    "aura.free.placeholder": "Type your message…",
    "aura.free.send": "Send",
    "aura.free.stop": "Stop generating",
    "aura.free.regenerate": "Regenerate",
    "aura.free.copy": "Copy",
    "aura.free.copied": "Copied",
    "aura.free.rename": "Rename",
    "aura.free.delete": "Delete",
    "aura.free.confirmDelete": "Delete this chat?",
    "aura.free.cancel": "Cancel",
    "aura.free.retry": "Retry",
    "aura.free.errRateLimit": "You're sending too fast — wait a moment and try again.",
    "aura.free.errDaily": "Daily limit reached (100 messages). Come back tomorrow!",
    "aura.free.errPaused": "Your AuraAI access is temporarily paused. Please contact support.",
    "aura.free.errDisabled": "AuraAI is unavailable right now. Please try again later.",
    "aura.free.errRestricted": "AuraAI is available for enrolled students and active learners.",
    "aura.free.errOffline": "No internet connection — check your network and try again.",
    "aura.free.errTimeout": "The reply took too long — please try again.",
    "aura.free.errUpstream": "Something went wrong with the reply — please try again.",
    "aura.free.errGeneric": "Something went wrong. Please try again.",
    "admin.s360.title": "Student 360",
    "admin.s360.loading": "Loading student file…",
    "admin.s360.retry": "Retry",
    "admin.s360.exportCsv": "Export CSV",
    "admin.s360.banned": "Banned",
    "admin.s360.ban": "Ban student",
    "admin.s360.liftBan": "Lift ban",
    "admin.s360.banTitle": "Ban this student",
    "admin.s360.banReason": "Reason…",
    "admin.s360.banReasonRequired": "Please enter a ban reason",
    "admin.s360.permanent": "Permanent",
    "admin.s360.confirmBan": "Confirm ban",
    "admin.s360.cancel": "Cancel",
    "admin.s360.confirmYes": "Confirm",
    "admin.s360.pickCourse": "Enroll in course…",
    "admin.s360.enroll": "Enroll",
    "admin.s360.unenroll": "Unenroll",
    "admin.s360.enrollOk": "Student enrolled",
    "admin.s360.unenrollOk": "Enrollment ended",
    "admin.s360.banOk": "Student banned",
    "admin.s360.liftOk": "Ban lifted",
    "admin.s360.actionFailed": "Action failed",
    "admin.s360.reviewTitle": "Attempt review",
    "admin.s360.attempt": "Attempt",
    "admin.s360.notePlaceholder": "Add a private admin note…",
    "admin.s360.addNote": "Add",
    "admin.s360.emptyNotes": "No notes yet",
    "admin.s360.emptyCourses": "No course enrollments",
    "admin.s360.emptyProgress": "No content progress yet",
    "admin.s360.emptyQuizzes": "No quiz attempts yet",
    "admin.s360.emptyActivity": "No activity recorded",
    "admin.s360.enrolledAt": "Enrolled",
    "admin.s360.itemsDone": "items done",
    "admin.s360.noUnit": "General",
    "admin.s360.profileInfo": "Profile info",
    "admin.s360.name": "Name",
    "admin.s360.email": "Email",
    "admin.s360.phone": "Phone",
    "admin.s360.parentPhone": "Parent phone",
    "admin.s360.level": "Level",
    "admin.s360.registered": "Registered",
    "admin.s360.lastLogin": "Last login",
    "admin.s360.emailConfirmed": "Email confirmed",
    "admin.s360.statCourses": "Active courses",
    "admin.s360.statTotal": "total",
    "admin.s360.statLectures": "Lectures done",
    "admin.s360.statInProgress": "in progress",
    "admin.s360.statWatch": "Watch time",
    "admin.s360.statQuizzes": "Quizzes",
    "admin.s360.statFiles": "Files opened",
    "admin.s360.statLastActivity": "Last activity",
    "admin.s360.quizAvg": "Average",
    "admin.s360.quizBest": "Best",
    "admin.s360.quizWorst": "Worst",
    "admin.s360.auraSessions": "Tutor sessions",
    "admin.s360.auraCompleted": "completed",
    "admin.s360.auraVerdicts": "Verdicts",
    "admin.s360.auraBadges": "badges",
    "admin.s360.auraFreeChats": "Free chats",
    "admin.s360.auraFreeMsgs": "messages",
    "admin.s360.auraFlags": "Flags",
    "admin.s360.auraPrivacy": "Counts only — chat message text is never shown to admins.",
    "admin.s360.reviewFlags": "Review flags & pauses in security tabs",
    "admin.s360.tab.overview": "Overview",
    "admin.s360.tab.courses": "Courses",
    "admin.s360.tab.progress": "Progress",
    "admin.s360.tab.quizzes": "Quizzes",
    "admin.s360.tab.aura": "AuraAI",
    "admin.s360.tab.activity": "Activity",
    "admin.s360.tab.notes": "Notes",
    "aura.getResult": "Get my result",
    "aura.gettingResult": "AuraAI is grading your explanation...",
    "aura.resultTitle": "Your result",
    "aura.overallScore": "Overall score",
    "aura.dimAccuracy": "Accuracy",
    "aura.dimSimplicity": "Simplicity",
    "aura.dimDefense": "Defense of ideas",
    "aura.dimExamples": "Examples",
    "aura.dimLanguage": "Language quality",
    "aura.strengths": "What you did well",
    "aura.gapsToImprove": "Gaps to improve",
    "aura.improvementPlan": "How to improve",
    "aura.modelAnswer": "Model explanation",
    "aura.badgeEarned": "Badge earned!",
    "aura.badgeNotEarned": "Badge not earned this time",
    "aura.previewNote": "Preview mode — this is a draft lesson, so no badge or points were awarded.",
    "aura.reasonOverall": "Your overall score needs to reach 80",
    "aura.reasonAccuracy": "Your accuracy needs to reach 75",
    "aura.reasonCritical": "You still have critical mistakes that were never corrected",
    "aura.reasonRounds": "You need at least 3 rounds of explanation",
    "aura.reasonWords": "You need to write at least 60 words explaining your ideas",
    "aura.tryAgain": "Try again",
    "aura.viewBadges": "View my badges",
    "aura.voice": "Voice input",
    "aura.recording": "Recording… tap to stop",
    "aura.stopRecording": "Stop recording",
    "aura.voiceDenied": "Microphone permission denied — you can still type.",
    "aura.voicePrivacy": "Your voice is sent to an AI service for transcription only and is never stored.",
    "aura.voicePrivacyOk": "OK, I understand",
    "aura.transcribing": "Transcribing…",
    "aura.voiceUnavailable": "Voice is unavailable right now — please type.",
    "aura.ttsOn": "Read replies aloud",
    "aura.ttsOff": "Stop reading",
    "aura.stopSpeaking": "Stop",
    "aura.printReport": "Print / Save as PDF",
    "aura.history": "My AuraAI history",
    "aura.historyTitle": "AuraAI history",
    "aura.historyEmpty": "No sessions yet — start your first AuraAI session!",
    "aura.scoreOverTime": "Score over time",
    "aura.badgeStatus": "Badge",
    // ── Teacher public profile ("Mr Mido") ──
    "teacher.verifiedBadge": "Verified teacher",
    "teacher.followOn": "Follow on",
    "teacher.facebookAria": "Mr Mido on Facebook",
    "teacher.officialAccount": "Mr Mido's official account",
    "teacher.openProfile": "Open Mr Mido's page",
    "teacher.widgetAria": "Mr Mido, official teacher — activate for details",
    "teacher.pageTitle": "Teacher Profile",
    "teacher.metaDescription": "Official profile of Mr Mido — English lessons, courses, quizzes, summaries and more.",
    "teacher.statStudents": "Students",
    "teacher.statVideos": "Videos",
    "teacher.statCourses": "Courses",
    "teacher.statQuizzes": "Quizzes",
    "teacher.statNews": "News",
    "teacher.statSummaries": "Summaries",
    "teacher.statsTitle": "By the numbers",
    "teacher.aboutTitle": "About",
    "teacher.experience": "Experience",
    "teacher.years": "years",
    "teacher.wordTitle": "Word from Mr Mido",
    "teacher.latestTitle": "Latest content",
    "teacher.kindVideo": "Video",
    "teacher.kindNews": "News",
    "teacher.followTitle": "Follow Mr Mido",
    "teacher.auraPromoTitle": "Practice English with AuraAI",
    "teacher.auraPromoDesc": "AI English tutor — debate, explain, get instant feedback.",
    "teacher.roleLine": "English teacher",
    "teacher.startNow": "Start now",
    "teacher.emptyState": "This profile is being prepared — check back soon.",
    "teacher.admin.displayName": "Display name",
    "teacher.admin.years": "Experience (years)",
    "teacher.admin.taglineEn": "Tagline (English)",
    "teacher.admin.taglineAr": "Tagline (Arabic)",
    "teacher.admin.bioEn": "Bio (English)",
    "teacher.admin.bioAr": "Bio (Arabic)",
    "teacher.admin.messageEn": "Word from Mr Mido (English)",
    "teacher.admin.messageAr": "Word from Mr Mido (Arabic)",
    "teacher.admin.photo": "Photo",
    "teacher.admin.uploadPhoto": "Upload photo",
    "teacher.admin.socialLinks": "Social links",
    "teacher.admin.addLink": "Add link",
    "teacher.admin.showStats": "Show public stats on /teacher",
    "teacher.admin.save": "Save profile",
    "teacher.admin.preview": "Live preview",
    "teacher.admin.saved": "Mr Mido's profile saved",
    "teacher.admin.uploaded": "Photo uploaded",
    "teacher.admin.imageOnly": "Please select an image file only.",
    "teacher.admin.maxSize": "Image must be under 2 MB.",
    "teacher.admin.invalidLink": "Invalid social link",
    "teacher.admin.invalidPhoto": "Invalid photo URL",
    "teacher.admin.invalidYears": "Experience must be a number between 0 and 80.",
    // ── Parent Report (public share link) ──
    "parentReport.pageTitle": "Student Progress Report",
    "parentReport.studentFallback": "Student",
    "parentReport.visitsTitle": "Platform visit days",
    "parentReport.vsPrevWeek": "vs last week",
    "parentReport.pagesViewed": "Pages viewed",
    "parentReport.chipNew": "New",
    "parentReport.quizzesTitle": "Quizzes",
    "parentReport.quizAttempts": "Completed quizzes",
    "parentReport.quizAvgScore": "Average score",
    "parentReport.completedTitle": "Completed content",
    "parentReport.itemsCompleted": "Items completed",
    "parentReport.videosTitle": "Videos",
    "parentReport.videoViews": "Videos watched",
    "parentReport.videosCompleted": "Videos completed",
    "parentReport.auraTitle": "AI Assistant",
    "parentReport.auraSessions": "Sessions with AI assistant",
    "parentReport.level": "Level",
    "parentReport.points": "Points",
    "parentReport.streak": "Day streak",
    "parentReport.printBtn": "Save as PDF / Print",
    "parentReport.invalidLink": "This link is invalid or has expired. Ask the student for a new link.",
    "parentReport.connectionError": "Couldn't connect. Check your internet and try again.",
    "parentReport.retry": "Try again",
    "parentReport.emptyBody": "No activity recorded in this period yet. Once the student uses the platform, reports will appear here.",
    "parentReport.footer": "Report generated by the Al-Nazir platform",
    "parentReport.activeToday": "Last activity: today",
    "parentReport.activeYesterday": "Last activity: yesterday",
    "parentReportAdmin.badgeNone": "No link",
    "parentReportAdmin.badgeActive": "Active",
    "parentReportAdmin.badgeExpired": "Expired",
    "parentReportAdmin.badgeRevoked": "Revoked",
    "parentReportAdmin.expiresOn": "Expires",
    "parentReportAdmin.lastViewed": "Last viewed",
    "parentReportAdmin.views": "Views",
    "parentReportAdmin.manageBtn": "Parent report",
    "parentReportAdmin.dialogTitle": "Parent report link",
    "parentReportAdmin.labelField": "Student first name (shown in the report)",
    "parentReportAdmin.labelPlaceholder": "e.g. Ahmed",
    "parentReportAdmin.labelHint": "Optional. The parent will see this name instead of the student's profile name.",
    "parentReportAdmin.createBtn": "Create link",
    "parentReportAdmin.createNewBtn": "Create new link (revokes current)",
    "parentReportAdmin.confirmForce": "Create new link anyway",
    "parentReportAdmin.forceWarning": "This student already has an active link. The link the parent currently has will stop working if you create a new one.",
    "parentReportAdmin.cancel": "Cancel",
    "parentReportAdmin.onceWarning": "The link is shown only once. If you close this window without copying it, you will need to create a new link.",
    "parentReportAdmin.linkLabel": "Report link",
    "parentReportAdmin.copy": "Copy",
    "parentReportAdmin.copied": "Copied!",
    "parentReportAdmin.whatsappTitle": "Send via WhatsApp",
    "parentReportAdmin.phoneLabel": "Parent phone number (01xxxxxxxxx)",
    "parentReportAdmin.phoneInvalid": "Enter a valid Egyptian mobile number (01xxxxxxxxx)",
    "parentReportAdmin.sendWhatsApp": "Open WhatsApp",
    "parentReportAdmin.revoke": "Revoke link",
    "parentReportAdmin.revokeConfirm": "Revoke this link? The parent's report will stop working immediately.",
    "parentReportAdmin.revokeFailed": "No active link was revoked.",
    "parentReportAdmin.revoked": "Link revoked.",
    "parentReportAdmin.errorGeneric": "Something went wrong. Please try again.",
    "parentReportAdmin.devUrlWarning": "VITE_PUBLIC_SITE_URL is not set — using the local dev address. Parents cannot open localhost links; set it to your production domain.",
    "parentReportAdmin.noUrlError": "Site URL is not configured (VITE_PUBLIC_SITE_URL). The link cannot be built.",
  },
  ar: {
    // ── Brand / Nav ──
    brandName: "الناظر",
    brandTagline: "منصة الإنجليزي",
    "nav.home": "الرئيسية",
    "nav.news": "الأخبار",
    "nav.subjects": "المواد",
    "nav.courses": "الكورسات",
    "nav.store": "متجر الكتب",
    "nav.quizzes": "الاختبارات",
    "nav.leaderboard": "لوحة الصدارة",
    "nav.addSummary": "ضيف ملخص",
    "nav.summaries": "الملخصات",
    "nav.admin": "الإدارة",
    "nav.profile": "حسابي",
    "nav.mistakes": "الأخطاء",
    "nav.logout": "تسجيل الخروج",
    "nav.privacy": "سياسة الخصوصية",
    // ── Auth ──
    "auth.signUp": "إنشاء حساب",
    "auth.login": "تسجيل الدخول",
    "auth.continueGoogle": "كمّل بجوجل",
    "auth.connecting": "لحظة، بنوصّلك...",
    "auth.backHome": "ارجع للرئيسية",
    "auth.alreadyHaveAccount": "عندك حساب بالفعل؟ ",
    "auth.signInLink": "تسجيل الدخول",
    "auth.joinMessage": "انضم للناظر وابدأ رحلة الإنجليزي",
    "auth.signInMessage": "ادخل بجوجل عشان تكمّل.",
    "auth.googleError": "مقدرناش نبدأ الدخول بجوجل، جرّب تاني.",
    "auth.signInTitle": "تسجيل الدخول",
    "auth.signUpTitle": "اعمل حساب جديد",
    "auth.dontHaveAccount": "معندكش حساب؟ ",
    "auth.signUpLink": "إنشاء حساب",
    "auth.notRegistered": "الحساب ده مش موجود، اعمل حساب جديد الأول.",
    "auth.alreadyRegistered": "عندك حساب بالفعل على المنصة، سجّل دخولك.",
    "auth.captchaError": "فشل التحقق الأمني. حلّ اختبار الأمان وحاول تاني.",
    "auth.captchaRequired": "كمّل اختبار الأمان عشان تقدر تكمل.",
    "auth.captchaExpired": "انتهت صلاحية الاختبار، حلّه تاني من فضلك.",
    // ── Actions ──
    "actions.qr": "QR",
    "actions.scanQr": "امسح الكود عشان تفتح المنصة",
    "actions.openOnMobile": "افتحه على الموبايل (QR)",
    "actions.viewPendingMistakes": "الأخطاء اللي مستنية مراجعتك",
    // ── Aria ──
    "aria.navMenu": "قائمة الصفحات",
    "aria.closeMenu": "اقفل القائمة",
    // ── Language ──
    "lang.switchToArabic": "حوّل للعربي",
    "lang.switchToEnglish": "Switch to English",
    "lang.currentLang": "عربي",
    // ── Sidebar ──
    "sidebar.account": "الحساب",
    "sidebar.loading": "بنحمّل...",
    // ── HomePage ──
    "home.level1": "أولى ثانوي",
    "home.level1Desc": "ابدأ رحلة الإنجليزي مع القواعد والمفردات الأساسية",
    "home.level1Badge": "الفصل الأول والثاني",
    "home.level2": "ثانية ثانوي",
    "home.level2Desc": "طوّر مستواك مع الأدب والجمل المعقدة",
    "home.level2Badge": "المنهج الكامل",
    "home.level3": "ثالثة ثانوي",
    "home.level3Desc": "أتقن الإنجليزي مع الكتابة المتقدمة والتحليل",
    "home.level3Badge": "Thanaweya Amma",
    "home.aboutBadge": "إحنا مين",
    "home.aboutHeading1": "عن",
    "home.aboutHeading2": "الناظر",
    "home.aboutHeading3": "المنصة",
    "home.aboutDesc": "منصة الناظر للإنجليزي مكان بتتعلّم فيه بطريقة تفاعلية، عشان تساعدك تتقن مهارات الإنجليزي بثقة. أنشأها مستر محمد عبد النبي، وبتوفّر دروس فيديو بجودة عالية، ومواد دراسية، واختبارات، وأدوات بتتابع رحلتك.",
    "home.featureVideo": "دروس فيديو بجودة عالية لكل المستويات",
    "home.featureResources": "ملفات ومراجع دراسية",
    "home.featureQuizzes": "اختبارات تفاعلية",
    "home.progressTitle": "تابع تقدمك",
    "home.progressDesc": "شوف مستواك بيتحسّن خطوة بخطوة",
    "home.supportTitle": "فريق الدعم",
    "home.supportDesc": "اسألنا في أي وقت، فريقنا موجود",
    "home.statStudents": "طلاب نشطين",
    "home.statStudentsSub": "بيتعلّموا معانا كل يوم",
    "home.statVideos": "دروس فيديو",
    "home.statVideosSub": "محتوى ممتاز لكل المستويات",
    "home.statMaterials": "مواد دراسية",
    "home.statMaterialsSub": "ملفات PDF وأدلة",
    "home.statInteractive": "تعلّم تفاعلي",
    "home.statInteractiveSub": "محتوى ممتع لكل طالب",
    "home.chooseLevel": "اختار",
    "home.chooseLevelHighlight": "مستواك",
    "home.chooseLevelDesc": "اختار سنتك عشان تشوف مواد الإنجليزي بتاعتك",
    "home.accessMaterials": "ادخل على المواد",
    "home.featuredMaterials": "مواد مميزة",
    "home.viewAll": "شوف الكل",
    "home.loadingSummaries": "بنحمّل الملخصات...",
    "home.noSummaries": "مفيش ملخصات معتمدة دلوقتي للمواد النشطة",
    "home.noSummariesDesc": "الملخصات والمواد الجديدة هتظهر هنا أول ما تتعتمد.",
    "home.editSummary": "تعديل الملخص",
    "home.instructorName": "مستر محمد عبد النبي (ميدو)",
    "home.instructorBadge": "مؤسس ومدرّس الإنجليزي",
    "home.instructorTagline": "بساعد طلاب الثانوية يتفوّقوا",
    // ── ChooseLevelSection (Systems & Grades) ──
    "home.systemsTitle": "اختار",
    "home.systemsHighlight": "النظام",
    "home.systemsDesc": "اختار نظامك عشان تشوف مواد الإنجليزي بتاعتك",
    "home.systemGeneral": "الثانوية العامة",
    "home.systemGeneralDesc": "ثانوية عامة لطلاب من 15 لـ 18 سنة",
    "home.systemGeneralBadge": "أولى / ثانية / ثالثة ثانوي",
    "home.systemAzhari": "الثانوية الأزهرية",
    "home.systemAzhariDesc": "ثانوية أزهرية",
    "home.systemAzhariBadge": "أولى أزهر / ثانية أزهر / ثالثة أزهر",
    "home.systemBaccalaureate": "البكالوريا - تاني ثانوي",
    "home.systemBaccalaureateDesc": "البكالوريا - تاني ثانوي",
    "home.systemBaccalaureateBadge": "بكالوريا - تاني ثانوي",
    "home.systemPreparatory": "المرحلة الإعدادية",
    "home.systemPreparatoryDesc": "المرحلة الإعدادية",
    "home.systemPreparatoryBadge": "أولى / ثانية / ثالثة إعدادي",
    "home.chooseGrade": "اختار",
    "home.chooseGradeHighlight": "الصف الدراسي",
    "home.chooseGradeDesc": "اختار الصف الدراسي في النظام ده",
    "home.backToSystems": "ارجع للأنظمة",
    "home.grade1": "أولى ثانوي",
    "home.grade2": "ثانية ثانوي",
    "home.grade3": "ثالثة ثانوي",
    "home.gradePrep1": "أولى إعدادي",
    "home.gradePrep2": "ثانية إعدادي",
    "home.gradePrep3": "ثالثة إعدادي",
    "home.fullCurriculum": "المنهج الكامل",
    "home.yourLevelBadge": "مستواك",
    "home.levelImageSoon": "صورة قريبًا",
    "home.pickYear": "اختار السنة",
    "home.scrollHint": "اسكرول لاكتشاف كل مرحلة",
    // ── NewsPage ──
    "news.badge": "خلّيك على اطلاع",
    "news.heading1": "أخبار و",
    "news.heading2": "إعلانات",
    "news.headingHighlight": "مهمة",
    "news.desc": "تابع كل اللي مهم في رحلتك الدراسية",
    "news.addBtn": "+ ضيف خبر مهم",
    "news.searchPlaceholder": "دوّر في الأخبار...",
    "news.filterAll": "الكل",
    "news.filterImportant": "إعلانات مهمة",
    "news.filterUpdates": "تحديثات",
    "news.filterVeryImportant": "مهم جداً",
    "news.sortLatest": "الأحدث",
    "news.sortOldest": "الأقدم",
    "news.noNews": "مفيش أخبار لسه",
    "news.noNewsDesc": "جرّب تغيّر البحث أو كن أول واحد يضيف خبر مهم",
    "news.summary": "ملخص:",
    "news.appeal": "تظلّم",
    "news.delete": "حذف",
    "news.unknown": "مش معروف",
    "news.fillFields": "لازم تملأ كل الحقول",
    "news.addedSuccess": "الخبر اتضاف بنجاح!",
    "news.newNewsNeedsReview": "خبر جديد مستني مراجعة",
    "news.newNewsPublished": "خبر جديد!",
    "news.addError": "حصلت مشكلة وإحنا بنضيف الخبر",
    "admin.news.mustBeLoggedIn": "لازم تكون مسجل دخول عشان تضيف خبر",
    "admin.news.uploadError": "حصلت مشكلة وإحنا بنرفع الملفات",
    "admin.news.addTitle": "إضافة خبر",
    "admin.news.addSubtitle": "شارك إعلان أو تحديث أو إشعار مهم مع الطلاب",
    "admin.news.titleLabel": "العنوان",
    "admin.news.titlePlaceholder": "عنوان الخبر",
    "admin.news.typeLabel": "النوع",
    "admin.news.typeImportant": "مهم",
    "admin.news.typeCustom": "تصنيف مخصص",
    "admin.news.customCategoryLabel": "التصنيف المخصص",
    "admin.news.customCategoryPlaceholder": "مثال: جدول الامتحانات",
    "admin.news.contentLabel": "المحتوى",
    "admin.news.contentPlaceholder": "اكتب محتوى الخبر...",
    "admin.news.levelLabel": "المرحلة",
    "admin.news.departmentLabel": "القسم",
    "admin.news.allDepartments": "كل الأقسام",
    "admin.news.subjectLabel": "المادة",
    "admin.news.subjectPlaceholder": "المادة (اختياري)",
    // ── SubjectsPage ──
    "subjects.badge": "استكشف وتعلّم",
    "subjects.heading": "المواد",
    "subjects.headingHighlight": "الإنجليزي",
    "subjects.desc": "اختار مادة وشوف مواد الإنجليزي اللي معمولة بعناية لنجاحك.",
    "subjects.startLearning": "ابدأ التعلّم",
    // ── SubjectsGrid ──
    "subjectsGrid.explore": "استكشف المواد",
    "subjectsGrid.noSubjects": "مفيش مواد دلوقتي",
    "subjectsGrid.noSubjectsDesc": "مواد الإنجليزي هتتضاف قريب",
    // ── CoursesPage ──
    "courses.badge": "كورسات ومجموعات",
    "courses.heading1": "أتقن الإنجليزي مع",
    "courses.headingHighlight": "كورسات متميزة",
    "courses.desc": "استكشف الكورسات التفاعلية والمجموعات وكورسات التحضير للثانوية، كلها معمولة عشان تنجح.",
    "courses.searchPlaceholder": "دوّر على كورس أو قواعد أو مجموعة...",
    "courses.noCourses": "مفيش كورسات دلوقتي",
    "courses.noCoursesSearch": "مقدرناش نلاقي كورس زي بحثك، جرّب بكلمات تانية!",
    "courses.noCoursesSoon": "كورسات جديدة هتتضاف قريب — ارجع بعدين!",
    "courses.availableCourses": "الكورسات المتاحة",
    "courses.bundles": "المجموعات",
    "courses.activeEnrollments": "اللي مسجلين",
    "courses.students": "الطلاب",
    "courses.totalLessons": "كل الدروس",
    "courses.lessons": "دروس",
    "courses.allLevels": "كل المستويات",
    "courses.free": "مجاني",
    "courses.continueLearning": "كمّل تعلّمك",
    "courses.viewDetails": "شوف تفاصيل الكورس",
    "courses.untitled": "كورس بدون عنوان",
    "courses.noDescription": "مفيش وصف.",
    "courses.instructor": "المدرّس",
    "courses.welcomeTitle": "أهلاً بيك في الكورس!",
    "courses.welcomeBody": "دلوقتي معاك وصول كامل لكل دروس الكورس ده.",
    // ── ProfilePage ──
    "profile.pleaseSignIn": "سجّل دخولك الأول",
    "profile.signInDesc": "سجّل دخولك عشان تشوف حسابك",
    "profile.signIn": "تسجيل الدخول",
    "profile.myProfile": "حسابي",
    "profile.manageAccount": "ظبط إعدادات حسابك",
    "profile.superAdmin": "مدير عام",
    "profile.doctorAdmin": "مدير طبي",
    "profile.assistantAdmin": "مساعد إداري",
    "profile.student": "طالب",
    "profile.refreshStatus": "تحديث الحالة",
    "profile.displayName": "الاسم اللي بيظهر",
    "profile.displayNamePlaceholder": "اكتب اسمك",
    "profile.save": "حفظ",
    "profile.notSet": "مش محدد",
    "profile.emailAddress": "البريد الإلكتروني",
    "profile.memberSince": "عضو من",
    "profile.lastSignIn": "آخر مرة دخلت",
    "profile.notAvailable": "مش متاح",
    "profile.notificationSettings": "إعدادات الإشعارات",
    "profile.manageNotifications": "ظبط الإشعارات اللي توصلك",
    "profile.backToHome": "ارجع للرئيسية",
    "profile.adminPanel": "لوحة الإدارة",
    "profile.editProfile": "عدّل حسابك",
    "profile.nameError": "حصلت مشكلة وإحنا بنحدّث اسمك",
    // ── Username ──
    "username.label": "اسم المستخدم",
    "username.placeholder": "student_name",
    "username.hint": "من 3 لـ 30 حرف: حروف إنجليزية صغيرة وأرقام و _ بس",
    "username.checking": "بنتأكد إن الاسم متاح...",
    "username.available": "الاسم متاح",
    "username.taken": "الاسم ده مستخدم بالفعل",
    "username.invalid": "استخدم من 3 لـ 30 حرف إنجليزي صغير أو رقم أو _",
    "username.checkUnavailable": "معرفناش نتأكد من الاسم، حاول تاني.",
    "username.updateError": "معرفناش نحدّث الاسم، حاول تاني.",
    "username.modalTitle": "اختار اسم المستخدم",
    "username.modalDesc": "اختار اسم مستخدم unique لملفك في الناظر. لازم يكمل عشان تقدر تستخدم المنصة.",
    "username.modalSubmit": "احفظ الاسم",
    "username.profileTitle": "اسم المستخدم",
    "username.profileDesc": "الـ @username بتاعك في الناظر",
    "username.saved": "تم تحديث اسم المستخدم بنجاح",
    "username.cooldown": "لازم تعدي {days} أيام على الأقل قبل ما تغيّر الـ username تاني",
    "username.tooDifferent": "الاسم الجديد مختلف أوي عن اسمك الحالي — لازم يفضل قريب منه عشان الناس تعرف إنك إنت",
    "username.reserved": "الاسم ده محجوز ومش ممكن يتستخدم",
    // ── Community ──
    "nav.community": "جروب المنصة",
    "community.homeTitle": "جروب المنصة",
    "community.homeDesc": "انضم للجروب الرسمي لكل الدفعات — نقاشات دراسية وأسئلة وشات مع زمايلك في الوقت الفعلي.",
    "community.yourHandle": "الـ @ بتاعك",
    "community.openGroup": "افتح الجروب",
    "community.members": "الأعضاء",
    "community.back": "رجوع",
    "community.placeholder": "اكتب رسالة...",
    "community.send": "ابعت",
    "community.reply": "رد",
    "community.cancelReply": "إلغاء الرد",
    "community.pinned": "رسالة مثبتة",
    "community.deletedMessage": "الرسالة دي اتمسحت",
    "community.download": "تحميل",
    "community.empty": "مفيش رسايل لسه. ابدأ الكلام!",
    "community.loading": "بنحمّل المجتمع...",
    "community.error": "حصلت مشكلة. حاول تاني.",
    "community.announcementBanner": "وضع الإعلانات شغال — المشرفين بس اللي يقدروا يبعتوا.",
    "community.mutedBanner": "إنت مكتوم مؤقتًا. تقدر تقرأ بس مش تبعت دلوقتي.",
    "community.bannedBanner": "إنت محظور من الجروب ده.",
    "community.attach": "إرفاق",
    "community.photo": "صورة",
    "community.file": "ملف PDF",
    "community.adminPanel": "صلاحيات المشرف",
    "community.announcementMode": "وضع الإعلانات",
    "community.pin": "تثبيت الرسالة",
    "community.unpin": "إلغاء التثبيت",
    "community.deleteMessage": "حذف الرسالة",
    "community.mute1h": "كتم ساعة",
    "community.mute24h": "كتم ٢٤ ساعة",
    "community.ban": "حظر",
    "community.unban": "فك الحظر",
    "community.unmute": "فك الكتم",
    "community.noMembers": "مفيش أعضاء لسه",
    "community.verifiedBadge": "موثّق",
    "community.batchGroup": "جروب {level}",
    "community.batchSubtitle": "نقاشات وملخصات خاصة بطلبة {level}",
    "community.requestJoin": "طلب انضمام",
    "community.joinPending": "طلبك قيد المراجعة — الأدمن هيوافق عليك قريب.",
    "community.joinRejected": "طلب الانضمام بتاعك اترفض.",
    "community.rejoin": "ابعت الطلب تاني",
    "community.whyUsernameTitle": "ليه بنستخدم @username؟",
    "community.whyUsernameDesc": "الـ @username هو اللي بيخليك تظهر باسم موحّد قدام زمايلك جوه الجروبات، وبيمنع اللبس بين الطلبة. اختياري خالص — تقدر تحطه أو تعدله من صفحة البروفايل في أي وقت.",
    "community.privateSoonTitle": "المراسلة الخاصة متاحة",
    "community.privateSoonDesc": "اضغط على أفاتار أي عضو أو أيقونة الرسايل لطلب محادثة خاصة — بتتفعل بعد موافقته وإدخال الكود الخاص بيه.",
    "community.report": "إبلاغ",
    "community.reportTitle": "إبلاغ عن طالب",
    "community.reportSent": "تم إرسال البلاغ — الأدمن هيراجعه.",
    "community.reportAgainst": "بتبلّغ عن:",
    "community.reportReason": "سبب البلاغ",
    "community.reportDetails": "التفاصيل (اختياري)",
    "community.reportDetailsPlaceholder": "اكتب اللي حصل بالتفصيل...",
    "community.reportSubmit": "ابعت البلاغ",
    "community.reasonSpam": "سبام",
    "community.reasonHarassment": "تنمر أو مضايقة",
    "community.reasonImpersonation": "انتحال شخصية",
    "community.reasonInappropriate": "محتوى غير لائق",
    "community.reasonOther": "سبب تاني",
    "community.removeMember": "إزالة",
    // ── QuizDashboardPage ──
    "quiz.title": "الاختبارات",
    "quiz.desc": "تصفّح اختباراتك وجهّز واستعد",
    "quiz.grade": "الصف",
    "quiz.allGrades": "كل الصفوف",
    "quiz.unit": "الوحدة",
    "quiz.allUnits": "كل الوحدات",
    "quiz.deleteConfirm": "متأكد إن الاختبار ده هيتحذف؟",
    // ── Footer ──
    "footer.brandDesc": "منصة الإنجليزي الأولى لطلاب الثانوية. أتقن القواعد والأدب والتواصل بمحتوى مميز.",
    "footer.quickLinks": "روابط سريعة",
    "footer.supportHeading": "الدعم والمساعدة",
    "footer.supportDesc": "عندك سؤال أو واجهت مشكلة؟",
    "footer.whatsappMido": "واتساب مستر ميدو",
    "footer.whatsappNada": "واتساب الميس ندى",
    "footer.developedBy": "تطوير",
    "footer.developedByLabel": "تطوير",
    "footer.aiStudent": "طالب AI",
    "footer.copyright": "جميع الحقوق محفوظة",
    "footer.whatsappMsg": "أهلاً! أنا مهتم أعرف أكتر عن كورسات الإنجليزي والبرامج المتاحة. ممكن تبعتولي تفاصيل عن الكورسات والمواعيد والرسوم؟ شكراً!",
    // ── FeatureCards ──
    "features.videoTitle": "دروس فيديو",
    "features.videoSub": "دروس بجودة عالية",
    "features.filesTitle": "ملفات دراسية",
    "features.filesSub": "PDF ومستندات",
    "features.quizzesTitle": "اختبارات",
    "features.quizzesSub": "اختبارات أونلاين",
    "features.certsTitle": "شهادات",
    "features.certsSub": "اكسب مكافآت",
    // ── Common ──
    "common.loading": "بنحمّل...",
    "common.error": "حصلت مشكلة",
    "common.retry": "جرّب تاني",
    "common.save": "حفظ",
    "common.cancel": "إلغاء",
    "common.delete": "حذف",
    "common.edit": "تعديل",
    "common.search": "بحث",
    "common.close": "اقفل",
    "common.back": "رجوع",
    "common.next": "التالي",
    "common.submit": "إرسال",
    "common.yes": "نعم",
    "common.no": "لا",
    "common.or": "أو",
    "common.and": "و",
    "common.noData": "مفيش بيانات",
    "common.showing": "عرض",
    "common.of": "من",
    "common.level": "المستوى",
    "common.allLevels": "كل المستويات",
    // ── HomePage (About description split) ──
    "home.aboutDescPart1":
      "منصة الناظر للإنجليزي مكان بتتعلّم فيه بطريقة تفاعلية، مصمّم يساعدك تتقن",
    "home.aboutDescHighlight": "مهارات الإنجليزي",
    "home.aboutDescPart2": "بثقة. أنشأها",
    "home.aboutDescName": "مستر محمد عبد النبي",
    "home.aboutDescPart3":
      "، وبتوفّر دروس فيديو بجودة عالية، ومواد دراسية، واختبارات، وأدوات بتتابع رحلتك.",
    "home.instructorShortName": "مستر ميدو",
    // ── NewsPage (extended) ──
    "news.headingLead": "أخبار و",
    "news.headingAccent": "إعلانات",
    "news.headingTail": "مهمة",
    "news.bannerAlt": "صورة الأخبار والإعلانات",
    "news.gridView": "عرض شبكي",
    "news.listView": "عرض قائمة",
    "news.newNewsAdminBody":
      'اتضاف خبر جديد ({type}) بعنوان "{title}" ومستني مراجعة.',
    "news.publishedBody": 'اتنشر خبر جديد: "{title}"',
    "news.typeAnnouncement": "إعلان",
    "news.typeUpdate": "تحديث",
    "news.typeVeryImportant": "مهم جداً",
    // ── SummariesListPage ──
    "summaries.title": "كل الملخصات",
    "summaries.subtitle":
      "تصفّح كل الملخصات الموجودة في كل المواد والمستويات",
    "summaries.searchPlaceholder": "دوّر في الملخصات...",
    "summaries.allLevels": "كل المستويات",
    "summaries.allSubjects": "كل المواد",
    "summaries.activeFilters": "الفلاتر المختارة:",
    "summaries.searchFilterLabel": 'بحث: "{n}"',
    "summaries.clearAll": "امسح الكل",
    "summaries.resultsCount": "لقينا {n} ملخص",
    "summaries.resultsCountOne": "لقينا ملخص واحد",
    "summaries.loading": "بنحمّل الملخصات...",
    "summaries.noSummaries": "مفيش ملخصات",
    "summaries.emptyAll": "لسه مفيش ملخصات اتنشرت.",
    "summaries.emptyFiltered":
      "مفيش ملخصات زي بحثك، جرّب تغيّر الفلاتر.",
    "summaries.readMore": "اقرأ أكتر ←",
    // ── PrivacyPolicyPage ──
    "privacy.title": "سياسة الخصوصية",
    "privacy.subtitle": "أمان بياناتك وخصوصيتك حاجة مهمة جداً عندنا.",
    "privacy.introTitle": "مقدمة",
    "privacy.introBody":
      "سياسة الخصوصية دي بتوضح إزاي بنجمع معلوماتك ونستخدمها ونحميها لما تستخدم منصة الناظر للإنجليزي. إحنا ملتزمين نحافظ على خصوصيتك وأمان بياناتك الشخصية.",
    "privacy.collectTitle": "المعلومات اللي بنجمعها",
    "privacy.collectIntro":
      "بنجمع المعلومات اللي بتبعتهاولنا لما تعمل حساب أو تستخدم خدماتنا:",
    "privacy.item1": "اسمك الكامل وإيميلك وقت التسجيل",
    "privacy.item2": "مستواك الدراسي وخلفيتك التعليمية",
    "privacy.item3": "المواد والمصادر اللي بترفعها",
    "privacy.item4": "تعليقاتك وتقييماتك وتفاعلك مع المحتوى",
    "privacy.item5": "نتايجك في الاختبارات",
    "privacy.item6": "صورتك الشخصية (لو ضفتها على حسابك)",
    "privacy.moreDetails": "تفاصيل أكتر",
    "privacy.moreDetailsHint":
      "اعرف ليه بنجمع كل نوع معلومات وإزاي بنستخدمه",
    "privacy.protectionTitle": "حماية البيانات",
    "privacy.protectionBody":
      "بنستخدم تشفير متقدم وبروتوكولات أمان عالمية عشان نحمي بياناتك من أي حد مش مصرحله. كل البيانات متخزنة بأمان على Supabase مع إجراءات أمان على مستوى المؤسسات، زي تشفير SSL وأمان على مستوى الصفوف (RLS) ومراجعات أمان دورية.",
    "privacy.questionsTitle": "عندك أي سؤال؟",
    "privacy.questionsDesc":
      "لو عندك أي سؤال عن سياسة الخصوصية، كلّمنا على طول.",
    "privacy.contactWhatsapp": "كلّمنا على واتساب",
    // ── PrivacyDetailsPage ──
    "privacy.details.backLink": "ارجع لسياسة الخصوصية",
    "privacy.details.title": "تفاصيل المعلومات اللي بنجمعها",
    "privacy.details.subtitle":
      "شرح مفصّل لكل نوع معلومات بنجمعه وليه",
    "privacy.details.purposeLabel": "بنجمّعه عشان:",
    "privacy.details.detailsLabel": "التفاصيل:",
    "privacy.details.securityTitle": "أماننا وخصوصيتك",
    "privacy.details.securityBody1":
      "كل المعلومات اللي بنجمعها محمية بأحدث تقنيات التشفير والأمان. مش بنستخدم بياناتك لأي غرض تجاري ومش بنشاركها مع أي حد.",
    "privacy.details.securityBody2":
      "تقدر تطلب تمسح بياناتك أو تعدّل إعدادات الخصوصية في أي وقت من حسابك.",
    "privacy.necessity.auth": "مهم عشان الدخول",
    "privacy.necessity.content": "مهم عشان المنصة تشتغل",
    "privacy.necessity.personalization": "بيحسّن تجربتك",
    "privacy.necessity.engagement": "بيحسّن المنصة",
    "privacy.necessity.tracking": "بيسجّل استخدامك",
    "privacy.necessity.optional": "اختياري",
    "privacy.type1.title": "اسمك الكامل وإيميلك وقت التسجيل",
    "privacy.type1.purpose": "الدخول والتواصل",
    "privacy.type1.detail1":
      "اسمك الكامل بيظهر في حسابك ولما بتتفاعل مع المحتوى",
    "privacy.type1.detail2":
      "الإيميل محتاجينه عشان ندخّلك على حسابك ونبعدي الإشعارات المهمة",
    "privacy.type1.detail3":
      "كل البيانات متشفرة ومخزنة بأمان في قاعدة البيانات بحماية SSL",
    "privacy.type2.title": "مستواك الدراسي وخلفيتك التعليمية",
    "privacy.type2.purpose": "تخصيص تجربة التعلّم",
    "privacy.type2.detail1": "بيساعد يعرض المحتوى المناسب لمستواك",
    "privacy.type2.detail2": "بيسهّل تلاقي المواد اللي ليها علاقة بتخصصك",
    "privacy.type2.detail3": "بيحسّن دقة التوصيات والمحتوى المقترح",
    "privacy.type3.title": "المواد والمصادر اللي بترفعها",
    "privacy.type3.purpose": "مشاركة المعرفة والمحتوى",
    "privacy.type3.detail1": "المحتوى اللي بترفعه بيتحفظ عشان يتشارك مع الطلاب التانيين",
    "privacy.type3.detail2": "بيساعد نبني مكتبة دراسية كاملة ومفيدة",
    "privacy.type3.detail3": "كل المحتوى بيتراجع قبل ما يتنشر",
    "privacy.type4.title": "تعليقاتك وتقييماتك وتفاعلك مع المحتوى",
    "privacy.type4.purpose": "تحسين جودة المحتوى والتفاعل",
    "privacy.type4.detail1": "بيساعدنا نعرف رأي الطلبة ونحسّن المحتوى",
    "privacy.type4.detail2": "بيخلي مجتمع دراسي تفاعلي ومفيد",
    "privacy.type4.detail3": "بيساعدنا نحدد أنفع وأحسن محتوى",
    "privacy.type5.title": "نتايجك في الاختبارات",
    "privacy.type5.purpose": "متابعة تقدمك الدراسي",
    "privacy.type5.detail1": "بيساعدنا نحلل نقاط قوتك وضعفك في المواد المختلفة",
    "privacy.type5.detail2": "بيديك إحصائيات مفيدة عشان تحسّن طريقة مذاكرتك",
    "privacy.type5.detail3": "النتايج بتفضل سرية ومش بتتشاف مع حد",
    "privacy.type6.title": "صورتك الشخصية (لو ضفتها على حسابك)",
    "privacy.type6.purpose": "تحسين التفاعل الشخصي",
    "privacy.type6.detail1": "صورتك بتظهر في حسابك وفي التعليقات والتفاعلات",
    "privacy.type6.detail2": "بتساعد تبني هوية شخصية موثوقة في المجتمع الدراسي",
    "privacy.type6.detail3": "تقدر تمسحها أو تغيّرها في أي وقت من إعدادات حسابك",
    // ── StudentTermsModal ──
    "terms.title": "الشروط والأحكام",
    "terms.subtitle": "اقرأ الشروط كويس قبل ما تدخل الكورس",
    "terms.warningTitle": "مهم: قواعد المنصة صارمة",
    "terms.warningBody": "لو خالفت القواعد دي هيتحظر حسابك على طول. من غير استثناء.",
    "terms.rule1.title": "1. عدد مرات تسجيل الخروج",
    "terms.rule1.body":
      "مش مسموحلك تسجّل خروج أكتر من **مرتين في 24 ساعة**. عند **تالت تسجيل الخروج**، حسابك هيتحظر **تلقائياً لمدة 4 أسابيع (28 يوم)**.",
    "terms.rule1.note": "⚠️ بنسجّل كل عملية تسجيل الخروج عن طريق الـ IP والجهاز بتاعك.",
    "terms.rule2.title": "2. محاولات كود الدرس (حظر نهائي)",
    "terms.rule2.body":
      "معاك **3 محاولات** تدخل كود الدرس الصح. بعد **3 محاولات غلط**، هيتحظر حسابك **للأبد** من الكورس ده.",
    "terms.rule2.note":
      "🚫 عشان ترجع دخولك، الإدارة لازم تتكلم مع مهندس المنصة بنفسها. العملية دي ممكن تاخد كام يوم.",
    "terms.rule3.title": "3. استخدام أكتر من جهاز",
    "terms.rule3.body1":
      "المنصة بتعرف لما تبدّل جهازك. **تاني مرة تبدّل فيها الجهاز**، هيتسجّل خروجك على طول.",
    "terms.rule3.body2":
      "و**تالت مرة**، هتاخد **حظر تلقائي لمدة 10 أيام**.",
    "terms.rule3.note": "📱 بنسجّل بصمة جهازك لأسباب أمنية.",
    "terms.rule4.title": "4. ممنوع تشارك حسابك",
    "terms.rule4.body":
      "لو شاركت حسابك أو الأكواد مع حد تاني، حسابك هيتحظر نهائياً على طول، وممكن يبقى فيه إجراءات قانونية.",
    "terms.agreeTitle": "قريت الشروط وفهمتها ووافق عليها كلها.",
    "terms.agreeDesc":
      "فاهم إن مخالفة أي قاعدة هتعمل حظر تلقائي من غير تحذير، وإن شوية أنواع الحظر محتاجة نتكلم مع مهندس المنصة عشان يتشال.",
    "terms.errorSave": "معرفناش نحفظ الموافقة، جرّب تاني.",
    "terms.errorUnexpected": "حصلت مشكلة مش متوقعة.",
    "terms.decline": "رفض (مش هدخل)",
    "terms.processing": "بنجهّز...",
    "terms.accept": "موافق",
    // ── AppealFormModal ──
    "appeal.title": "ابعت تظلّم",
    "appeal.submit": "ابعت التظلّم",
    "appeal.submitting": "بنرسل...",
    "appeal.contentLabel": "المحتوى:",
    "appeal.contentTypeLabel": "نوع المحتوى:",
    "appeal.typeSummary": "ملخص",
    "appeal.typeNews": "خبر",
    "appeal.noteLabel": "ملاحظة:",
    "appeal.noteName": "التظلّم هيتبعت باسم:",
    "appeal.reasonLabel": "سبب التظلّم *",
    "appeal.reasonPlaceholder": "اختار السبب...",
    "appeal.reason.inaccurate": "محتوى مش مظبوط",
    "appeal.reason.copyright": "سرقة حقوق النشر",
    "appeal.reason.inappropriate": "محتوى مش لائق",
    "appeal.reason.spam": "سبام أو إعلان",
    "appeal.reason.other": "سبب تاني",
    "appeal.descriptionLabel": "اشرح المشكلة (اختياري)",
    "appeal.descriptionPlaceholder": "اكتب المشكلة بالتفصيل...",
    "appeal.footerNote":
      "فريق الإدارة هيراجع تظلّمك. شكراً إنك بتساعدنا نحسّن المحتوى.",
    "appeal.notifyTitle": "تظلّم جديد على محتوى",
    "appeal.notifyBody":
      'اتبعت تظلّم على {type} بعنوان "{title}" والسبب: {reason}',
    // ── DigitalBadges ──
    "badges.rarity.common": "عادي",
    "badges.rarity.uncommon": "مش منتشر",
    "badges.rarity.rare": "نادر",
    "badges.rarity.epic": "ملحمي",
    "badges.rarity.legendary": "أسطوري",
    "badges.earned": "اتجمعت",
    "badges.locked": "مقفول",
    "badges.progress": "تقدّم {n}%",
    "badges.points": "+{n} نقطة",
    "badges.newBadge": "شارة جديدة!",
    "badges.pointsEarned": "+{n} نقطة",
    "badges.category.all": "كل الشارات",
    "badges.category.achievements": "الإنجازات",
    "badges.category.streaks": "المواظبة",
    "badges.category.quizMaster": "سيد الاختبارات",
    "badges.category.special": "خاص",
    "badges.loading": "بنحمّل الشارات...",
    "badges.title": "الشارات",
    "badges.subtitle": "اجمع شارات لما بتنجز وتداوم",
    "badges.collected": "شارات اتجمعت",
    "badges.recentlyEarned": "اللي جمعتها قريب",
    "badges.yourBadges": "شاراتك",
    "badges.noBadges": "لسه معندكش شارات",
    "badges.noBadgesHint": "كمّل الاختبارات عشان تجمع شارات",
    // ── HighlightText ──
    "highlight.clickToLearn": "دوس عشان تعرف أكتر",
    "highlight.searchPlaceholder": "دوّر في القاموس...",
    "highlight.lookUp": "دوّر في القاموس",
    // ── Aura (AI tutor) ──
    "nav.aura": "AuraAI",
    "aura.title": "AuraAI — مدرّس الإنجليزي",
    "aura.subtitle": "اتعلم الشرطيات (Conditionals) بأسلوب حواري. AuraAI مش هيديك الإجابة — إنت اللي هتشرح!",
    "aura.chooseLesson": "اختار الدرس",
    "aura.noLessons": "مفيش دروس متاحة دلوقتي",
    "aura.personaLabel": "أسلوب AuraAI",
    "aura.peer": "زميل",
    "aura.peerDesc": "صاحبك المقرّب بيسألك تشرح ببساطة",
    "aura.examiner": "ممتحِن",
    "aura.examinerDesc": "ممتحِن صارم بيختبر كل إجابة",
    "aura.modeLabel": "لغة الشرح",
    "aura.englishOnly": "إنجليزي بس",
    "aura.arabicAssist": "عربي مساعدة",
    "aura.start": "ابدأ الجلسة",
    "aura.starting": "جاري التحضير...",
    "aura.newSession": "جلسة جديدة",
    "aura.inputPlaceholder": "اكتب شرحك بالإنجليزي...",
    "aura.send": "ابعت",
    "aura.thinking": "AuraAI بيفكر...",
    "aura.verdictPending": "AuraAI بيراجع إجابتك الأخيرة...",
    "aura.round": "الجولة",
    "aura.inputDisabled": "الجلسة مش نشطة",
    "aura.back": "رجوع",
    "aura.statusActive": "نشط",
    "aura.statusVerdict": "قيد المراجعة",
    "aura.maxRounds": "٥ جولات كحد أقصى في الجلسة",
    "aura.resumed": "كمّلت جلستك السابقة",
    "aura.restricted": "حسابك مقيّد",
    "aura.rateLimited": "وصلت للحد المسموح، جرّب بعد شوية",
    "aura.notEligible": "AuraAI متاح للمشتركين في كورسات واللي بيتعلموا على المنصة.",
    "aura.lockedTitle": "AuraAI للطلاب المشتركين",
    "aura.lockedDesc": "اشترك في كورس أو ابدأ تتعلم على المنصة عشان تفتح AuraAI — مدرّس الإنجليزي الذكي بتاعك.",
    "aura.lockedCta": "تصفح الكورسات",
    "aura.termsTitle": "شروط استخدام AuraAI",
    "aura.termsLine1": "١. اشتراك فعّال في كورس مدفوع.",
    "aura.termsLine2": "٢. حسابك مضى عليه شهر كامل + فتحت المنصة ٦ مرات على الأقل خلال آخر ٣٠ يوم.",
    "aura.gateTitle": "الوصول إلى AuraAI مغلق حالياً",
    "aura.gateSubtitle": "للتحدث مع AuraAI، لازم تحقق الشرطين:",
    "aura.gateCond1": "اشتراك في كورس مدفوع",
    "aura.gateCond1Done": "مشترك",
    "aura.gateCond1Pending": "غير مشترك",
    "aura.gateCond2": "كملت شهر من التسجيل + فتحت المنصة ٦ مرات على الأقل",
    "aura.gateCond2Status": "أنت مسجل من: {days} يوم — الفتحات في الشهر: {count}/6",
    "aura.gateCtaSubscribe": "اشترك في كورس مدفوع",
    "aura.gateCtaProgress": "تابع تقدمك / تفاصيل الحساب",
    "aura.modeTutor": "مدرّس الإنجليزي",
    "aura.modeTutorDesc": "اتعلم بالأسلوب الحواري — اشرح، اتحاسب، وخد نتيجة وميداليات.",
    "aura.modeChat": "شات حر مع AuraAI",
    "aura.modeChatDesc": "اسأل أي سؤال بالعربي أو الإنجليزي واحصل على إجابة مباشرة.",
    "aura.free.pickSubtitle": "اختار إزاي عايز تتعلم مع AuraAI النهارده",
    "aura.free.chatsTitle": "المحادثات",
    "aura.free.newChat": "محادثة جديدة",
    "aura.free.chatsEmpty": "لسه مفيش محادثات",
    "aura.free.emptyTitle": "أهلاً! اسألني أي حاجة",
    "aura.free.emptySubtitle": "مساعدك الذكي — عربي وإنجليزي، بإجابات مباشرة.",
    "aura.free.sug1": "اشرحلي الـ Present Perfect ببساطة",
    "aura.free.sug2": "صحّحلي الجملة دي",
    "aura.free.sug3": "ترجملي الفقرة دي",
    "aura.free.sug4": "اديني خطة مذاكرة للإنجليزي",
    "aura.free.subtitle": "اسأل أي حاجة — عربي أو إنجليزي",
    "aura.free.generating": "AuraAI بيكتب…",
    "aura.free.placeholder": "اكتب رسالتك…",
    "aura.free.send": "إرسال",
    "aura.free.stop": "إيقاف التوليد",
    "aura.free.regenerate": "إعادة التوليد",
    "aura.free.copy": "نسخ",
    "aura.free.copied": "اتنسخ",
    "aura.free.rename": "إعادة تسمية",
    "aura.free.delete": "حذف",
    "aura.free.confirmDelete": "متأكد إنك عايز تمسح المحادثة دي؟",
    "aura.free.cancel": "إلغاء",
    "aura.free.retry": "إعادة المحاولة",
    "aura.free.errRateLimit": "بتبعت بسرعة كبيرة — استنى شوية وحاول تاني.",
    "aura.free.errDaily": "وصلت للحد اليومي (١٠٠ رسالة). بكرة على خير!",
    "aura.free.errPaused": "حسابك متوقف مؤقتاً عن AuraAI. كلم الدعم.",
    "aura.free.errDisabled": "AuraAI مش متاح دلوقتي. حاول بعد شوية.",
    "aura.free.errRestricted": "AuraAI متاح للمشتركين في كورسات واللي بيتعلموا على المنصة.",
    "aura.free.errOffline": "مفيش نت — اتأكد من الاتصال وحاول تاني.",
    "aura.free.errTimeout": "الرد أخد وقت طويل — حاول تاني.",
    "aura.free.errUpstream": "حصلت مشكلة في الرد — حاول تاني.",
    "aura.free.errGeneric": "حصلت مشكلة. حاول تاني.",
    "admin.s360.title": "ملف الطالب 360",
    "admin.s360.loading": "بيحمّل ملف الطالب…",
    "admin.s360.retry": "إعادة المحاولة",
    "admin.s360.exportCsv": "تصدير CSV",
    "admin.s360.banned": "محظور",
    "admin.s360.ban": "حظر الطالب",
    "admin.s360.liftBan": "فك الحظر",
    "admin.s360.banTitle": "حظر الطالب ده",
    "admin.s360.banReason": "السبب…",
    "admin.s360.banReasonRequired": "اكتب سبب الحظر",
    "admin.s360.permanent": "دائم",
    "admin.s360.confirmBan": "تأكيد الحظر",
    "admin.s360.cancel": "إلغاء",
    "admin.s360.confirmYes": "تأكيد",
    "admin.s360.pickCourse": "اشترك في كورس…",
    "admin.s360.enroll": "اشتراك",
    "admin.s360.unenroll": "إلغاء الاشتراك",
    "admin.s360.enrollOk": "تم اشتراك الطالب",
    "admin.s360.unenrollOk": "تم إنهاء الاشتراك",
    "admin.s360.banOk": "تم حظر الطالب",
    "admin.s360.liftOk": "تم فك الحظر",
    "admin.s360.actionFailed": "الإجراء فشل",
    "admin.s360.reviewTitle": "مراجعة المحاولة",
    "admin.s360.attempt": "محاولة",
    "admin.s360.notePlaceholder": "اكتب ملاحظة خاصة…",
    "admin.s360.addNote": "إضافة",
    "admin.s360.emptyNotes": "مفيش ملاحظات",
    "admin.s360.emptyCourses": "مفيش اشتراكات",
    "admin.s360.emptyProgress": "مفيش تقدم مسجل",
    "admin.s360.emptyQuizzes": "مفيش محاولات كويز",
    "admin.s360.emptyActivity": "مفيش نشاط مسجل",
    "admin.s360.enrolledAt": "اشتراك",
    "admin.s360.itemsDone": "عنصر مكتمل",
    "admin.s360.noUnit": "عام",
    "admin.s360.profileInfo": "بيانات الملف",
    "admin.s360.name": "الاسم",
    "admin.s360.email": "الإيميل",
    "admin.s360.phone": "تليفون الطالب",
    "admin.s360.parentPhone": "تليفون ولي الأمر",
    "admin.s360.level": "المرحلة",
    "admin.s360.registered": "تاريخ التسجيل",
    "admin.s360.lastLogin": "آخر دخول",
    "admin.s360.emailConfirmed": "الإيميل مؤكد",
    "admin.s360.statCourses": "كورسات نشطة",
    "admin.s360.statTotal": "الإجمالي",
    "admin.s360.statLectures": "محاضرات مكتملة",
    "admin.s360.statInProgress": "قيد المشاهدة",
    "admin.s360.statWatch": "وقت المشاهدة",
    "admin.s360.statQuizzes": "كويزات",
    "admin.s360.statFiles": "ملفات مفتوحة",
    "admin.s360.statLastActivity": "آخر نشاط",
    "admin.s360.quizAvg": "المتوسط",
    "admin.s360.quizBest": "الأعلى",
    "admin.s360.quizWorst": "الأدنى",
    "admin.s360.auraSessions": "جلسات المدرّس",
    "admin.s360.auraCompleted": "مكتملة",
    "admin.s360.auraVerdicts": "نتائج",
    "admin.s360.auraBadges": "ميداليات",
    "admin.s360.auraFreeChats": "محادثات حرة",
    "admin.s360.auraFreeMsgs": "رسالة",
    "admin.s360.auraFlags": "علامات",
    "admin.s360.auraPrivacy": "أرقام فقط — نص المحادثات مش بيظهر للأدمن أبداً.",
    "admin.s360.reviewFlags": "راجع العلامات والإيقافات من تابات الأمان",
    "admin.s360.tab.overview": "نظرة عامة",
    "admin.s360.tab.courses": "الكورسات",
    "admin.s360.tab.progress": "التقدم",
    "admin.s360.tab.quizzes": "الكويزات",
    "admin.s360.tab.aura": "AuraAI",
    "admin.s360.tab.activity": "النشاط",
    "admin.s360.tab.notes": "ملاحظات",
    "aura.getResult": "جيب نتيجتي",
    "aura.gettingResult": "AuraAI بيصحّح شرحك...",
    "aura.resultTitle": "نتيجتك",
    "aura.overallScore": "النتيجة الكلية",
    "aura.dimAccuracy": "الدقة",
    "aura.dimSimplicity": "البساطة",
    "aura.dimDefense": "الدفاع عن الأفكار",
    "aura.dimExamples": "الأمثلة",
    "aura.dimLanguage": "جودة اللغة",
    "aura.strengths": "اللي عملته كويس",
    "aura.gapsToImprove": "نقاط للتحسين",
    "aura.improvementPlan": "إزاي تحسّن",
    "aura.modelAnswer": "الشرح النموذجي",
    "aura.badgeEarned": "ميدالية جديدة!",
    "aura.badgeNotEarned": "مفيش ميدالية المرة دي",
    "aura.previewNote": "وضع المعاينة — الدرس لسه مسودة، فمفيش ميدالية أو نقاط اتمنحت.",
    "aura.reasonOverall": "لازم النتيجة الكلية توصل 80",
    "aura.reasonAccuracy": "لازم الدقة توصل 75",
    "aura.reasonCritical": "لسه في أخطاء جوهرية ماتصلحتش",
    "aura.reasonRounds": "لازم 3 جولات شرح على الأقل",
    "aura.reasonWords": "لازم تكتب 60 كلمة على الأقل وأنت بتشرح",
    "aura.tryAgain": "جرّب تاني",
    "aura.viewBadges": "شوف ميدالياتي",
    "aura.voice": "إدخال صوتي",
    "aura.recording": "بيسجّل… اضغط للإيقاف",
    "aura.stopRecording": "أوقف التسجيل",
    "aura.voiceDenied": "إذن المايك اتمنع — تقدر تكتب عادي.",
    "aura.voicePrivacy": "صوتك بيتبعت لخدمة AI للنسخ الصوتي بس ومش بيتخزن خالص.",
    "aura.voicePrivacyOk": "تمام، فهمت",
    "aura.transcribing": "بيفرّغ الصوت…",
    "aura.voiceUnavailable": "الصوت مش متاح دلوقتي — اكتب من فضلك.",
    "aura.ttsOn": "اقرأ الردود بصوت عالي",
    "aura.ttsOff": "وقف القراءة",
    "aura.stopSpeaking": "وقّف",
    "aura.printReport": "اطبع / احفظ PDF",
    "aura.history": "سجل AuraAI بتاعي",
    "aura.historyTitle": "سجل AuraAI",
    "aura.historyEmpty": "مفيش جلسات لسه — ابدأ أول جلسة AuraAI!",
    "aura.scoreOverTime": "الدرجة عبر الوقت",
    "aura.badgeStatus": "البادج",
    // ── Teacher public profile ("Mr Mido") ──
    "teacher.verifiedBadge": "مستر موثّق",
    "teacher.followOn": "تابع على",
    "teacher.facebookAria": "Mr Mido على فيسبوك",
    "teacher.officialAccount": "الحساب الرسمي للمستر",
    "teacher.openProfile": "افتح صفحة المستر",
    "teacher.widgetAria": "Mr Mido، المستر الرسمي — اضغط للتفاصيل",
    "teacher.pageTitle": "صفحة المستر",
    "teacher.metaDescription": "الملف الرسمي للمستر Mr Mido — دروس وكورسات وكويزات وملخصات والمزيد.",
    "teacher.statStudents": "طالب",
    "teacher.statVideos": "فيديو",
    "teacher.statCourses": "كورس",
    "teacher.statQuizzes": "كويز",
    "teacher.statNews": "خبر",
    "teacher.statSummaries": "ملخص",
    "teacher.statsTitle": "بالأرقام",
    "teacher.aboutTitle": "نبذة",
    "teacher.experience": "الخبرة",
    "teacher.years": "سنة",
    "teacher.wordTitle": "كلمة من Mr Mido",
    "teacher.latestTitle": "أحدث المحتوى",
    "teacher.kindVideo": "فيديو",
    "teacher.kindNews": "خبر",
    "teacher.followTitle": "تابع Mr Mido",
    "teacher.auraPromoTitle": "اتكلم إنجليزي مع AuraAI",
    "teacher.auraPromoDesc": "مدرس إنجليزي بالذكاء الاصطناعي — ناقش واشرح وخد تقييم فوري.",
    "teacher.roleLine": "مدرس اللغة الإنجليزية",
    "teacher.startNow": "ابدأ دلوقتي",
    "teacher.emptyState": "الملف الشخصي بيتجهز — ارجع قريب.",
    "teacher.admin.displayName": "الاسم المعروض",
    "teacher.admin.years": "سنين الخبرة",
    "teacher.admin.taglineEn": "الشعار (إنجليزي)",
    "teacher.admin.taglineAr": "الشعار (عربي)",
    "teacher.admin.bioEn": "النبذة (إنجليزي)",
    "teacher.admin.bioAr": "النبذة (عربي)",
    "teacher.admin.messageEn": "كلمة المستر (إنجليزي)",
    "teacher.admin.messageAr": "كلمة المستر (عربي)",
    "teacher.admin.photo": "الصورة",
    "teacher.admin.uploadPhoto": "رفع صورة",
    "teacher.admin.socialLinks": "روابط التواصل",
    "teacher.admin.addLink": "أضف رابط",
    "teacher.admin.showStats": "عرض الإحصائيات العامة في /teacher",
    "teacher.admin.save": "حفظ الملف",
    "teacher.admin.preview": "معاينة مباشرة",
    "teacher.admin.saved": "تم حفظ ملف المستر",
    "teacher.admin.uploaded": "تم رفع الصورة",
    "teacher.admin.imageOnly": "من فضلك اختر ملف صورة فقط.",
    "teacher.admin.maxSize": "الصورة لازم تكون أقل من 2 ميجا.",
    "teacher.admin.invalidLink": "رابط تواصل غير صالح",
    "teacher.admin.invalidPhoto": "رابط صورة غير صالح",
    "teacher.admin.invalidYears": "الخبرة لازم تكون رقم بين 0 و 80.",
    // ── Parent Report (public share link) ──
    "parentReport.pageTitle": "تقرير تقدم الطالب",
    "parentReport.studentFallback": "الطالب",
    "parentReport.visitsTitle": "أيام دخول المنصة",
    "parentReport.vsPrevWeek": "مقارنة بالأسبوع اللي فات",
    "parentReport.pagesViewed": "صفحات تم تصفحها",
    "parentReport.chipNew": "جديد",
    "parentReport.quizzesTitle": "الاختبارات",
    "parentReport.quizAttempts": "اختبارات مكتملة",
    "parentReport.quizAvgScore": "متوسط الدرجة",
    "parentReport.completedTitle": "محتوى مكتمل",
    "parentReport.itemsCompleted": "عناصر مكتملة",
    "parentReport.videosTitle": "الفيديوهات",
    "parentReport.videoViews": "فيديوهات اتفرج عليها",
    "parentReport.videosCompleted": "فيديوهات مكتملة",
    "parentReport.auraTitle": "المساعد الذكي",
    "parentReport.auraSessions": "جلسات مع المساعد الذكي",
    "parentReport.level": "المستوى",
    "parentReport.points": "النقاط",
    "parentReport.streak": "أيام متتالية",
    "parentReport.printBtn": "حفظ كـ PDF / طباعة",
    "parentReport.invalidLink": "الرابط غير صالح أو منتهي، اطلب من الطالب رابط جديد",
    "parentReport.connectionError": "تعذر الاتصال، تأكد من الإنترنت وحاول تاني",
    "parentReport.retry": "حاول تاني",
    "parentReport.emptyBody": "مفيش نشاط مسجّل في الفترة دي لسه، أول ما الطالب يستخدم المنصة هتظهر هنا التقارير",
    "parentReport.footer": "تقرير تم إنشاؤه من منصة الناظر",
    "parentReport.activeToday": "آخر نشاط: اليوم",
    "parentReport.activeYesterday": "آخر نشاط: امبارح",
    // ── Parent Report admin (link management) ──
    "parentReportAdmin.badgeNone": "مفيش لينك",
    "parentReportAdmin.badgeActive": "شغال",
    "parentReportAdmin.badgeExpired": "منتهي",
    "parentReportAdmin.badgeRevoked": "ملغي",
    "parentReportAdmin.expiresOn": "بينتهي في",
    "parentReportAdmin.lastViewed": "آخر مشاهدة",
    "parentReportAdmin.views": "المشاهدات",
    "parentReportAdmin.manageBtn": "تقرير ولي الأمر",
    "parentReportAdmin.dialogTitle": "لينك تقرير ولي الأمر",
    "parentReportAdmin.labelField": "اسم الطالب (هيظهر في التقرير)",
    "parentReportAdmin.labelPlaceholder": "مثال: أحمد",
    "parentReportAdmin.labelHint": "اختياري. ولي الأمر هيشوف الاسم ده بدل اسم الطالب في البروفايل.",
    "parentReportAdmin.createBtn": "إنشاء اللينك",
    "parentReportAdmin.createNewBtn": "إنشاء رابط جديد (يُبطل الرابط الحالي)",
    "parentReportAdmin.confirmForce": "إنشاء لينك جديد برضه",
    "parentReportAdmin.forceWarning": "الطالب عنده لينك شغال. اللينك اللي مع ولي الأمر دلوقتي هيبطل لو أنشأت لينك جديد.",
    "parentReportAdmin.cancel": "إلغاء",
    "parentReportAdmin.onceWarning": "الرابط بيظهر مرة واحدة بس. لو قفلت النافذة من غير ما تنسخه هتحتاج تنشئ رابط جديد.",
    "parentReportAdmin.linkLabel": "رابط التقرير",
    "parentReportAdmin.copy": "نسخ",
    "parentReportAdmin.copied": "اتنسخ!",
    "parentReportAdmin.whatsappTitle": "إرسال عبر واتساب",
    "parentReportAdmin.phoneLabel": "رقم موبايل ولي الأمر (01xxxxxxxxx)",
    "parentReportAdmin.phoneInvalid": "اكتب رقم موبايل مصري صحيح (01xxxxxxxxx)",
    "parentReportAdmin.sendWhatsApp": "فتح واتساب",
    "parentReportAdmin.revoke": "إلغاء اللينك",
    "parentReportAdmin.revokeConfirm": "إلغاء اللينك ده؟ تقرير ولي الأمر هيبطل فورًا.",
    "parentReportAdmin.revokeFailed": "مفيش لينك شغال اتلغى.",
    "parentReportAdmin.revoked": "اللينك اتلغى.",
    "parentReportAdmin.errorGeneric": "حصل خطأ. حاول تاني.",
    "parentReportAdmin.devUrlWarning": "VITE_PUBLIC_SITE_URL مش متظبط — بنستخدم عنوان التطوير المحلي. أولياء الأمور مش هيقدروا يفتحوا لينكات localhost؛ حط دومين الإنتاج هنا.",
    "parentReportAdmin.noUrlError": "رابط الموقع مش متظبط (VITE_PUBLIC_SITE_URL). مينفعش نبني اللينك.",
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

  const contextValue = useMemo(
    () => ({
      language,
      dir: (language === "ar" ? "rtl" : "ltr") as Dir,
      t,
      toggleLanguage,
      setLanguage,
    }),
    [language, t, toggleLanguage, setLanguage]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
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
