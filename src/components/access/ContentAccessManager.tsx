import React, { useState, useEffect } from 'react';
import { Key, Plus, ChevronDown, ChevronUp, Lock, Unlock, Users, Download, Trash2, AlertCircle } from 'lucide-react';
import { Button } from '../ui';
import { useAccessCodes, AccessCode, ContentAccessSettings } from '../../hooks/useAccessCodes';
import { AccessCodeGenerator } from './AccessCodeGenerator';
import { ConfirmActionModal, CRITICAL_ACTIONS } from '../ui/ConfirmActionModal';
import toast from 'react-hot-toast';
import { useLanguage } from '../../contexts/LanguageContext';

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

interface ContentItem {
  id: string;
  title: string;
  type: 'lecture' | 'video' | 'quiz' | 'file' | 'summary';
}

interface ContentAccessManagerProps {
  unitId: string;
  courseId: string;
  courseName?: string;
  unitName?: string;
  lectures: ContentItem[];
  videos: ContentItem[];
  quizzes: ContentItem[];
  files?: ContentItem[];
  summaries?: ContentItem[];
}

export const ContentAccessManager: React.FC<ContentAccessManagerProps> = ({
  unitId,
  courseId,
  courseName,
  unitName,
  lectures,
  videos,
  quizzes,
  files = [],
  summaries = [],
}) => {
  const { language, t, dir } = useLanguage();
  const { getContentCodes, removeAccessRequirement, loading, error } = useAccessCodes();
  const [expandedType, setExpandedType] = useState<string | null>(null);
  const [contentSettings, setContentSettings] = useState<Record<string, ContentAccessSettings | null>>({});
  const [contentCodes, setContentCodes] = useState<Record<string, AccessCode[]>>({});
  const [pendingRemoveAccess, setPendingRemoveAccess] = useState<{ contentType: string; contentId: string; contentTitle: string } | null>(null);

  // Group all content by type
  const allContent = [
    ...lectures.map(l => ({ ...l, type: 'lecture' as const })),
    ...videos.map(v => ({ ...v, type: 'video' as const })),
    ...quizzes.map(q => ({ ...q, type: 'quiz' as const })),
    ...files.map(f => ({ ...f, type: 'file' as const })),
    ...summaries.map(s => ({ ...s, type: 'summary' as const })),
  ];

  const contentTypeConfig: Record<string, { en: string; ar: string; color: string; icon: React.ElementType }> = {
    lecture: { en: 'Lectures', ar: 'الدروس', color: 'blue', icon: () => null },
    video: { en: 'Videos', ar: 'الفيديوهات', color: 'red', icon: () => null },
    quiz: { en: 'Quizzes', ar: 'الاختبارات', color: 'purple', icon: () => null },
    file: { en: 'Files', ar: 'الملفات', color: 'green', icon: () => null },
    summary: { en: 'Summaries', ar: 'الملخصات', color: 'orange', icon: () => null },
  };

  const getTypeLabel = (ct: string) => language === 'ar' ? contentTypeConfig[ct].ar : contentTypeConfig[ct].en;

  const loadContentData = async (contentType: string, contentId: string) => {
    const codes = await getContentCodes(contentType, contentId);
    setContentCodes(prev => ({ ...prev, [`${contentType}-${contentId}`]: codes }));
  };

  const handleRemoveCode = async (contentType: string, contentId: string, contentTitle: string) => {
    setPendingRemoveAccess({ contentType, contentId, contentTitle });
  };

  const confirmRemoveAccess = async () => {
    if (!pendingRemoveAccess) return;
    const { contentType, contentId } = pendingRemoveAccess;
    const success = await removeAccessRequirement(contentType, contentId);
    if (success) {
      toast.success(language === 'ar' ? 'تمت إزالة رمز الوصول بنجاح' : 'Access code removed successfully');
      setContentSettings(prev => ({
        ...prev,
        [`${contentType}-${contentId}`]: null,
      }));
      setContentCodes(prev => ({
        ...prev,
        [`${contentType}-${contentId}`]: [],
      }));
    } else {
      toast.error(error || (language === 'ar' ? 'حصلت مشكلة' : 'An error occurred'));
    }
    setPendingRemoveAccess(null);
  };

  const toggleExpand = (type: string) => {
    setExpandedType(expandedType === type ? null : type);
  };

  const downloadAllCodesPDF = (contentType: string, contentId: string, contentTitle: string) => {
    const codes = contentCodes[`${contentType}-${contentId}`];
    if (!codes || codes.length === 0) {
      toast.error(language === 'ar' ? 'مفيش أكواد لتحميلها' : 'No codes to download');
      return;
    }

    const typeForDoc = language === 'ar' ? contentTypeConfig[contentType].ar : contentTypeConfig[contentType].en;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error(language === 'ar' ? 'النافذة المنبثقة محظورة' : 'Popup blocked');
      return;
    }

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>${language === 'ar' ? 'أكواد الوصول - ' : 'Access Codes - '}${escapeHtml(contentTitle)}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Cairo', sans-serif; padding: 40px; background: #f8fafc; color: #1e293b; }
          .header { text-align: center; margin-bottom: 40px; padding-bottom: 20px; border-bottom: 3px solid #3b82f6; }
          .platform-name { font-size: 28px; font-weight: 700; color: #3b82f6; margin-bottom: 10px; }
          .document-title { font-size: 22px; font-weight: 600; margin-bottom: 15px; }
          .content-info { background: #eff6ff; padding: 20px; border-radius: 8px; margin-bottom: 30px; }
          .content-info p { margin: 5px 0; font-size: 16px; }
          .content-info strong { color: #3b82f6; }
          .codes-table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          .codes-table th { background: #3b82f6; color: white; padding: 15px; text-align: right; font-weight: 600; }
          .codes-table td { padding: 15px; border-bottom: 1px solid #e2e8f0; text-align: right; }
          .codes-table tr:nth-child(even) { background: #f1f5f9; }
          .code-cell { font-family: 'Courier New', monospace; font-size: 18px; font-weight: 700; color: #dc2626; background: #fef2f2; padding: 8px 15px; border-radius: 4px; display: inline-block; letter-spacing: 1px; }
          .status-badge { padding: 4px 12px; border-radius: 20px; font-size: 12px; }
          .status-active { background: #dcfce7; color: #166534; }
          .status-inactive { background: #fee2e2; color: #991b1b; }
          .footer { margin-top: 40px; text-align: center; font-size: 14px; color: #64748b; padding-top: 20px; border-top: 1px solid #e2e8f0; }
          .instructions { background: #fef3c7; border-right: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px; }
          .instructions h4 { color: #92400e; margin-bottom: 10px; }
          .instructions ul { margin-right: 20px; color: #78350f; }
          .instructions li { margin: 5px 0; }
          @media print { body { background: white; } .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="platform-name">Masar X Platform</div>
          <div class="document-title">${language === 'ar' ? 'أكواد الوصول لـ' : 'Access Codes for'} ${typeForDoc}</div>
          <div style="color: #64748b; margin-top: 5px;">${new Date().toLocaleDateString('ar-EG')}</div>
        </div>
        <div class="content-info">
          <p><strong>${escapeHtml(typeForDoc)} ${language === 'ar' ? 'العنوان:' : 'Title:'}</strong> ${escapeHtml(contentTitle)}</p>
          ${courseName ? `<p><strong>${language === 'ar' ? 'الكورس:' : 'Course:'}</strong> ${escapeHtml(courseName)}</p>` : ''}
          ${unitName ? `<p><strong>${language === 'ar' ? 'الوحدة:' : 'Unit:'}</strong> ${escapeHtml(unitName)}</p>` : ''}
        </div>
        <div class="instructions">
          <h4>${language === 'ar' ? 'تعليمات مهمة للطلاب:' : 'Important Instructions for Students:'}</h4>
          <ul>
            <li>${language === 'ar' ? 'كل رمز مخصص للطالب المذكور اسمه بس' : 'Each code is assigned to the student named only'}</li>
            <li>${language === 'ar' ? 'لا تشارك الرمز مع أي شخص آخر' : 'Do not share the code with anyone else'}</li>
            <li>${language === 'ar' ? 'الرمز صالح لعدد محدود من الاستخدامات' : 'The code is valid for a limited number of uses'}</li>
            <li>${language === 'ar' ? `أدخل الرمز عند فتح ${typeForDoc} للوصول إلى المحتوى` : `Enter the code when opening ${typeForDoc} to access the content`}</li>
          </ul>
        </div>
        <table class="codes-table">
          <thead>
            <tr>
              <th style="width: 8%;">#</th>
              <th style="width: 35%;">${language === 'ar' ? 'اسم الطالب' : 'Student Name'}</th>
              <th style="width: 35%;">${language === 'ar' ? 'الرمز' : 'Code'}</th>
              <th style="width: 22%;">${language === 'ar' ? 'الحالة' : 'Status'}</th>
            </tr>
          </thead>
          <tbody>
            ${codes.map((code, index) => `
              <tr>
                <td>${index + 1}</td>
                <td><strong>${escapeHtml(code.studentName || (language === 'ar' ? 'طالب' : 'Student'))}</strong></td>
                <td><span class="code-cell">${escapeHtml(code.code)}</span></td>
                <td><span class="status-badge ${code.isActive ? 'status-active' : 'status-inactive'}">${code.isActive ? (language === 'ar' ? 'نشط' : 'Active') : (language === 'ar' ? 'مش شغال' : 'Inactive')}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div class="footer">
          <p>${language === 'ar' ? 'ده المستند تم إنشاؤه تلقائياً من منصة Masar X' : 'This document is auto-generated from Masar X Platform'}</p>
          <p style="margin-top: 5px;">© ${new Date().getFullYear()} Masar X Platform - ${language === 'ar' ? 'كل الحقوق محفوظة' : 'All rights reserved'}</p>
        </div>
        <div class="no-print" style="margin-top: 30px; text-align: center;">
          <button onclick="window.print()" style="background: #3b82f6; color: white; border: none; padding: 12px 30px; font-size: 16px; border-radius: 6px; cursor: pointer; font-family: 'Cairo', sans-serif;">${language === 'ar' ? 'طباعة / حفظ PDF' : 'Print / Save PDF'}</button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="bg-gray-50 dark:bg-muted rounded-xl p-4 space-y-4">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
          <Key className="w-5 h-5 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-gray-900 dark:text-foreground">{language === 'ar' ? 'إدارة أكواد الوصول' : 'Access Code Management'}</h3>
          <p className="text-sm text-gray-500 dark:text-muted-foreground">{language === 'ar' ? 'أنشئ أكواداً للدروس والفيديوهات والاختبارات' : 'Create codes for lectures, videos, and quizzes'}</p>
        </div>
      </div>

      {allContent.length === 0 ? (
        <div className="text-center py-8 text-gray-500 dark:text-muted-foreground">
          <AlertCircle className="w-12 h-12 mx-auto mb-3 text-gray-400 dark:text-muted-foreground" />
          <p>{language === 'ar' ? 'لا يوجد محتوى في الوحدة دي' : 'No content in this unit'}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {allContent.map((content) => {
            const typeConfig = contentTypeConfig[content.type];
            const hasCodes = (contentCodes[`${content.type}-${content.id}`] || []).length > 0;
            const isExpanded = expandedType === `${content.type}-${content.id}`;

            return (
              <div key={`${content.type}-${content.id}`} className="bg-card rounded-lg border border-gray-200 dark:border-border overflow-hidden">
                <div
                  className="p-4 flex items-center justify-between cursor-pointer hover:bg-gray-50 dark:hover:bg-muted"
                  onClick={() => toggleExpand(`${content.type}-${content.id}`)}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 bg-${typeConfig.color}-100 rounded-lg flex items-center justify-center`}>
                      {hasCodes ? (
                        <Lock className={`w-4 h-4 text-${typeConfig.color}-600`} />
                      ) : (
                        <Unlock className="w-4 h-4 text-gray-400 dark:text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-foreground">{content.title}</p>
                      <p className="text-xs text-gray-500 dark:text-muted-foreground">{getTypeLabel(content.type)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {hasCodes && (
                      <span className="bg-blue-100 dark:bg-blue-500/15 text-blue-700 dark:text-blue-400 text-xs px-2 py-1 rounded-full">
                        {contentCodes[`${content.type}-${content.id}`].length} {language === 'ar' ? 'رمز' : 'code(s)'}
                      </span>
                    )}
                    {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-400 dark:text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-gray-400 dark:text-muted-foreground" />}
                  </div>
                </div>

                {isExpanded && (
                  <div className="p-4 border-t border-gray-100 dark:border-border bg-gray-50 dark:bg-muted">
                    {!hasCodes ? (
                      <AccessCodeGenerator
                        contentType={content.type}
                        contentId={content.id}
                        contentTitle={content.title}
                        courseId={courseId}
                        unitId={unitId}
                        courseName={courseName}
                        unitName={unitName}
                        onGenerated={() => loadContentData(content.type, content.id)}
                      />
                    ) : (
                      <div className="space-y-4">
                        <div className="flex gap-2">
                          <Button
                            onClick={() => downloadAllCodesPDF(content.type, content.id, content.title)}
                            variant="outline"
                            className="flex-1"
                          >
                            <Download className="w-4 h-4 mr-2" />
                            {language === 'ar' ? 'تحميل كل الأكواد PDF' : 'Download All Codes PDF'}
                          </Button>
                          <Button
                            onClick={() => handleRemoveCode(content.type, content.id, content.title)}
                            variant="outline"
                            className="text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                            disabled={loading}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>

                        <AccessCodeGenerator
                          contentType={content.type}
                          contentId={content.id}
                          contentTitle={content.title}
                          courseId={courseId}
                          unitId={unitId}
                          courseName={courseName}
                          unitName={unitName}
                          onGenerated={() => loadContentData(content.type, content.id)}
                        />

                        {/* Existing Codes List */}
                        <div className="bg-card rounded-lg p-4">
                          <h5 className="font-medium text-gray-900 dark:text-foreground mb-3">{language === 'ar' ? 'الأكواد الحالية' : 'Current Codes'}</h5>
                          <div className="max-h-40 overflow-y-auto space-y-2">
                            {contentCodes[`${content.type}-${content.id}`].map((code) => (
                              <div key={code.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-muted rounded-lg text-sm">
                                <div>
                                  <p className="font-medium">{code.studentName || code.studentEmail}</p>
                                  <p className="text-xs text-gray-500 dark:text-muted-foreground">
                                    {code.currentUses} / {code.maxUses} {language === 'ar' ? 'استخدامات' : 'use(s)'}
                                  </p>
                                </div>
                                <code className={`px-2 py-1 rounded font-mono ${code.isActive ? 'bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400' : 'bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-muted-foreground'}`}>
                                  {code.code}
                                </code>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Remove Access Confirmation Modal */}
      <ConfirmActionModal
        isOpen={!!pendingRemoveAccess}
        onClose={() => setPendingRemoveAccess(null)}
        onConfirm={confirmRemoveAccess}
        config={{
          ...CRITICAL_ACTIONS.removeAccess,
          targetIdentifier: pendingRemoveAccess?.contentTitle || "",
        }}
        isLoading={loading}
      />
    </div>
  );
};

export default ContentAccessManager;
