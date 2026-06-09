import { motion } from "motion/react";
import { UserProfile } from "../types";
import { 
  TrendingUp, 
  Target, 
  Award, 
  Clock, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle,
  ExternalLink
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from "recharts";

interface DashboardProps {
  profile: UserProfile;
}

export default function Dashboard({ profile }: DashboardProps) {
  // Use real data from profile for charts
  const progressData = [
    { name: "Mon", score: 0 },
    { name: "Tue", score: 0 },
    { name: "Wed", score: 0 },
    { name: "Thu", score: 0 },
    { name: "Fri", score: 0 },
    { name: "Sat", score: 0 },
    { name: "Sun", score: 0 },
  ];

  // Fill in active progress (simplified logic since we don't have historical days in schema)
  const currentDay = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
  progressData.find(d => d.name === currentDay)!.score = (profile.dailyProgress || 0) * 20; // 5 questions = 100%

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
            Hi, {profile.displayName?.split(" ")[0] || "there"} 👋
          </h1>
          <p className="text-slate-500 mt-1">Ready to ace your interview at {profile.targetCompanies[0]}?</p>
        </div>
        <Link 
          to="/mock-interview"
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-indigo-100 transition-all flex items-center justify-center gap-2 group"
        >
          Start Mock Interview
          <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </header>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          icon={<Target className="text-emerald-600" size={24} />}
          label="Interviews Done"
          value={profile.totalInterviews.toString()}
          color="emerald"
        />
        <StatCard 
          icon={<TrendingUp className="text-blue-600" size={24} />}
          label="Average Score"
          value={`${Math.round(profile.averageScore)}%`}
          color="blue"
        />
        <StatCard 
          icon={<Award className="text-amber-600" size={24} />}
          label="Questions Solved"
          value={(profile.solvedQuestions || []).length.toString()}
          color="amber"
          subtitle={`${profile.dailyProgress || 0} solved today`}
        />
        <StatCard 
          icon={<Clock className="text-indigo-600" size={24} />}
          label="Prep Status"
          value={(profile.dailyProgress || 0) >= 5 ? "Goal Met" : "In Progress"}
          color="indigo"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Progress Chart */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-2 bg-white rounded-3xl p-8 border border-slate-100 shadow-sm"
        >
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-bold text-slate-900">Training Intensity</h3>
            <span className="text-sm font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">Real-time stats</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={progressData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#64748b", fontSize: 12 }} dx={-10} unit="%" />
                <Tooltip 
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 10px 15px -3px rgb(0 0 0 / 0.1)" }}
                />
                <Bar dataKey="score" radius={[4, 4, 0, 0]} barSize={40}>
                  {progressData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.score > 0 ? "#4f46e5" : "#e2e8f0"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Skill Gap Summary */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm"
        >
          <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center justify-between">
            Skill Gap Analysis
            <Link to="/skill-gap" className="text-indigo-600 hover:underline text-xs font-bold uppercase tracking-wider">Details</Link>
          </h3>
          <div className="space-y-4">
            {profile.skillsGap?.slice(0, 4).map((gap, i) => (
              <div key={i} className="flex items-center gap-4 p-3 rounded-2xl hover:bg-slate-50 transition-colors">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  gap.priority === "High" ? "bg-red-50 text-red-600" :
                  gap.priority === "Medium" ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
                }`}>
                  <AlertCircle size={20} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-900 truncate">{gap.skill}</p>
                  <p className="text-xs text-slate-500 truncate">{gap.priority} Priority</p>
                </div>
                <ChevronRight size={16} className="text-slate-300" />
              </div>
            ))}
          </div>
          
          <div className="mt-8 pt-6 border-t border-slate-100">
            <h4 className="text-sm font-bold text-slate-900 mb-4 uppercase tracking-wider">Rec. Companies</h4>
            <div className="flex flex-wrap gap-2">
              {(profile.targetCompanies || []).map((c, i) => (
                <span key={i} className="px-3 py-1.5 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold flex items-center gap-1">
                  {c} <ExternalLink size={12} />
                </span>
              ))}
            </div>
          </div>
        </motion.div>
      </div>

      {/* Suggested Questions */}
      <section className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
        <h3 className="text-xl font-bold text-slate-900 mb-6">Personalized Top Questions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <QuestionItem 
            title="Explain DP approach for Knapsack"
            category="Algorithms"
            difficulty="Hard"
          />
          <QuestionItem 
            title="Design a URL shortener"
            category="System Design"
            difficulty="Medium"
          />
          <QuestionItem 
            title="Tell me about a time you failed"
            category="Behavioral"
            difficulty="Easy"
          />
          <QuestionItem 
            title="How do indexes work in SQL?"
            category="DBMS"
            difficulty="Medium"
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({ icon, label, value, color, subtitle }: any) {
  const colors: any = {
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
    indigo: "bg-indigo-50 text-indigo-600",
  };

  return (
    <motion.div 
      whileHover={{ y: -4 }}
      className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-start gap-4"
    >
      <div className={`p-3 rounded-2xl ${colors[color]}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
        {subtitle && <p className="text-xs font-semibold text-emerald-600 mt-0.5">{subtitle}</p>}
      </div>
    </motion.div>
  );
}

function QuestionItem({ title, category, difficulty }: any) {
  return (
    <div className="group flex items-center justify-between p-4 bg-slate-50 hover:bg-white hover:shadow-md hover:border-indigo-100 border border-transparent rounded-2xl transition-all cursor-pointer">
      <div className="flex items-center gap-4">
        <CheckCircle2 className="text-slate-300 group-hover:text-indigo-400" size={20} />
        <div>
          <p className="font-bold text-slate-900">{title}</p>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs font-semibold text-slate-500 uppercase">{category}</span>
            <span className="text-[10px] text-slate-300">•</span>
            <span className={`text-xs font-bold ${
              difficulty === "Hard" ? "text-red-500" :
              difficulty === "Medium" ? "text-amber-500" : "text-emerald-500"
            }`}>{difficulty}</span>
          </div>
        </div>
      </div>
      <ChevronRight size={18} className="text-slate-300 opacity-0 group-hover:opacity-100 transition-opacity" />
    </div>
  );
}
