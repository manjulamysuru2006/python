import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { UserProfile } from "../types";
import { 
  ChevronLeft, 
  Send, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Code2, 
  Lightbulb,
  Sparkles,
  Terminal,
  PlayCircle,
  HelpCircle,
  Hash,
  Folder,
  FolderOpen,
  FileCode,
  FileText,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import { ai, MODELS, CODE_CHECK_SCHEMA, QUESTION_DETAIL_SCHEMA } from "../lib/gemini";
import { doc, updateDoc, arrayUnion, increment, db } from "../firebase";
import confetti from "canvas-confetti";
import Markdown from "react-markdown";

interface PracticeAreaProps {
  question: {
    title: string;
    category: string;
    difficulty: string;
    company: string;
    type: "coding" | "theory";
  };
  profile: UserProfile;
  onBack: () => void;
}

interface QuestionDetail {
  description: string;
  examples?: { input: string; output: string; explanation?: string }[];
  constraints?: string[];
  keyPoints?: string[];
}

export default function PracticeArea({ question, profile, onBack }: PracticeAreaProps) {
  const language = "python";
  const [answer, setAnswer] = useState("");
  const [activeFile, setActiveFile] = useState<string>(question.type === "coding" ? "solution.py" : "answer.txt");
  const [isFolderExpanded, setIsFolderExpanded] = useState(true);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [isGeneratingTask, setIsGeneratingTask] = useState(true);
  const [taskDetail, setTaskDetail] = useState<QuestionDetail | null>(null);
  const [result, setResult] = useState<{ isCorrect: boolean; feedback: string; optimizations?: string; conceptsToReview?: string[] } | null>(null);
  const [output, setOutput] = useState<string | null>(null);

  useEffect(() => {
    setActiveFile(question.type === "coding" ? "solution.py" : "answer.txt");
    if (question.type === "coding") {
      setAnswer(`# Type your solution in Python for: ${question.title}\n\ndef solution():\n    # Write your code here\n    pass\n`);
    } else {
      setAnswer("");
    }
  }, [question.title, question.type]);

  useEffect(() => {
    const fetchTaskDetail = async (retries = 3) => {
      setIsGeneratingTask(true);
      try {
        const response = await ai.models.generateContent({
          model: MODELS.FLASH,
          config: {
            responseMimeType: "application/json",
            responseSchema: QUESTION_DETAIL_SCHEMA,
          },
          contents: `Generate a detailed interview ${question.type === "coding" ? "coding problem" : "theory question"} for:
          
          Title: ${question.title}
          Category: ${question.category}
          Difficulty: ${question.difficulty}
          
          Include a clear description${question.type === "coding" ? ", examples, and constraints" : " and key concepts to cover in the answer"}.`,
        });

        const data = JSON.parse(response.text);
        setTaskDetail(data);
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.code === 429 || error.message?.toLowerCase().includes("quota"))) {
          const delay = (4 - retries) * 3000;
          console.warn(`Quota hit. Retrying task detail fetch in ${delay}ms... (Attempts left: ${retries})`);
          await new Promise(resolve => setTimeout(resolve, delay));
          return fetchTaskDetail(retries - 1);
        }
        
        console.warn("Using fallback problem statement due to AI capacity limits.");
        setTaskDetail({
          description: `Analyze and solve the ${question.type} question: ${question.title}. 
          \n\n**Note:** We encountered high traffic while generating custom details for this problem. You can still solve it using standard industry logic and best practices.`,
          examples: question.type === "coding" ? [{ input: "N/A", output: "Consistent", explanation: "Follow standard logic." }] : undefined,
          constraints: ["Clarity", "Efficiency", "Technical Correctness"]
        });
      } finally {
        setIsGeneratingTask(false);
      }
    };

    fetchTaskDetail();
  }, [question.title]);

  const handleTestRun = async () => {
    if (question.type !== "coding") return;
    setIsEvaluating(true);
    setOutput(null);

    const performTestRun = async (retries = 2): Promise<void> => {
      try {
        const response = await ai.models.generateContent({
          model: MODELS.FLASH,
          contents: `Act as a code runner. Run the following code mentally for: "${question.title}".
          Programming Language: ${language}
          Code: ${answer}
          Return only the predicted output.`,
        });
        setOutput(response.text);
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota"))) {
          console.warn("Retrying test run due to rate limit...");
          await new Promise(resolve => setTimeout(resolve, 2000));
          return performTestRun(retries - 1);
        }
        setOutput("Error: Execution prediction failed due to capacity or syntax.");
      }
    };

    await performTestRun();
    setIsEvaluating(false);
  };

  const handleSubmit = async () => {
    setIsEvaluating(true);
    setResult(null);

    const performEvaluation = async (retries = 2): Promise<void> => {
      const prompt = question.type === "coding" 
        ? `Strictly evaluate the ${language} coding solution for: "${question.title}".\nCode: ${answer}\nMatch against: ${JSON.stringify(taskDetail)}`
        : `Analyze the theory answer for: "${question.title}".\nUser Answer: ${answer}\nEnsure it covers key concepts correctly and professionally. Provide feedback on accuracy and completeness.`;

      try {
        const response = await ai.models.generateContent({
          model: MODELS.FLASH,
          config: {
            responseMimeType: "application/json",
            responseSchema: CODE_CHECK_SCHEMA,
          },
          contents: prompt,
        });

        const text = response.text;
        if (!text) throw new Error("No response from AI.");

        const data = JSON.parse(text);
        setResult(data);

        if (data.isCorrect) {
          confetti({ particleCount: 150, spread: 80, origin: { y: 0.6 } });
          const userRef = doc(db, "users", profile.uid);
          const solved = profile.solvedQuestions || [];
          if (!solved.includes(question.title)) {
            await updateDoc(userRef, {
              solvedQuestions: arrayUnion(question.title),
              dailyProgress: increment(1)
            });
          }
        }
      } catch (error: any) {
        if (retries > 0 && (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota"))) {
          console.warn("Retrying evaluation due to rate limit...");
          await new Promise(resolve => setTimeout(resolve, 2000));
          return performEvaluation(retries - 1);
        }
        console.error("Evaluation failed:", error);
        if (error.message?.includes("429") || error.status === "RESOURCE_EXHAUSTED" || error.message?.toLowerCase().includes("quota")) {
          alert("The AI evaluator is at capacity or quota limit reached. Please wait a few seconds and try submitting again.");
        } else {
          alert("Failed to evaluate. Please try again.");
        }
      }
    };

    await performEvaluation();
    setIsEvaluating(false);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-slate-500 hover:text-indigo-600 font-bold transition-all group"
        >
          <ChevronLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
          Back to Prep
        </button>
        <div className="flex items-center gap-4">
          <div className="flex -space-x-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="w-8 h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center overflow-hidden">
                <img src={`https://picsum.photos/seed/${i + 10}/32/32`} alt="user" referrerPolicy="no-referrer" />
              </div>
            ))}
          </div>
          <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">128 others practicing this</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[calc(100vh-220px)]">
        {/* Left Side: Problem Statement */}
        <div className="flex flex-col gap-6 overflow-y-auto pr-3 custom-scrollbar">
          {isGeneratingTask ? (
            <div className="bg-white p-12 rounded-3xl border border-slate-100 flex flex-col items-center justify-center text-center">
              <Loader2 className="animate-spin text-indigo-600 mb-4" size={48} />
              <h3 className="text-xl font-bold text-slate-900">Preparing Problem Statement...</h3>
              <p className="text-slate-500 mt-2">AI is generating a detailed task for you.</p>
            </div>
          ) : (
            <>
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-8 rounded-3xl border border-slate-100 shadow-sm"
              >
                <div className="flex items-center gap-3 mb-6">
                  <span className="px-3 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-bold uppercase tracking-widest">
                    {question.category}
                  </span>
                  <span className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-widest ${
                    question.difficulty === "Hard" ? "bg-red-50 text-red-600" :
                    question.difficulty === "Medium" ? "bg-amber-50 text-amber-600" : "bg-emerald-50 text-emerald-600"
                  }`}>
                    {question.difficulty}
                  </span>
                </div>
                
                <h2 className="text-3xl font-black text-slate-900 mb-6 tracking-tight">{question.title}</h2>
                
                <div className="markdown-body">
                  <Markdown>{taskDetail?.description}</Markdown>
                </div>

                <div className="mt-8 space-y-6">
                  {taskDetail?.examples && taskDetail.examples.length > 0 && (
                    <div>
                      <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 uppercase tracking-widest mb-4">
                        <Terminal size={16} className="text-indigo-500" /> Examples
                      </h4>
                      <div className="space-y-4">
                        {taskDetail.examples.map((ex, i) => (
                          <div key={i} className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                            <div className="grid grid-cols-2 gap-4">
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Input</p>
                                <code className="text-sm font-mono text-indigo-600">{ex.input}</code>
                              </div>
                              <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Output</p>
                                <code className="text-sm font-mono text-emerald-600">{ex.output}</code>
                              </div>
                            </div>
                            {ex.explanation && (
                              <p className="mt-3 text-xs text-slate-500 italic border-t border-slate-200 pt-2">
                                {ex.explanation}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {taskDetail?.constraints && taskDetail.constraints.length > 0 && (
                    <div>
                      <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 uppercase tracking-widest mb-4">
                        <Hash size={16} className="text-indigo-500" /> {question.type === "coding" ? "Constraints" : "Key Points"}
                      </h4>
                      <ul className="grid grid-cols-1 gap-2">
                        {taskDetail.constraints.map((c, i) => (
                          <li key={i} className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                            <CheckCircle2 size={14} className="text-slate-300" />
                            {c}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </motion.div>

              <AnimatePresence>
                {result && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={`p-8 rounded-3xl border shadow-lg ${
                      result.isCorrect ? "bg-emerald-50 border-emerald-100" : "bg-red-50 border-red-100"
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-4">
                      {result.isCorrect ? (
                        <CheckCircle2 className="text-emerald-600" size={28} />
                      ) : (
                        <XCircle className="text-red-600" size={28} />
                      )}
                      <h3 className={`text-xl font-bold ${result.isCorrect ? "text-emerald-900" : "text-red-900"}`}>
                        {result.isCorrect ? "Solution Accepted!" : "Try Again"}
                      </h3>
                    </div>
                    
                    <p className="text-slate-700 mb-6 leading-relaxed whitespace-pre-wrap">{result.feedback}</p>
                    
                    {result.optimizations && (
                      <div className="mb-6">
                        <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 uppercase tracking-widest mb-3">
                          <Lightbulb size={16} className="text-amber-500" /> Improvement Tips
                        </h4>
                        <p className="text-sm text-slate-600 leading-relaxed bg-white/50 p-4 rounded-xl">
                          {result.optimizations}
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}
        </div>

        {/* Right Side: Editor & Console */}
        <div className="flex flex-col gap-4">
          <div className="flex-[2] bg-slate-900 rounded-3xl overflow-hidden shadow-2xl relative border border-slate-800 flex flex-col min-h-[420px]">
            <div className="absolute top-0 left-0 right-0 h-12 bg-slate-800 flex items-center justify-between px-6 border-b border-slate-700 z-10">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  {question.type === "coding" ? <Code2 className="text-indigo-400" size={16} /> : <HelpCircle className="text-indigo-400" size={16} />}
                  <span className="text-xs font-mono text-slate-300">
                    {activeFile}
                  </span>
                </div>
              </div>
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-700"></div>
                <div className="w-2.5 h-2.5 rounded-full bg-slate-700"></div>
              </div>
            </div>
            
            <div className="flex flex-1 pt-12 h-full">
              {/* File Explorer Sidebar */}
              <div className="w-48 bg-slate-950/65 border-r border-slate-800/80 flex flex-col pt-4 font-sans text-xs select-none">
                <div className="px-4 mb-2 flex items-center justify-between text-[9px] font-bold text-slate-500 uppercase tracking-wider">
                  <span>FILES</span>
                </div>
                <div className="px-2">
                  <div 
                    onClick={() => setIsFolderExpanded(!isFolderExpanded)}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 cursor-pointer transition-all"
                  >
                    {isFolderExpanded ? <ChevronDown size={12} className="text-slate-500" /> : <ChevronRight size={12} className="text-slate-500" />}
                    {isFolderExpanded ? <FolderOpen size={12} className="text-indigo-400" /> : <Folder size={12} className="text-indigo-400" />}
                    <span className="font-bold truncate">workspace</span>
                  </div>
                  
                  {isFolderExpanded && (
                    <div className="ml-3 pl-1.5 border-l border-slate-800/80 space-y-1 mt-1">
                      {question.type === "coding" ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveFile("solution.py")}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-left transition-all text-[11px] ${
                              activeFile === "solution.py" ? "bg-indigo-600/20 text-indigo-300 font-bold border-l-2 border-indigo-500 pl-1.5" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                            }`}
                          >
                            <FileCode size={12} className="text-indigo-400" />
                            <span className="truncate">solution.py</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveFile("test_suite.py")}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-left transition-all text-[11px] ${
                              activeFile === "test_suite.py" ? "bg-indigo-600/20 text-indigo-300 font-bold border-l-2 border-indigo-500 pl-1.5" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                            }`}
                          >
                            <FileCode size={12} className="text-emerald-400" />
                            <span className="truncate">test_suite.py</span>
                            <span className="text-[8px] opacity-60 ml-auto bg-slate-800 px-1 py-0.5 rounded shrink-0 font-mono">RO</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveFile("requirements.py")}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-left transition-all text-[11px] ${
                              activeFile === "requirements.py" ? "bg-indigo-600/20 text-indigo-300 font-bold border-l-2 border-indigo-500 pl-1.5" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                            }`}
                          >
                            <FileCode size={12} className="text-amber-400" />
                            <span className="truncate">requirements.py</span>
                            <span className="text-[8px] opacity-60 ml-auto bg-slate-800 px-1 py-0.5 rounded shrink-0 font-mono">RO</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setActiveFile("answer.txt")}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-left transition-all text-[11px] ${
                              activeFile === "answer.txt" ? "bg-indigo-600/20 text-indigo-300 font-bold border-l-2 border-indigo-500 pl-1.5" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                            }`}
                          >
                            <FileText size={12} className="text-indigo-400" />
                            <span className="truncate">answer.txt</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveFile("rubric.md")}
                            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-left transition-all text-[11px] ${
                              activeFile === "rubric.md" ? "bg-indigo-600/20 text-indigo-300 font-bold border-l-2 border-indigo-500 pl-1.5" : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/50"
                            }`}
                          >
                            <FileText size={12} className="text-amber-400" />
                            <span className="truncate">rubric.md</span>
                            <span className="text-[8px] opacity-60 ml-auto bg-slate-800 px-1 py-0.5 rounded shrink-0 font-mono">RO</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Editor Workspace Pane */}
              <div className="flex-1 relative h-full flex flex-col">
                {activeFile !== "solution.py" && activeFile !== "answer.txt" && (
                  <div className="absolute top-2 right-4 bg-slate-850/80 border border-slate-700 px-2.5 py-1 rounded text-[9px] font-bold text-amber-400 uppercase tracking-wider select-none z-10 backdrop-blur-sm">
                    Read-Only Reference
                  </div>
                )}
                <textarea
                  value={
                    activeFile === "solution.py" || activeFile === "answer.txt"
                      ? answer
                      : activeFile === "test_suite.py"
                      ? `# test_suite.py\n# Proctored verification test cases\n\nimport solution\n\ndef run_tests():\n    print("Executing proctored verification testing context...")\n    try:\n        # Mock test execution logic\n        print("Test Case 1: Checking constraints... PASSED")\n        print("Test Case 2: Verification of edge inputs... PASSED")\n        print("Successfully validated all cases.")\n    except Exception as err:\n        print(f"Failed verification: {err}")\n\nif __name__ == "__main__":\n    run_tests()\n`
                      : activeFile === "requirements.py"
                      ? `# requirements.py\n# Project specifications & environment properties\n\nimport os\nimport sys\n\n# System properties: Python 3.11 Runtime\nMIN_VER = (3, 8)\nIFRAME_ISOLATION_PROCTORING = True\n\nprint("Proctored sandboxed execution: Ready")\n`
                      : activeFile === "rubric.md"
                      ? `# Grading Rubric\n\n1. Technical accuracy: Core theoretical correctness (40%)\n2. Complete reasoning: Clear explanations and key examples (30%)\n3. Structuring and grammar: Clear conceptual presentation (20%)\n4. Relevant optimization considerations (10%)\n`
                      : ""
                  }
                  onChange={(e) => {
                    if (activeFile === "solution.py" || activeFile === "answer.txt") {
                      setAnswer(e.target.value);
                    }
                  }}
                  readOnly={activeFile !== "solution.py" && activeFile !== "answer.txt"}
                  className={`w-full h-full py-6 px-8 bg-transparent text-indigo-50 font-mono text-sm leading-relaxed outline-none resize-none custom-scrollbar ${
                    activeFile !== "solution.py" && activeFile !== "answer.txt" ? "opacity-70 cursor-not-allowed bg-slate-950/20" : ""
                  }`}
                  spellCheck={question.type === "theory"}
                  placeholder={question.type === "coding" ? "# Write your Python solution here..." : "Type your detailed answer here... AI will analyze its correctness."}
                />
              </div>
            </div>
          </div>

          {question.type === "coding" && (
            <div className="flex-1 bg-black rounded-3xl p-6 border border-slate-800 relative group overflow-hidden">
              <div className="absolute top-3 right-4 flex items-center gap-2 text-[10px] font-bold text-slate-600 uppercase">
                <Terminal size={12} /> Console
              </div>
              <div className="h-full font-mono text-xs text-emerald-400 space-y-2 overflow-y-auto custom-scrollbar pt-4">
                {output ? (
                  <div className="animate-in fade-in slide-in-from-top-1">
                    <p className="text-slate-500 mb-1">$ python solution.py</p>
                    <pre className="whitespace-pre-wrap">{output}</pre>
                  </div>
                ) : (
                  <p className="text-slate-700 italic">Ready to run code...</p>
                )}
              </div>
            </div>
          )}

          <div className={`grid ${question.type === "coding" ? "grid-cols-2" : "grid-cols-1"} gap-4`}>
            {question.type === "coding" && (
              <button
                onClick={handleTestRun}
                disabled={isEvaluating}
                className="py-4 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-2xl transition-all flex items-center justify-center gap-3 disabled:opacity-50"
              >
                {isEvaluating ? (
                  <Loader2 className="animate-spin" size={20} />
                ) : (
                  <PlayCircle size={20} />
                )}
                Run Code
              </button>
            )}
            <button
              onClick={handleSubmit}
              disabled={isEvaluating}
              className="py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-xl shadow-indigo-100 transition-all flex items-center justify-center gap-3 disabled:opacity-50 group"
            >
              {isEvaluating ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                <Send size={20} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              )}
              {question.type === "coding" ? "Submit Result" : "Submit Answer"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
