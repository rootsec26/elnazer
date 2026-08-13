import { Link } from "react-router-dom";

export function Footer() {
  const message = encodeURIComponent("Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!");
  const whatsappMido = `https://wa.me/201003157008?text=${message}`;
  const whatsappNada = `https://wa.me/201095071752?text=${message}`;

  return (
    <footer id="footer" className="relative bg-[#FAF7F2] border-t-2 border-b-2 border-amber-400/60 py-10 px-6 md:px-12 text-slate-800 overflow-hidden">
      <div className="max-w-7xl mx-auto">
        {/* Decorative corner patterns */}
        <div className="absolute top-0 left-0 w-20 h-20 border-l-2 border-t-2 border-amber-400/30 opacity-50" />
        <div className="absolute top-0 right-0 w-20 h-20 border-r-2 border-t-2 border-amber-400/30 opacity-50" />
        <div className="absolute bottom-0 left-0 w-20 h-20 border-l-2 border-b-2 border-amber-400/30 opacity-50" />
        <div className="absolute bottom-0 right-0 w-20 h-20 border-r-2 border-b-2 border-amber-400/30 opacity-50" />
        
        {/* Ambient warm lighting */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-gradient-to-r from-amber-200/10 via-transparent to-amber-100/10 rounded-full blur-3xl pointer-events-none" />

        {/* Main Grid Layout - 4 Columns */}
        <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 items-start mb-8">
          {/* Column 1: Brand & Intro */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-3xl" aria-hidden="true">📖</span>
              <span className="text-2xl font-serif font-bold text-amber-800">Al-Nazir</span>
            </div>
            <p className="text-xs md:text-sm text-slate-600 leading-relaxed max-w-xs">
              A premium English learning platform for secondary school students. Master grammar, literature, and communication skills with expert-curated content.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 mb-3">Quick Links</h3>
            <ul className="space-y-2">
              <li>
                <Link
                  to="/"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 font-medium hover:text-amber-700 transition-colors group"
                >
                  <span className="text-amber-600" aria-hidden="true">●</span>
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/news"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 font-medium hover:text-amber-700 transition-colors group"
                >
                  <span className="text-amber-600" aria-hidden="true">●</span>
                  <span>News</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/subjects"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 font-medium hover:text-amber-700 transition-colors group"
                >
                  <span className="text-amber-600" aria-hidden="true">●</span>
                  <span>Subjects</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/quizzes"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 font-medium hover:text-amber-700 transition-colors group"
                >
                  <span className="text-amber-600" aria-hidden="true">●</span>
                  <span>Quizzes</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="flex items-center gap-2 text-xs md:text-sm text-slate-700 font-medium hover:text-amber-700 transition-colors group"
                >
                  <span className="text-amber-600" aria-hidden="true">●</span>
                  <span>Privacy Policy</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Support & Help */}
          <div className="relative z-10">
            <h3 className="text-base font-serif font-bold text-amber-800 mb-1">Support & Help</h3>
            <p className="text-xs text-slate-600 mb-4">Have a question or encountered an issue?</p>
            <div className="space-y-2.5">
              {/* Mr. Mido Button */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <a
                  href={whatsappMido}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact Mr. Mido on WhatsApp"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span>WhatsApp Mr. Mido</span>
                </a>
              </div>
              {/* Mrs. Nada Button */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-1.5">
                <a
                  href={whatsappNada}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Contact Mrs. Nada on WhatsApp"
                  className="inline-flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#1da851] text-white text-xs font-bold px-4 py-2.5 rounded-xl shadow-md shadow-emerald-500/20 cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                  </svg>
                  <span>WhatsApp Mrs. Nada</span>
                </a>
              </div>
            </div>
          </div>

          {/* Column 4: Developed By */}
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 mb-3">Developed By</h3>
            <div className="space-y-1">
              <p className="text-xs md:text-sm font-semibold text-slate-800">
                Developed by <span className="font-bold text-slate-950">Ashraf Omar</span>,
              </p>
              <p className="text-xs text-slate-600 font-medium">AI Student</p>
            </div>
          </div>
        </div>

        {/* Bottom Copyright */}
        <div className="relative border-t border-amber-300/40 pt-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-slate-600 font-medium">
            © {new Date().getFullYear()} Al-Nazir English Platform - All Rights Reserved
          </p>
        </div>
      </div>
    </footer>
  );
}