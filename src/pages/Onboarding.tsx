import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { doc, updateDoc, db } from "../firebase";
import { UserProfile, ResumeData, SkillGap } from "../types";
import { ai, MODELS, RESUME_ANALYSIS_SCHEMA, SKILL_GAP_SCHEMA } from "../lib/gemini";
import { motion, AnimatePresence } from "motion/react";
import { Upload, FileText, CheckCircle2, ChevronRight, Loader2, Factory, Briefcase } from "lucide-react";

interface OnboardingProps {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile) => void;
}

const COMPANIES = ["Google", "Amazon", "Microsoft", "Meta", "Apple", "Netflix", "Cisco", "Intel", "IBM", "TCS", "Infosys", "Wipro"];

export default function Onboarding({ profile, setProfile }: OnboardingProps) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detectedData, setDetectedData] = useState<ResumeData | null>(null);
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([]);
  const [prepDuration, setPrepDuration] = useState(3);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      analyzeResume(uploadedFile);
    }
  };

  const analyzeResume = async (file: File) => {
    setIsAnalyzing(true);
    
    const performAnalysis = async (retries = 2): Promise<void> => {
      try {
        const formData = new FormData();
        formData.append("resume", file);

        const response = await fetch("/api/extract-resume", {
          method: "POST",
          body: formData,
        });

        const { text } = await response.json();

        const aiResponse = await ai.models.generateContent({
          model: MODELS.FLASH,
          config: {
            responseMimeType: "application/json",
            responseSchema: RESUME_ANALYSIS_SCHEMA,
          },
          contents: `Analyze the following resume text. 
          Extract: Target Role (Software Engineer, etc.), Skills, Experience Level (Beginner/Intermediate/Advanced), and Key Projects.
           Resume Text: ${text}`,
        });

        const parsedData = JSON.parse(aiResponse.text);
        setDetectedData(parsedData);
        setStep(2);
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota"))) {
          console.warn("Retrying resume analysis due to rate limit...");
          await new Promise(resolve => setTimeout(resolve, 2000));
          return performAnalysis(retries - 1);
        }
        console.error("Analysis failed:", error);
        if (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota")) {
          alert("The AI service is busy or quota reached. Please wait a moment and try uploading again.");
        } else {
          alert("Failed to analyze resume. Please try again.");
        }
      }
    };

    await performAnalysis();
    setIsAnalyzing(false);
  };

  const handleToggleCompany = (company: string) => {
    setSelectedCompanies(prev => 
      prev.includes(company) ? prev.filter(c => c !== company) : [...prev, company]
    );
  };

  const handleCompleteOnboarding = async () => {
    if (!profile || !detectedData) return;
    setIsSaving(true);
    
    const performOnboarding = async (retries = 2): Promise<void> => {
      try {
        // Analyze skill gap before saving
        const skillGapResponse = await ai.models.generateContent({
          model: MODELS.FLASH,
          config: {
            responseMimeType: "application/json",
            responseSchema: SKILL_GAP_SCHEMA,
          },
          contents: `The user wants to work at ${selectedCompanies.join(", ")} as a ${detectedData.role}.
          User currently has these skills: ${detectedData.skills.join(", ")}.
          Analyze and list at most 5 critical missing skills required for these specific companies/role.
          Ranking them in priority with reasons and suggested resources.
          Also provide a short markdown roadmap for improvement.`,
        });

        const skillGapData = JSON.parse(skillGapResponse.text);

        const updatedProfile: UserProfile = {
          ...profile,
          onboarded: true,
          resumeData: detectedData,
          targetCompanies: selectedCompanies,
          skillsGap: skillGapData.missingSkills,
          roadmap: skillGapData.roadmap,
          preparationDuration: prepDuration,
          dailyProgress: profile.dailyProgress || 0,
          solvedQuestions: profile.solvedQuestions || [],
        };

        await updateDoc(doc(db, "users", profile.uid), updatedProfile as any);
        setProfile(updatedProfile);
        navigate("/dashboard");
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota"))) {
          console.warn("Retrying onboarding completion due to rate limit...");
          await new Promise(resolve => setTimeout(resolve, 3000));
          return performOnboarding(retries - 1);
        }
        console.error("Saving failed:", error);
        if (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota")) {
          alert("AI roadmap generation failed due to high traffic or quota. We'll set up your basic profile first, you can update your roadmap later from the dashboard.");
          // Fallback minimal save
          const minimalProfile: UserProfile = { ...profile, onboarded: true, resumeData: detectedData, targetCompanies: selectedCompanies, preparationDuration: prepDuration, dailyProgress: 0, solvedQuestions: [] };
          await updateDoc(doc(db, "users", profile.uid), minimalProfile as any);
          setProfile(minimalProfile);
          navigate("/dashboard");
        } else {
          alert("Failed to save profile. Please try again.");
        }
      }
    };

    await performOnboarding();
    setIsSaving(false);
  };

  return (
    <div className="max-w-3xl mx-auto py-12">
      <div className="mb-12 flex justify-between items-center px-4 relative">
        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-200 -z-10 -translate-y-1/2"></div>
        {[1, 2, 3].map((s) => (
          <div 
            key={s} 
            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold transition-all ${
              step >= s ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "bg-white text-slate-400 border-2 border-slate-200"
            }`}
          >
            {step > s ? <CheckCircle2 size={24} /> : s}
          </div>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="bg-white rounded-3xl p-10 shadow-xl border border-slate-100 text-center"
          >
            <div className="bg-indigo-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
              <Upload className="text-indigo-600" size={40} />
            </div>
            <h2 className="text-3xl font-bold text-slate-900 mb-4">Start with your resume</h2>
            <p className="text-slate-500 mb-10 max-w-md mx-auto">
              Our AI will analyze your experience and skills to personalize your preparation journey.
            </p>

            <label className="group relative block w-full aspect-[2/1] border-2 border-dashed border-slate-200 rounded-3xl hover:border-indigo-400 hover:bg-indigo-50/50 transition-all cursor-pointer">
              <input type="file" onChange={handleFileUpload} className="hidden" accept=".pdf,.doc,.docx" />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                {isAnalyzing ? (
                  <>
                    <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
                    <p className="text-indigo-600 font-bold">AI is reading your resume...</p>
                  </>
                ) : (
                  <>
                    <FileText className="text-slate-300 group-hover:text-indigo-400 mb-4 transition-colors" size={64} />
                    <p className="text-slate-600 font-semibold mb-1">Upload PDF or DOCX</p>
                    <p className="text-slate-400 text-sm">Drag and drop or click to browse</p>
                  </>
                )}
              </div>
            </label>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="bg-white rounded-3xl p-10 shadow-xl border border-slate-100"
          >
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Welcome, {profile?.displayName || "Candidate"}!</h2>
            <p className="text-slate-500 mb-8">AI has detected the following details from your resume. Adjust as needed.</p>

            <div className="grid gap-6 mb-10">
              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
                <div className="flex items-center gap-2 text-indigo-600 mb-3">
                  <Briefcase size={20} />
                  <span className="font-bold text-sm uppercase tracking-wider">Detected Role</span>
                </div>
                <input
                  type="text"
                  value={detectedData?.role}
                  onChange={(e) => setDetectedData(prev => prev ? {...prev, role: e.target.value} : null)}
                  className="bg-transparent border-none text-xl font-bold p-0 w-full focus:ring-0"
                />
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100">
                <div className="flex items-center gap-2 text-indigo-600 mb-3">
                  <CheckCircle2 size={20} />
                  <span className="font-bold text-sm uppercase tracking-wider">Top Skills</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {detectedData?.skills.map((skill, index) => (
                    <span key={index} className="px-3 py-1 bg-indigo-100 text-indigo-700 rounded-lg text-sm font-semibold">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={() => setStep(3)}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2 group"
            >
              Continue to Preferences
              <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-white rounded-3xl p-10 shadow-xl border border-slate-100"
          >
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Target Companies</h2>
            <p className="text-slate-500 mb-8">Select the companies you're aiming for. We'll tailor questions accordingly.</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
              {COMPANIES.map((company) => (
                <button
                  key={company}
                  onClick={() => handleToggleCompany(company)}
                  className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-center gap-2 font-bold ${
                    selectedCompanies.includes(company)
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100"
                      : "bg-white border-slate-100 text-slate-600 hover:border-indigo-200"
                  }`}
                >
                   <Factory size={18} />
                   {company}
                </button>
              ))}
            </div>

            <div className="mb-10">
              <h3 className="text-xl font-bold text-slate-900 mb-2">Preparation Timeline</h3>
              <p className="text-slate-500 mb-6">How many months do you want to dedicate to this prep?</p>
              <div className="flex bg-slate-100 p-1.5 rounded-2xl gap-2">
                {[1, 3, 6, 12].map((m) => (
                  <button
                    key={m}
                    onClick={() => setPrepDuration(m)}
                    className={`flex-1 py-3 rounded-xl font-bold transition-all ${
                      prepDuration === m 
                        ? "bg-white text-indigo-600 shadow-sm" 
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {m} {m === 1 ? "Month" : "Months"}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleCompleteOnboarding}
              disabled={isSaving || selectedCompanies.length === 0}
              className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 group disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="animate-spin" size={20} />
                  Building your roadmap...
                </>
              ) : (
                <>
                  Finish & View Dashboard
                  <CheckCircle2 size={20} className="group-hover:scale-110 transition-transform" />
                </>
              )}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
