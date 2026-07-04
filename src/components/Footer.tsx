import { Link } from "react-router-dom";
import {
  BookOpen,
  Newspaper,
  LayoutDashboard,
  MessageSquare,
  Shield,
} from "lucide-react";

export function Footer() {
  const phoneNumber = "1003157008";
  const message = encodeURIComponent("Hello! I'm interested in learning more about your English courses and available programs. Can you please provide me with more details about the courses, schedules, and fees? Thank you!");
  const whatsappUrl = `https://wa.me/${phoneNumber}?text=${message}`;

  return (
    <footer className="bg-[#050505] border-t border-white/[0.05] pt-8 pb-6 mt-auto">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-8">
          {/* Brand Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img
                src="/alnazer_logo.png.jpeg"
                alt="Al-Nazer English Platform"
                className="w-10 h-10 object-contain"
              />
              <span className="text-lg font-bold text-white">
                Al-Nazer
              </span>
            </div>
            <p className="text-gray-400 text-sm leading-relaxed max-w-xs">
              A premium English learning platform for secondary school students. Master grammar, literature, and communication skills with expert-curated content.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="text-white font-bold mb-4 text-lg">
              Quick Links
            </h3>
            <ul className="space-y-3">
              <li>
                <Link
                  to="/"
                  className="text-gray-400 hover:text-brand-gold transition-colors flex items-center gap-2 text-sm font-medium group"
                >
                  <LayoutDashboard className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/news"
                  className="text-gray-400 hover:text-brand-gold transition-colors flex items-center gap-2 text-sm font-medium group"
                >
                  <Newspaper className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span>News</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/subjects"
                  className="text-gray-400 hover:text-brand-gold transition-colors flex items-center gap-2 text-sm font-medium group"
                >
                  <BookOpen className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span>Subjects</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/quizzes"
                  className="text-gray-400 hover:text-brand-gold transition-colors flex items-center gap-2 text-sm font-medium group"
                >
                  <MessageSquare className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span>Quizzes</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/privacy"
                  className="text-gray-400 hover:text-brand-gold transition-colors flex items-center gap-2 text-sm font-medium group"
                >
                  <Shield className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                  <span>Privacy Policy</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Support Section */}
          <div>
            <h3 className="text-white font-bold mb-4 text-lg">
              Support & Help
            </h3>
            <div className="space-y-3">
              <p className="text-gray-400 text-sm">
                Have a question or encountered an issue?
              </p>
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-3">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-2xl transition-all duration-300 font-bold text-sm shadow-lg shadow-black/30 group hover:shadow-[0_0_25px_rgba(37,211,102,0.4)] hover:scale-[1.02]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 19 19"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="transition-transform group-hover:scale-110"
                    >
                      <path
                        d="M15.255 3.713a8 8 0 0 0-5.684-2.36c-4.433 0-8.043 3.603-8.043 8.036 0 1.394.364 2.771 1.045 3.974l-1.164 4.26 4.354-1.14a8.06 8.06 0 0 0 3.8.957c4.434 0 8.044-3.61 8.044-8.043 0-2.145-.84-4.172-2.352-5.692zM4.283 13.11c-.76-.863-1.18-2.312-1.18-3.72a6.467 6.467 0 0 1 6.46-6.46 6.42 6.42 0 0 1 4.568 1.891 6.42 6.42 0 0 1 1.892 4.568 6.467 6.467 0 0 1-6.46 6.46c-1.258 0-2.596-.404-3.562-1.06l-2.343.609z"
                        fill="currentColor"
                      ></path>
                      <path
                        d="M11.748 10.434c.182.064 1.148.539 1.346.641.198.103.333.15.38.23.048.08.048.475-.119.934s-.95.879-1.33.934c-.34.048-.768.072-1.242-.079a12 12 0 0 1-1.125-.412c-1.979-.854-3.27-2.842-3.364-2.976-.103-.143-.8-1.069-.8-2.035s.507-1.448.689-1.646a.72.72 0 0 1 .522-.246h.38c.12 0 .285-.047.444.34.166.396.562 1.362.61 1.465a.38.38 0 0 1 .015.349c-.063.134-.095.213-.198.324a8 8 0 0 1-.293.348c-.095.095-.198.206-.087.404.119.198.507.84 1.093 1.362.752.673 1.385.879 1.583.974s.309.079.428-.048c.118-.135.49-.578.625-.776s.261-.166.443-.095z"
                        fill="currentColor"
                      ></path>
                    </svg>
                    <span>Contact Us</span>
                  </a>
                  <span className="font-[cursive] text-sm font-normal text-gray-300 opacity-50 select-none">
                    mr.mido
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <a
                    href={`https://wa.me/201095071752?text=${message}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-white rounded-2xl transition-all duration-300 font-bold text-sm shadow-lg shadow-black/30 group hover:shadow-[0_0_25px_rgba(37,211,102,0.4)] hover:scale-[1.02]"
                  >
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 19 19"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      className="transition-transform group-hover:scale-110"
                    >
                      <path
                        d="M15.255 3.713a8 8 0 0 0-5.684-2.36c-4.433 0-8.043 3.603-8.043 8.036 0 1.394.364 2.771 1.045 3.974l-1.164 4.26 4.354-1.14a8.06 8.06 0 0 0 3.8.957c4.434 0 8.044-3.61 8.044-8.043 0-2.145-.84-4.172-2.352-5.692zM4.283 13.11c-.76-.863-1.18-2.312-1.18-3.72a6.467 6.467 0 0 1 6.46-6.46 6.42 6.42 0 0 1 4.568 1.891 6.42 6.42 0 0 1 1.892 4.568 6.467 6.467 0 0 1-6.46 6.46c-1.258 0-2.596-.404-3.562-1.06l-2.343.609z"
                        fill="currentColor"
                      ></path>
                      <path
                        d="M11.748 10.434c.182.064 1.148.539 1.346.641.198.103.333.15.38.23.048.08.048.475-.119.934s-.95.879-1.33.934c-.34.048-.768.072-1.242-.079a12 12 0 0 1-1.125-.412c-1.979-.854-3.27-2.842-3.364-2.976-.103-.143-.8-1.069-.8-2.035s.507-1.448.689-1.646a.72.72 0 0 1 .522-.246h.38c.12 0 .285-.047.444.34.166.396.562 1.362.61 1.465a.38.38 0 0 1 .015.349c-.063.134-.095.213-.198.324a8 8 0 0 1-.293.348c-.095.095-.198.206-.087.404.119.198.507.84 1.093 1.362.752.673 1.385.879 1.583.974s.309.079.428-.048c.118-.135.49-.578.625-.776s.261-.166.443-.095z"
                        fill="currentColor"
                      ></path>
                    </svg>
                    <span>Contact Us</span>
                  </a>
                  <span className="font-[cursive] text-sm font-normal text-gray-300 opacity-50 select-none">
                    mrs.nada
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Developer Section */}
          <div>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-brand-gold/20 to-brand-blue/20 flex items-center justify-center border border-brand-gold/30 shadow-lg shadow-brand-gold/10">
                  <span className="text-brand-gold font-bold text-sm">AO</span>
                </div>
                <div>
                  <h4 className="text-white font-bold text-sm">
                    Ashraf Omar
                  </h4>
                  <p className="text-brand-gold/80 text-xs font-medium">
                    AI Student
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-gray-800 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-gray-400 text-xs font-medium">
            © {new Date().getFullYear()} Al-Nazer English Platform - All Rights Reserved
          </p>
          <p className="text-xs font-medium text-gray-400">
            Made with 💛 by Ashraf Omar
          </p>
        </div>
      </div>
    </footer>
  );
}
