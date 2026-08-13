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
          <div>
            <h3 className="text-base font-serif font-bold text-amber-800 mb-1">Support & Help</h3>
            <p className="text-xs text-slate-600 mb-4">Have a question or encountered an issue?</p>
            <div className="space-y-2.5">
              {/* Mr. Mido Button */}
              <div className="flex items-center gap-3">
                <a
                  href={whatsappMido}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 hover:from-emerald-900 hover:to-teal-900 text-amber-200 border border-amber-500/40 text-xs font-semibold px-4 py-2 rounded-full shadow-md hover:shadow-lg cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <span className="text-emerald-400" aria-hidden="true">💬</span>
                  <span>Contact Us</span>
                </a>
                <span className="text-xs font-serif italic text-slate-700">Mr. Mido</span>
              </div>
              {/* Mrs. Nada Button */}
              <div className="flex items-center gap-3">
                <a
                  href={whatsappNada}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-950 hover:from-emerald-900 hover:to-teal-900 text-amber-200 border border-amber-500/40 text-xs font-semibold px-4 py-2 rounded-full shadow-md hover:shadow-lg cursor-pointer transition-all duration-200 hover:scale-105"
                >
                  <span className="text-emerald-400" aria-hidden="true">💬</span>
                  <span>Contact Us</span>
                </a>
                <span className="text-xs font-serif italic text-slate-700">Mrs. Nada</span>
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