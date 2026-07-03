import { useState } from "react";
import { User, Mail, Shield, Edit3, Save, X, RefreshCw, Calendar, Clock, Award, Settings, Bell, ArrowLeft, Crown, Star, Zap, Lock } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { NotificationSettings } from "../components/NotificationManager";
import { AdminProfileImage } from "../components/AdminProfileImage";

interface ProfilePageProps {
  onNavigate: (page: string) => void;
}

function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, displayName, isAdmin, isAdminLoading, adminRole, updateDisplayName, refreshAdminStatus } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState(displayName || "");
  const [isSaving, setIsSaving] = useState(false);

  // Note: Admin status is now cached and doesn't need refresh on every visit

  const handleSaveDisplayName = async () => {
    if (!newDisplayName.trim() || newDisplayName.trim() === displayName) {
      setIsEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      await updateDisplayName(newDisplayName.trim());
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating display name:", error);
      alert("An error occurred while updating the display name");
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setNewDisplayName(displayName || "");
    setIsEditing(false);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center px-4">
        <div className="text-center">
          <User className="w-16 h-16 text-gray-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
            Please Sign In First
          </h1>
          <p className="text-gray-600 dark:text-gray-300 mb-6">
            Please sign in to view your profile
          </p>
          <button
            onClick={() => onNavigate("login")}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  const getRoleIcon = () => {
    if (!isAdmin) return <User className="w-4 h-4" />;
    if (adminRole === "super_admin") return <Crown className="w-4 h-4" />;
    if (adminRole === "doctor") return <Award className="w-4 h-4" />;
    return <Star className="w-4 h-4" />;
  };

  const getRoleBadge = () => {
    if (!isAdmin) return null;
    const badges = {
      super_admin: { bg: "bg-purple-500", border: "border-purple-400", text: "SUPER ADMIN", icon: Crown },
      doctor: { bg: "bg-brand-gold", border: "border-yellow-400", text: "DOCTOR ADMIN", icon: Award },
      admin: { bg: "bg-brand-blue", border: "border-blue-400", text: "ADMIN", icon: Star }
    };
    const badge = badges[adminRole as keyof typeof badges] || badges.admin;
    const Icon = badge.icon;
    
    return (
      <div className={`inline-flex items-center gap-2 px-4 py-1.5 ${badge.bg} border ${badge.border} rounded-full shadow-lg shadow-black/20`}>
        <Icon className="w-3.5 h-3.5 text-white" />
        <span className="text-white text-xs font-bold tracking-wider">{badge.text}</span>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Page Title */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-gold to-brand-gold-bright flex items-center justify-center shadow-lg shadow-brand-gold/20">
          <User className="w-5 h-5 text-black" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-white">My Profile</h1>
          <p className="text-brand-gray text-sm">Manage your account settings</p>
        </div>
      </div>

      {/* Main Profile Card */}
      <div className="relative rounded-2xl overflow-hidden bg-gradient-to-br from-[#111111] to-[#0a0a0a] border border-gray-800">
        {/* Background Effects */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-brand-gold/5 rounded-full -mr-48 -mt-48 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-brand-blue/5 rounded-full -ml-32 -mb-32 blur-3xl" />
        
        <div className="relative z-10 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Profile Image */}
            <div className="relative">
              <div className="absolute -inset-1 bg-gradient-to-br from-brand-gold via-brand-gold-bright to-brand-gold rounded-full blur opacity-40 animate-pulse" />
              <AdminProfileImage
                size="2xl"
                className="relative w-24 h-24 bg-[#111111] border-2 border-brand-gold/50"
                editable={false}
              />
            </div>
            
            {/* User Info */}
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row items-center gap-3 mb-2">
                <h2 className="text-2xl sm:text-3xl font-bold text-white">{displayName}</h2>
                {getRoleBadge()}
              </div>
              
              <div className="flex items-center justify-center sm:justify-start gap-4 text-sm">
                <span className="flex items-center gap-1.5 text-brand-gray">
                  {getRoleIcon()}
                  {isAdmin
                    ? adminRole === "super_admin"
                      ? "Super Admin"
                      : adminRole === "doctor"
                        ? "Doctor Admin"
                        : adminRole === "admin"
                          ? "Assistant Admin"
                          : "Student"
                    : "Student"}
                </span>
                <span className="text-gray-600">|</span>
                <button 
                  onClick={() => refreshAdminStatus()}
                  disabled={isAdminLoading}
                  className="flex items-center gap-1.5 text-brand-gold hover:text-brand-gold-bright transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAdminLoading ? "animate-spin" : ""}`} />
                  <span>Refresh Status</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Info Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Display Name Card */}
        <div className="group p-5 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-gold/50 transition-all duration-300">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-brand-blue/10 border border-brand-blue/20 flex items-center justify-center">
                <User className="w-5 h-5 text-brand-blue" />
              </div>
              <span className="text-xs font-bold text-brand-gray uppercase tracking-wider">Display Name</span>
            </div>
            {!isEditing && (
              <button
                onClick={() => setIsEditing(true)}
                className="p-2 text-brand-gold hover:bg-brand-gold/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            )}
          </div>
          
          {isEditing ? (
            <div className="space-y-3">
              <input
                type="text"
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                className="w-full px-4 py-2.5 bg-[#0a0a0a] border border-gray-700 rounded-lg text-white focus:ring-2 focus:ring-brand-gold focus:border-transparent outline-none transition-all"
                placeholder="Enter your display name"
                maxLength={50}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveDisplayName}
                  disabled={isSaving}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-gold text-black font-semibold rounded-lg hover:bg-brand-gold-bright transition-all disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  Save
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="px-4 py-2 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-all"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xl font-bold text-white">{displayName || "Not set"}</p>
          )}
        </div>

        {/* Email Card */}
        <div className="p-5 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-gold/30 transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-brand-gold/10 border border-brand-gold/20 flex items-center justify-center">
              <Mail className="w-5 h-5 text-brand-gold" />
            </div>
            <span className="text-xs font-bold text-brand-gray uppercase tracking-wider">Email Address</span>
          </div>
          <p className="text-lg font-semibold text-white truncate">{user.email}</p>
        </div>

        {/* Registration Date Card */}
        <div className="p-5 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-blue/30 transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
              <Calendar className="w-5 h-5 text-purple-400" />
            </div>
            <span className="text-xs font-bold text-brand-gray uppercase tracking-wider">Member Since</span>
          </div>
          <p className="text-lg font-semibold text-white">
            {user.created_at
              ? new Date(user.created_at).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })
              : "Not available"}
          </p>
        </div>

        {/* Last Sign In Card */}
        <div className="p-5 rounded-xl bg-[#111111] border border-gray-800 hover:border-brand-blue/30 transition-all duration-300">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
              <Clock className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-xs font-bold text-brand-gray uppercase tracking-wider">Last Sign In</span>
          </div>
          <p className="text-lg font-semibold text-white">
            {user.last_sign_in_at
              ? new Date(user.last_sign_in_at).toLocaleDateString("en-US", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "Not available"}
          </p>
        </div>
      </div>

      {/* Notification Settings Card */}
      <div className="rounded-xl bg-[#111111] border border-gray-800 overflow-hidden">
        <div className="p-4 border-b border-gray-800 bg-gradient-to-r from-[#111111] to-[#0a0a0a]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-rose-500/10 border border-rose-500/20 flex items-center justify-center">
              <Bell className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Notification Settings</h3>
              <p className="text-brand-gray text-sm">Manage your notification preferences</p>
            </div>
          </div>
        </div>
        <div className="p-5">
          <NotificationSettings />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => onNavigate("home")}
          className="flex items-center gap-2 px-6 py-3 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright shadow-lg shadow-brand-gold/20 transition-all duration-300"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>
        
        {isAdmin && (
          <button
            onClick={() => onNavigate("admin")}
            className="flex items-center gap-2 px-6 py-3 bg-brand-blue text-white font-bold rounded-xl hover:bg-brand-blue-bright shadow-lg shadow-brand-blue/20 transition-all duration-300"
          >
            <Zap className="w-4 h-4" />
            Admin Panel
          </button>
        )}
        
        <button
          onClick={() => setIsEditing(true)}
          className="flex items-center gap-2 px-6 py-3 bg-[#111111] border border-gray-700 text-white font-bold rounded-xl hover:border-brand-gold/50 hover:bg-[#1a1a1a] transition-all duration-300"
        >
          <Settings className="w-4 h-4" />
          Edit Profile
        </button>
      </div>
    </div>
  );
}

export default ProfilePage;
