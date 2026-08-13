import React, { useState, useRef } from 'react';
import { Key, Download, Users, Settings, Plus, Trash2, AlertCircle, Check, X, FileText, Video, HelpCircle, File } from 'lucide-react';
import { Button, Input } from '../ui';
import { useAccessCodes } from '../../hooks/useAccessCodes';
import toast from 'react-hot-toast';

function escapeHtml(str: string): string {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(str));
  return div.innerHTML;
}

interface AccessCodeGeneratorProps {
  contentType: 'lecture' | 'video' | 'quiz' | 'file' | 'summary';
  contentId: string;
  contentTitle: string;
  courseId?: string;
  unitId?: string;
  courseName?: string;
  unitName?: string;
  onGenerated?: () => void;
}

interface StudentInput {
  email: string;
  name?: string;
}

export const AccessCodeGenerator: React.FC<AccessCodeGeneratorProps> = ({
  contentType,
  contentId,
  contentTitle,
  courseId,
  unitId,
  courseName,
  unitName,
  onGenerated,
}) => {
  const { generateCodes, loading, error } = useAccessCodes();
  const [showGenerator, setShowGenerator] = useState(false);
  const [students, setStudents] = useState<StudentInput[]>([{ email: '' }]);
  const [maxUses, setMaxUses] = useState(1);
  const [expiryDays, setExpiryDays] = useState(30);
  const [notes, setNotes] = useState('');
  const [generatedCodes, setGeneratedCodes] = useState<Array<{
    code: string;
    studentEmail: string;
    studentName?: string;
  }> | null>(null);

  const contentTypeLabels: Record<string, { label: string; icon: React.ElementType }> = {
    lecture: { label: 'Lecture', icon: FileText },
    video: { label: 'Video', icon: Video },
    quiz: { label: 'Quiz', icon: HelpCircle },
    file: { label: 'File', icon: File },
    summary: { label: 'Summary', icon: FileText },
  };

  const { label: typeLabel, icon: TypeIcon } = contentTypeLabels[contentType];

  const addStudent = () => {
    setStudents([...students, { email: '' }]);
  };

  const removeStudent = (index: number) => {
    if (students.length > 1) {
      setStudents(students.filter((_, i) => i !== index));
    }
  };

  const updateStudentEmail = (index: number, email: string) => {
    const newStudents = [...students];
    newStudents[index].email = email;
    setStudents(newStudents);
  };

  const handleGenerate = async () => {
    const validEmails = students
      .map(s => s.email.trim())
      .filter(email => email && email.includes('@'));

    if (validEmails.length === 0) {
      toast.error('Please enter at least one email address');
      return;
    }

    const codes = await generateCodes(
      contentType,
      contentId,
      contentTitle,
      courseId || '',
      unitId || '',
      validEmails,
      maxUses,
      expiryDays,
      notes
    );

    if (codes.length > 0) {
      setGeneratedCodes(codes);
      toast.success(`Successfully created ${codes.length} code(s)`);
      onGenerated?.();
    } else if (error) {
      toast.error(error);
    }
  };

  const generatePDF = () => {
    if (!generatedCodes || generatedCodes.length === 0) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast.error('Popup blocked. Please allow popups.');
      return;
    }

    const contentTypeArabic = {
      lecture: 'Lecture',
      video: 'Video',
      quiz: 'Quiz',
      file: 'File',
      summary: 'Summary',
    }[contentType];

    const html = `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Access Codes - ${escapeHtml(contentTitle)}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { 
            font-family: 'Cairo', sans-serif; 
            padding: 40px; 
            background: #f8fafc;
            color: #1e293b;
          }
          .header { 
            text-align: center; 
            margin-bottom: 40px; 
            padding-bottom: 20px;
            border-bottom: 3px solid #3b82f6;
          }
          .platform-name { 
            font-size: 28px; 
            font-weight: 700; 
            color: #3b82f6; 
            margin-bottom: 10px;
          }
          .document-title { 
            font-size: 22px; 
            font-weight: 600; 
            margin-bottom: 15px;
          }
          .content-info {
            background: #eff6ff;
            padding: 20px;
            border-radius: 8px;
            margin-bottom: 30px;
          }
          .content-info p {
            margin: 5px 0;
            font-size: 16px;
          }
          .content-info strong {
            color: #3b82f6;
          }
          .codes-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 20px;
          }
          .codes-table th {
            background: #3b82f6;
            color: white;
            padding: 15px;
            text-align: right;
            font-weight: 600;
          }
          .codes-table td {
            padding: 15px;
            border-bottom: 1px solid #e2e8f0;
            text-align: right;
          }
          .codes-table tr:nth-child(even) {
            background: #f1f5f9;
          }
          .code-cell {
            font-family: 'Courier New', monospace;
            font-size: 18px;
            font-weight: 700;
            color: #dc2626;
            background: #fef2f2;
            padding: 8px 15px;
            border-radius: 4px;
            display: inline-block;
            letter-spacing: 1px;
          }
          .footer {
            margin-top: 40px;
            text-align: center;
            font-size: 14px;
            color: #64748b;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
          }
          .instructions {
            background: #fef3c7;
            border-right: 4px solid #f59e0b;
            padding: 15px;
            margin: 20px 0;
            border-radius: 4px;
          }
          .instructions h4 {
            color: #92400e;
            margin-bottom: 10px;
          }
          .instructions ul {
            margin-right: 20px;
            color: #78350f;
          }
          .instructions li {
            margin: 5px 0;
          }
          @media print {
            body { background: white; }
            .no-print { display: none; }
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="platform-name">Masar X Platform</div>
          <div class="document-title">Access Codes for ${contentTypeArabic}</div>
          <div style="color: #64748b; margin-top: 5px;">${new Date().toLocaleDateString('ar-EG')}</div>
        </div>

        <div class="content-info">
          <p><strong>${escapeHtml(contentTypeArabic)} Title:</strong> ${escapeHtml(contentTitle)}</p>
          ${courseName ? `<p><strong>Course:</strong> ${escapeHtml(courseName)}</p>` : ''}
          ${unitName ? `<p><strong>Unit:</strong> ${escapeHtml(unitName)}</p>` : ''}
          <p><strong>Number of uses:</strong> ${maxUses}</p>
          ${expiryDays > 0 ? `<p><strong>Code validity:</strong> ${expiryDays} day(s)</p>` : '<p><strong>Code validity:</strong> Unlimited</p>'}
        </div>

        <div class="instructions">
          <h4>Important Instructions for Students:</h4>
          <ul>
            <li>Each code is assigned to the student named only</li>
            <li>Do not share the code with anyone else</li>
            <li>The code is valid for ${maxUses} use(s)</li>
            ${expiryDays > 0 ? `<li>The code is valid for ${expiryDays} day(s) from creation date</li>` : ''}
            <li>Enter the code when opening ${contentTypeArabic} to access the content</li>
          </ul>
        </div>

        <table class="codes-table">
          <thead>
            <tr>
              <th style="width: 10%;">#</th>
              <th style="width: 40%;">Student Name</th>
              <th style="width: 50%;">Code</th>
            </tr>
          </thead>
          <tbody>
            ${generatedCodes.map((code, index) => `
              <tr>
                <td>${index + 1}</td>
                <td><strong>${escapeHtml(code.studentName || 'Student')}</strong></td>
                <td><span class="code-cell">${escapeHtml(code.code)}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="footer">
          <p>This document is auto-generated from Masar X Platform</p>
          <p style="margin-top: 5px;">© ${new Date().getFullYear()} Masar X Platform - All rights reserved</p>
        </div>

        <div class="no-print" style="margin-top: 30px; text-align: center;">
          <button onclick="window.print()" style="
            background: #3b82f6;
            color: white;
            border: none;
            padding: 12px 30px;
            font-size: 16px;
            border-radius: 6px;
            cursor: pointer;
            font-family: 'Cairo', sans-serif;
          ">Print / Save PDF</button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      {!showGenerator ? (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <TypeIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium text-gray-900">{contentTitle}</p>
              <p className="text-sm text-gray-500">{typeLabel}</p>
            </div>
          </div>
          <Button
            onClick={() => setShowGenerator(true)}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Key className="w-4 h-4" />
            Generate Access Code
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-lg">Generate Access Codes - {contentTitle}</h4>
            <button
              onClick={() => {
                setShowGenerator(false);
                setGeneratedCodes(null);
              }}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!generatedCodes ? (
            <>
              {/* Students List */}
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700 flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Student List (Email)
                </label>
                {students.map((student, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      type="email"
                      placeholder={`Student email ${index + 1}`}
                      value={student.email}
                      onChange={(e) => updateStudentEmail(index, e.target.value)}
                      className="flex-1"
                      dir="ltr"
                    />
                    {students.length > 1 && (
                      <button
                        onClick={() => removeStudent(index)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <Button
                  onClick={addStudent}
                  variant="ghost"
                  className="text-sm"
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Student
                </Button>
              </div>

              {/* Settings */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">
                    Number of Uses
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={maxUses}
                    onChange={(e) => setMaxUses(parseInt(e.target.value) || 1)}
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-gray-700 block mb-1">
                    Code Validity (days)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    max={365}
                    value={expiryDays}
                    onChange={(e) => setExpiryDays(parseInt(e.target.value) || 0)}
                  />
                  <p className="text-xs text-gray-500 mt-1">0 = Unlimited</p>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="text-sm font-medium text-gray-700 block mb-1">
                  Notes (optional)
                </label>
                <Input
                  type="text"
                  placeholder="Any additional notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              {/* Generate Button */}
              <Button
                onClick={handleGenerate}
                disabled={loading || students.every(s => !s.email.trim())}
                className="w-full"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin mr-2" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Key className="w-4 h-4 mr-2" />
                    Generate Codes
                  </>
                )}
              </Button>
            </>
          ) : (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center gap-2 text-green-700 mb-2">
                  <Check className="w-5 h-5" />
                  <span className="font-semibold">Codes generated successfully!</span>
                </div>
                <p className="text-sm text-green-600">
                  {generatedCodes.length} access code(s) created for students
                </p>
              </div>

              {/* Preview */}
              <div className="bg-gray-50 rounded-lg p-4 max-h-60 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="text-gray-500">
                    <tr>
                      <th className="text-right py-2">Student</th>
                      <th className="text-right py-2">Code</th>
                    </tr>
                  </thead>
                  <tbody>
                    {generatedCodes.map((code, idx) => (
                      <tr key={idx} className="border-t border-gray-200">
                        <td className="py-2 font-medium">{code.studentName || code.studentEmail}</td>
                        <td className="py-2">
                          <code className="bg-white px-2 py-1 rounded border font-mono text-red-600">
                            {code.code}
                          </code>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  onClick={generatePDF}
                  className="flex-1 flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download PDF
                </Button>
                <Button
                  onClick={() => setGeneratedCodes(null)}
                  variant="outline"
                >
                  Generate New Codes
                </Button>
              </div>

              <p className="text-xs text-gray-500 text-center">
                The code is linked to the student's email and cannot be used by another student
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AccessCodeGenerator;
