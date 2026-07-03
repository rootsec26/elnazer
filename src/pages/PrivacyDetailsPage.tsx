import {
  Shield,
  Eye,
  ArrowLeft,
  ChevronRight,
  CheckCircle,
  Info,
} from "lucide-react";
import { Link } from "react-router-dom";

export default function PrivacyDetailsPage() {
  const dataTypes = [
    {
      title: "Full Name and Email Address during Registration",
      icon: "user",
      purpose: "Authentication and Communication",
      details: [
        "Your full name is used to display your identity in your profile and content interactions",
        "Email address is essential for account authentication and sending important notifications",
        "All data is encrypted and stored securely in the database with SSL protection",
      ],
      necessity: "Essential for Auth",
    },
    {
      title: "Academic Level and Educational Background",
      icon: "graduation",
      purpose: "Personalizing Learning Experience",
      details: [
        "Helps display content appropriate for your academic level",
        "Facilitates finding study materials related to your specialization",
        "Improves accuracy of recommendations and suggested content",
      ],
      necessity: "Useful for Personalization",
    },
    {
      title: "Study Materials and Resources You Upload",
      icon: "file-text",
      purpose: "Knowledge Sharing and Educational Content",
      details: [
        "Content you upload is saved to share with other students",
        "Helps build a comprehensive and useful study library",
        "All content is verified for quality before being published",
      ],
      necessity: "Essential for Functions",
    },
    {
      title: "Comments, Ratings, and Content Interactions",
      icon: "message-circle",
      purpose: "Improving Content Quality and Engagement",
      details: [
        "Helps understand user opinions and improve content",
        "Builds an interactive and helpful study community",
        "Helps identify the highest quality and most useful content",
      ],
      necessity: "Useful for Improvement",
    },
    {
      title: "Performance Data in Quizzes and Examinations",
      icon: "bar-chart",
      purpose: "Tracking Academic Progress",
      details: [
        "Helps analyze strengths and weaknesses in different subjects",
        "Provides useful statistics to improve study methods",
        "Keeps results confidential and does not share with others",
      ],
      necessity: "Useful for Tracking",
    },
    {
      title: "Profile Picture (if added to your profile)",
      icon: "camera",
      purpose: "Enhancing Personal Interaction",
      details: [
        "Your photo appears in your profile and in comments/interactions",
        "Helps build a trusted personal identity in the study community",
        "Can be deleted or changed at any time from profile settings",
      ],
      necessity: "Optional",
    },
  ];

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "user":
        return "👤";
      case "graduation":
        return "🎓";
      case "file-text":
        return "📄";
      case "message-circle":
        return "💬";
      case "bar-chart":
        return "📊";
      case "camera":
        return "📸";
      default:
        return "📋";
    }
  };

  const getNecessityColor = (necessity: string) => {
    switch (necessity) {
      case "Essential for Auth":
        return "text-red-600 bg-red-50 dark:bg-red-900/20";
      case "Essential for Functions":
        return "text-orange-600 bg-orange-50 dark:bg-orange-900/20";
      case "Useful for Personalization":
        return "text-blue-600 bg-blue-50 dark:bg-blue-900/20";
      case "Useful for Improvement":
        return "text-green-600 bg-green-50 dark:bg-green-900/20";
      case "Useful for Tracking":
        return "text-purple-600 bg-purple-50 dark:bg-purple-900/20";
      default:
        return "text-gray-600 bg-gray-50 dark:bg-gray-900/20";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-2 text-brand-blue hover:text-brand-blue/80 transition-colors mb-6 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Privacy Policy
          </Link>

          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-brand-blue/10 dark:bg-brand-blue/20 mb-6 shadow-xl shadow-brand-blue/5 animate-in fade-in zoom-in duration-700">
              <Eye className="w-10 h-10 text-brand-blue" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white mb-4 tracking-tight">
              Collected Information Details
            </h1>
            <p className="text-lg text-slate-600 dark:text-slate-400 font-medium max-w-3xl mx-auto">
              A detailed explanation of each type of information we collect and why we collect it
            </p>
          </div>
        </div>

        {/* Data Types Grid */}
        <div className="space-y-8">
          {dataTypes.map((dataType, index) => (
            <div
              key={index}
              className="modern-card p-8 sm:p-10 hover:shadow-2xl transition-all duration-500 group"
            >
              <div className="flex items-start gap-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-blue/10 to-brand-blue/20 dark:from-brand-blue/20 dark:to-brand-blue/30 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform text-2xl">
                  {getIcon(dataType.icon)}
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-4 mb-4">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                      {dataType.title}
                    </h2>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${getNecessityColor(
                        dataType.necessity
                      )}`}
                    >
                      {dataType.necessity}
                    </span>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 mb-6">
                    <div className="flex items-center gap-2 mb-2">
                      <Info className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      <span className="font-semibold text-blue-900 dark:text-blue-100">
                        Purpose of Collection:
                      </span>
                    </div>
                    <p className="text-blue-800 dark:text-blue-200 font-medium">
                      {dataType.purpose}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                      <ChevronRight className="w-5 h-5 text-brand-blue" />
                      Details and Explanation:
                    </h3>
                    <ul className="space-y-3">
                      {dataType.details.map((detail, detailIndex) => (
                        <li
                          key={detailIndex}
                          className="flex items-start gap-3 text-slate-600 dark:text-slate-400 font-medium"
                        >
                          <CheckCircle className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                          <span>{detail}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Security Notice */}
        <div className="mt-12 modern-card p-8 bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 border-green-200 dark:border-green-800">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-100 dark:bg-green-900/40 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-3">
                Our Commitment to Security and Privacy
              </h3>
              <div className="space-y-2 text-slate-600 dark:text-slate-400">
                <p>
                  All collected information is protected with the latest encryption and security technologies. 
                  We do not use your data for commercial purposes or share it with third parties.
                </p>
                <p>
                  You can request deletion of your data or modify privacy settings at any time 
                  through your profile page.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
