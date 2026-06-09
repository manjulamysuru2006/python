import { Link, useNavigate } from "react-router-dom";
import type { User } from "firebase/auth";
import { auth } from "../firebase";
import { UserProfile } from "../types";
import { LogOut, Home, BookOpen, User as UserIcon, MessageSquare, Award } from "lucide-react";

interface NavbarProps {
  user: User;
  profile: UserProfile | null;
}

export default function Navbar({ user, profile }: NavbarProps) {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await auth.signOut();
    navigate("/login");
  };

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          <div className="flex items-center">
            <Link to="/dashboard" className="flex items-center gap-2">
              <div className="bg-indigo-600 p-1.5 rounded-lg text-white">
                < Award size={24} />
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-900">InterviewAI</span>
            </Link>
            
            <div className="hidden sm:ml-8 sm:flex sm:space-x-4">
              <Link to="/dashboard" className="inline-flex items-center px-3 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors">
                <Home size={18} className="mr-1.5" /> Dashboard
              </Link>
              <Link to="/interview-prep" className="inline-flex items-center px-3 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors">
                <BookOpen size={18} className="mr-1.5" /> Prep
              </Link>
              <Link to="/skill-gap" className="inline-flex items-center px-3 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors">
                <Award size={18} className="mr-1.5" /> Skill Gap
              </Link>
              <Link to="/mock-interview" className="inline-flex items-center px-3 py-2 text-sm font-medium text-slate-600 hover:text-indigo-600 transition-colors">
                <MessageSquare size={18} className="mr-1.5" /> Mock Interview
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end mr-2">
              <span className="text-sm font-semibold text-slate-900">{profile?.displayName || user.email}</span>
              <span className="text-xs text-slate-500 capitalize">{profile?.resumeData?.experienceLevel || "Guest"}</span>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
            <div className="h-8 w-8 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold border border-indigo-200">
              <UserIcon size={18} />
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
