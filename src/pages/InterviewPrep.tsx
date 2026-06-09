import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { UserProfile } from "../types";
import { Search, Filter, Play, CheckCircle2, Bookmark, Clock, Award, BookOpen } from "lucide-react";
import PracticeArea from "../components/PracticeArea";

interface InterviewPrepProps {
  profile: UserProfile;
}

const CATEGORIES = ["All", "DSA", "Theory", "OS", "DBMS", "Computer Networks", "Behavioral"];

export default function InterviewPrep({ profile }: InterviewPrepProps) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedQuestion, setSelectedQuestion] = useState<any>(null);

  const QUESTIONS = [
    { id: "1", title: "Reverse a Linked List", category: "DSA", type: "coding", difficulty: "Easy", company: "Amazon" },
    { id: "2", title: "Design Instagram Feed", category: "System Design", type: "coding", difficulty: "Hard", company: "Meta" },
    { id: "3", title: "Explain acid properties in DBMS", category: "Theory", type: "theory", difficulty: "Medium", company: "Oracle" },
    { id: "4", title: "What are semaphores in OS?", category: "Theory", type: "theory", difficulty: "Medium", company: "Microsoft" },
    { id: "5", title: "Find the missing number in array", category: "DSA", type: "coding", difficulty: "Easy", company: "Google" },
    { id: "6", title: "Process vs Thread", category: "Theory", type: "theory", difficulty: "Easy", company: "Apple" },
    { id: "7", title: "TCP vs UDP", category: "Theory", type: "theory", difficulty: "Medium", company: "Cisco" },
    { id: "8", title: "Tell me about a time you failed", category: "Behavioral", type: "theory", difficulty: "Medium", company: "Google" },
  ];

  const filteredQuestions = QUESTIONS.filter(q => 
    (activeCategory === "All" || q.category === activeCategory) &&
    (q.title.toLowerCase().includes(searchQuery.toLowerCase()) || q.company.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (selectedQuestion) {
    return (
      <PracticeArea 
        question={selectedQuestion} 
        profile={profile} 
        onBack={() => setSelectedQuestion(null)} 
      />
    );
  }

  return (
    <div className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Interview Preparation</h1>
          <p className="text-slate-500 mt-1">Master the questions targeted for {profile.targetCompanies[0]}</p>
        </div>
        
        <div className="flex bg-white p-2 rounded-2xl border border-slate-100 shadow-sm w-full md:w-96">
          <Search className="text-slate-400 mt-2.5 ml-2" size={20} />
          <input 
            type="text" 
            placeholder="Search questions or companies..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-3 py-2 bg-transparent outline-none text-slate-900"
          />
        </div>
      </header>

      {/* Categories */}
      <div className="flex overflow-x-auto pb-2 gap-3 no-scrollbar">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-6 py-2.5 rounded-xl font-bold text-sm whitespace-nowrap transition-all ${
              activeCategory === cat 
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-100" 
                : "bg-white text-slate-600 border border-slate-100 hover:border-indigo-200"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Main List */}
        <div className="lg:col-span-3 space-y-4">
          {filteredQuestions.map((q, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md hover:border-indigo-100 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 group cursor-pointer"
            >
              <div className="flex gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                   q.category === "Algorithms" ? "bg-blue-50 text-blue-600" :
                   q.category === "System Design" ? "bg-amber-50 text-amber-600" :
                   q.category === "Behavioral" ? "bg-indigo-50 text-indigo-600" : "bg-slate-50 text-slate-600"
                }`}>
                  <BookOpen size={24} />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">{q.title}</h4>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">{q.category}</span>
                    <div className="flex items-center gap-1.5 px-2 py-0.5 bg-slate-100 rounded text-xs font-bold text-slate-600">
                      <Award size={12} /> {q.company}
                    </div>
                    <span className={`text-xs font-bold ${
                      q.difficulty === "Hard" ? "text-red-500" :
                      q.difficulty === "Medium" ? "text-amber-500" : "text-emerald-500"
                    }`}>{q.difficulty}</span>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-3 self-end sm:self-center">
                <button className="p-2.5 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-indigo-600 transition-all">
                  <Bookmark size={20} />
                </button>
                <button 
                  onClick={() => setSelectedQuestion(q)}
                  className="px-5 py-2.5 bg-slate-900 text-white font-bold rounded-xl text-sm flex items-center gap-2 hover:bg-indigo-600 transition-all"
                >
                  <Play size={16} /> Practice
                </button>
              </div>
            </motion.div>
          ))}
          
          {filteredQuestions.length === 0 && (
            <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-200">
              <Search className="mx-auto text-slate-300 mb-4" size={48} />
              <p className="text-slate-500 font-bold">No questions found matching your search</p>
              <button 
                onClick={() => {setSearchQuery(""); setActiveCategory("All");}}
                className="text-indigo-600 font-bold mt-2 hover:underline"
              >
                Clear all filters
              </button>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl shadow-slate-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-bold">Daily Goal</h3>
              <Clock size={20} className="text-indigo-400" />
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">Solved today</span>
                <span className="font-bold">{profile.dailyProgress || 0} / 5</span>
              </div>
              <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-500 rounded-full transition-all duration-1000 shadow-lg shadow-indigo-500/50"
                  style={{ width: `${Math.min(((profile.dailyProgress || 0) / 5) * 100, 100)}%` }}
                ></div>
              </div>
              {(profile.dailyProgress || 0) >= 5 ? (
                <p className="text-xs text-emerald-400 font-bold flex items-center gap-1 mt-2">
                   <Award size={14} /> Daily goal achieved!
                </p>
              ) : (
                <p className="text-xs text-slate-400 italic">"Consistency is key. {5 - (profile.dailyProgress || 0)} more to reach your daily goal!"</p>
              )}
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm">
            <h3 className="font-bold text-slate-900 mb-4 tracking-tight uppercase text-xs">Achievement</h3>
            <div className="flex gap-4 p-3 bg-amber-50 rounded-2xl border border-amber-100">
              <div className="bg-amber-400 p-2 rounded-xl text-white">
                <Award size={20} />
              </div>
              <div>
                <p className="text-xs font-bold text-amber-800 uppercase tracking-tight">Badge Unlocked</p>
                <p className="text-sm font-bold text-amber-900">Algo Master Level 1</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
