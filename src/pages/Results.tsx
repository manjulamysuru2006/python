import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { doc, getDoc, db } from "../firebase";
import { InterviewSession } from "../types";
import { motion } from "motion/react";
import { 
  Award, 
  ChevronLeft, 
  Linkedin, 
  Share2, 
  CheckCircle2, 
  Target, 
  MessageSquare,
  TrendingUp,
  ArrowRight,
  TrendingDown,
  AlertCircle
} from "lucide-react";
import confetti from "canvas-confetti";
import type { User } from "firebase/auth";

export default function Results({ user }: { user: User }) {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSession = async () => {
      if (!id) return;
      const snap = await getDoc(doc(db, "interviews", id));
      if (snap.exists()) {
        const data = snap.data() as InterviewSession;
        setSession(data);
        if (data.score > 70) {
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ["#4f46e5", "#10b981", "#fbbf24"]
          });
        }
      }
      setLoading(false);
    };
    fetchSession();
  }, [id]);

  if (loading) return <div className="flex items-center justify-center h-[50vh]"><p className="animate-pulse font-bold text-slate-400">Loading analysis...</p></div>;
  if (!session) return <div>Session not found</div>;

  const handleShare = () => {
    const text = `I just completed a mock interview for ${session.role} and scored ${session.score}%! 🚀 #CareerGrowth #InterviewPrep`;
    const url = `https://www.linkedin.com/sharing/share-offsite/?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <Link to="/dashboard" className="inline-flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold transition-all group">
        <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" /> Back to Dashboard
      </Link>

      <div className="bg-white rounded-[40px] p-8 md:p-12 border border-slate-100 shadow-2xl shadow-indigo-100 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-50 rounded-full -mr-32 -mt-32 -z-10"></div>
        
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mb-12">
          <div>
            <span className="px-4 py-1.5 bg-indigo-50 text-indigo-700 rounded-full text-xs font-bold uppercase tracking-widest border border-indigo-100">
              Mock Interview Scorecard
            </span>
            <h1 className="text-4xl font-bold text-slate-900 mt-4 tracking-tight">Well done, {user.displayName?.split(" ")[0]}!</h1>
            <p className="text-slate-500 mt-2">Evaluation for <span className="text-indigo-600 font-bold">{session.role}</span> at {session.company}</p>
          </div>

          <div className="relative">
            <svg className="w-32 h-32 transform -rotate-90">
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                className="text-slate-100"
              />
              <circle
                cx="64"
                cy="64"
                r="58"
                stroke="currentColor"
                strokeWidth="10"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 58}
                strokeDashoffset={2 * Math.PI * 58 * (1 - session.score / 100)}
                className="text-indigo-600 transition-all duration-1000 ease-out"
                strokeLinecap="round"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-black text-slate-900">{session.score}</span>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Score</span>
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <ScoreItem label="Technical" score={session.breakdown.technical} color="blue" />
          <ScoreItem label="Communication" score={session.breakdown.communication} color="emerald" />
          <ScoreItem label="Confidence" score={session.breakdown.confidence} color="amber" />
        </div>

        {session.malpractice?.isDetected && (
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="mb-8 p-6 bg-red-50 border border-red-100 rounded-3xl flex items-start gap-4"
          >
            <AlertCircle className="text-red-600 shrink-0" size={24} />
            <div>
              <h4 className="font-bold text-red-900 mb-1 leading-none">Integrity Violation Detected</h4>
              <p className="text-xs text-red-600 mb-4 font-bold uppercase tracking-wider">Academic Malpractice Score Impact: -{session.malpractice.scoreImpact} pts</p>
              <div className="space-y-2">
                {session.malpractice.reasons.map((reason, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-sm text-red-700 bg-white/50 px-3 py-1.5 rounded-xl border border-red-100">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400"></span>
                    {reason}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        <div className="bg-slate-50 rounded-3xl p-8 border border-slate-100">
           <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-white rounded-xl shadow-sm text-indigo-600">
                <MessageSquare size={24} />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Expert Feedback</h3>
           </div>
           <p className="text-slate-700 leading-relaxed text-lg italic whitespace-pre-wrap">"{session.feedback}"</p>
        </div>

        <div className="mt-12 flex flex-col sm:flex-row gap-4">
          <button 
            onClick={handleShare}
            className="flex-1 py-4 bg-[#0077b5] hover:bg-[#006097] text-white font-bold rounded-2xl flex items-center justify-center gap-3 transition-all shadow-lg shadow-blue-100"
          >
            <Linkedin size={24} /> Share on LinkedIn
          </button>
          <button 
            className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl flex items-center justify-center gap-3 transition-all"
          >
            <Share2 size={24} /> Copy link
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <CheckCircle2 className="text-emerald-500" /> Career Recommendation
          </h3>
          <div className="space-y-4">
            <p className="text-slate-600 text-sm">
              Based on your current technical score, you are ready for interviews at Mid-tier tech firms. Focus on System Design to reach Top-tier companies like Amazon.
            </p>
            <div className="bg-emerald-50 p-4 rounded-2xl flex items-center justify-between border border-emerald-100">
              <div>
                <p className="text-xs font-bold text-emerald-800 uppercase">Hiring Now</p>
                <p className="text-sm font-bold text-emerald-900">Infosys, Wipro, TCS</p>
              </div>
              <Link to="/interview-prep" className="text-emerald-600">
                <ArrowRight size={20} />
              </Link>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
            <TrendingUp className="text-indigo-500" /> Next Improvement
          </h3>
          <div className="space-y-4">
            <p className="text-slate-600 text-sm">
              Your technical correctness is high, but communication during problem-solving could be clearer. Try "Thinking Out Loud" exercises.
            </p>
            <button className="w-full py-3 bg-indigo-50 text-indigo-700 font-bold rounded-xl text-sm hover:bg-indigo-100 transition-colors">
              Schedule Practice Session
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

function ScoreItem({ label, score, color }: any) {
  const colors: any = {
    blue: "bg-blue-600",
    emerald: "bg-emerald-600",
    amber: "bg-amber-600",
  };

  return (
    <div className="bg-slate-50 px-6 py-5 rounded-3xl border border-slate-100">
      <div className="flex justify-between items-center mb-4">
        <span className="text-sm font-bold text-slate-500 uppercase tracking-wider">{label}</span>
        <span className="text-xl font-black text-slate-900">{score}%</span>
      </div>
      <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 1, ease: "easeOut" }}
          className={`h-full ${colors[color]} rounded-full`}
        ></motion.div>
      </div>
    </div>
  );
}
