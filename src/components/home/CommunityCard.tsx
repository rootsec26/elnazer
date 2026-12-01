import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BadgeCheck, MessagesSquare, Users } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { useLanguage } from "../../contexts/LanguageContext";
import { fadeUp, popIn } from "../../lib/animations";
import { COMMUNITY_GROUP_SLUG, communityGroupDescription, communityGroupName } from "../../lib/community";
import { getCommunityGroupInfo } from "../../lib/communityApi";

interface CommunityCardProps {
  onNavigate: (page: string, id?: string) => void;
}

export function CommunityCard({ onNavigate }: CommunityCardProps) {
  const { user, username } = useAuth();
  const { language, t } = useLanguage();
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [groupName, setGroupName] = useState<string>(language === "ar" ? "الناظر" : "Al-Nazir");
  const [groupDesc, setGroupDesc] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    getCommunityGroupInfo(COMMUNITY_GROUP_SLUG)
      .then((res) => {
        if (cancelled || !res?.group) return;
        setMemberCount(res.member_count ?? res.group.member_count ?? null);
        setGroupName(communityGroupName(res.group, language));
        setGroupDesc(communityGroupDescription(res.group, language));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, language]);

  if (!user) return null;

  return (
    <motion.button
      type="button"
      variants={fadeUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.99 }}
      onClick={() => onNavigate("community")}
      className="group relative w-full overflow-hidden rounded-[28px] border border-sky-200/70 bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-700 p-6 text-start text-white shadow-[0_24px_60px_rgba(37,99,235,0.35)] transition-shadow hover:shadow-[0_28px_70px_rgba(37,99,235,0.45)] dark:border-sky-400/20 dark:shadow-[0_24px_60px_rgba(2,132,199,0.25)] sm:p-8"
    >
      {/* Decorative glow */}
      <div className="pointer-events-none absolute -top-16 -end-10 h-48 w-48 rounded-full bg-white/10 blur-3xl" aria-hidden />
      <div className="pointer-events-none absolute -bottom-20 start-1/3 h-40 w-40 rounded-full bg-cyan-300/20 blur-3xl" aria-hidden />

      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <motion.div
            variants={popIn}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-white/15 ring-1 ring-white/25 backdrop-blur"
          >
            <MessagesSquare className="h-7 w-7 text-white" />
          </motion.div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">{t("community.homeTitle")}</h3>
              <BadgeCheck className="h-5 w-5 text-sky-200" aria-label={t("community.verifiedBadge")} />
            </div>
            <p className="mt-1 max-w-xl text-sm leading-relaxed text-sky-50/90">
              {groupDesc || t("community.homeDesc")}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold ring-1 ring-white/20">
                <Users className="h-3.5 w-3.5" />
                {groupName}
                {memberCount !== null ? ` · ${memberCount} ${t("community.members")}` : ""}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold ring-1 ring-white/15" dir="ltr">
                {t("community.yourHandle")}: {username ? `@${username}` : "—"}
              </span>
            </div>
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-2 self-start rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-blue-700 shadow-lg transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1 sm:self-center">
          {t("community.openGroup")}
          <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
        </span>
      </div>
    </motion.button>
  );
}
