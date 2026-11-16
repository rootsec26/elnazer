# BACKLOG — أمان مؤجل عمداً
- (1) quiz correct_answer قابل للقراءة — لا تقفل قبل ما إجابات الكويز متخزنة بشكل آمن.
- (2) ملكية المدرسين 101a-2 — الكتابة حالياً للأدمن فقط؛ فعّل بعد التأكد من متطلبات المدرس.
- (3) باقي دوال IDOR في idor_inventory.csv — صنّف A1–A4 وطبّق على دفعات.
- (4) 97b search_path + 98d — بعد استقرار الـdefiners.
- (5) record_login_attempt — قيّده service_role (المنادي useLoginRecorder غير مستخدم).
- (6) bugs قديمة: check_and_award_badges (badge_id ambiguous)، track_device_and_check_switch (switch_count)، check_user_access (u.grade_id)، auto_grade_quiz_attempt (quiz_answers).
- (7) policies news المكررة/المتداخلة — تنظيف آمن فقط.
- (8) 27 صف unit_files يتيمة — راجع قبل أي cleanup.
- (9) Edge Functions غير المنشورة — انشر evaluate-quiz-answers + cloudinary-webhook وتحقق الباقي.
