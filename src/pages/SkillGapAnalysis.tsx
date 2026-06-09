import { useState } from "react";
import { motion } from "motion/react";
import { UserProfile } from "../types";
import { 
  AlertCircle, 
  ExternalLink, 
  BookOpen, 
  ChevronRight, 
  Award, 
  Clock, 
  RefreshCw,
  Loader2,
  Calendar
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { ai, MODELS } from "../lib/gemini";
import { doc, updateDoc, db } from "../firebase";

interface SkillGapAnalysisProps {
  profile: UserProfile;
  setProfile: (profile: UserProfile) => void;
}

export default function SkillGapAnalysis({ profile, setProfile }: SkillGapAnalysisProps) {
  const [duration, setDuration] = useState(profile.preparationDuration || 3);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleUpdateRoadmap = async () => {
    setIsGenerating(true);
    
    const performRegeneration = async (retries = 2): Promise<void> => {
      try {
        const response = await ai.models.generateContent({
          model: MODELS.FLASH,
          contents: `Act as a senior career coach. Create a highly detailed, week-by-week preparation roadmap for a user who wants to become a ${profile.resumeData?.role} and target companies like ${profile.targetCompanies.join(", ")}.
          
          The user has ${duration} months to prepare.
          Current Skills: ${profile.resumeData?.skills.join(", ")}
          Missing Skills Identified: ${profile.skillsGap?.map(s => s.skill).join(", ")}
          
          Structure the roadmap for ${duration} months using clear markdown headers (e.g., Month 1, Week 1-2). 
          Be specific about what topics to master, which projects to build, and when to start mock interviews.`,
        });

        const newRoadmap = response.text;
        const updatedProfile = {
          ...profile,
          roadmap: newRoadmap,
          preparationDuration: duration
        };

        await updateDoc(doc(db, "users", profile.uid), {
          roadmap: newRoadmap,
          preparationDuration: duration
        });

        setProfile(updatedProfile);
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota"))) {
          console.warn("Retrying roadmap regeneration due to rate limit...");
          await new Promise(resolve => setTimeout(resolve, 3000));
          return performRegeneration(retries - 1);
        }
        
        console.error("Roadmap generation failed:", error);
        if (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota")) {
          alert("The AI coach is currently handling many requests or quota limit reached. Please wait a minute before trying to update your roadmap again.");
        } else {
          alert("Failed to regenerate roadmap. Please check your connection and try again.");
        }
      }
    };

    await performRegeneration();
    setIsGenerating(false);
  };

  return (
    <div className="space-y-8 pb-12">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
            < Award className="text-indigo-600" size={32} />
            Skill Gap Analysis
          </h1>
          <p className="text-slate-500 mt-1">Personalized roadmap to reach {profile.targetCompanies.join(", ")}</p>
        </div>

        <div className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-1">Preparation Time</span>
            <div className="flex items-center gap-2 mt-1">
              <Calendar size={18} className="text-indigo-500" />
              <input 
                type="number" 
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value) || 1)}
                min="1"
                max="24"
                className="w-16 bg-slate-50 border-none rounded-lg p-1 text-center font-bold text-slate-900 focus:ring-2 focus:ring-indigo-200"
              />
              <span className="text-sm font-bold text-slate-600">Months</span>
            </div>
          </div>
          <button
            onClick={handleUpdateRoadmap}
            disabled={isGenerating}
            className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-100 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            {isGenerating ? <Loader2 className="animate-spin" size={20} /> : <RefreshCw size={18} />}
            {isGenerating ? "Generating..." : "Update Roadmap"}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-3xl p-8 border border-slate-100 shadow-sm">
            <h3 className="text-xl font-bold text-slate-900 mb-8">Detailed Roadmap</h3>
            <div className="markdown-body prose prose-slate max-w-none">
               <ReactMarkdown>{profile.roadmap || "Generating your roadmap..."}</ReactMarkdown>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <h3 className="text-lg font-bold text-slate-900 px-2 uppercase tracking-wider">Target Skills</h3>
          {profile.skillsGap?.map((gap, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white rounded-3xl p-6 border border-slate-100 shadow-sm relative overflow-hidden"
            >
              <div className={`absolute top-0 right-0 w-12 h-12 -mr-6 -mt-6 rounded-full opacity-10 ${
                gap.priority === "High" ? "bg-red-500" :
                gap.priority === "Medium" ? "bg-amber-500" : "bg-blue-500"
              }`}></div>
              
              <div className="flex items-center gap-3 mb-4">
                <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  gap.priority === "High" ? "bg-red-50 text-red-600" :
                  gap.priority === "Medium" ? "bg-amber-50 text-amber-600" : "bg-blue-50 text-blue-600"
                }`}>
                  {gap.priority} Priority
                </span>
              </div>
              
              <h4 className="text-lg font-bold text-slate-900 mb-2">{gap.skill}</h4>
              <p className="text-sm text-slate-500 mb-6 leading-relaxed">{gap.reason}</p>
              
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-900 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <BookOpen size={14} /> Recommended Resources
                </p>
                {gap.resources.map((res, j) => (
                  <a
                    key={j}
                    href={res.startsWith("http") ? res : `https://www.youtube.com/results?search_query=${encodeURIComponent(res)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors group"
                  >
                    <span className="truncate flex-1 pr-4">{res}</span>
                    <ExternalLink size={14} className="text-slate-400 group-hover:text-indigo-600 shrink-0" />
                  </a>
                ))}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
