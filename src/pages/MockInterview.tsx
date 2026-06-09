import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";
import { UserProfile, ChatMessage } from "../types";
import { ai, MODELS, MOCK_INTERVIEW_SCHEMA } from "../lib/gemini";
import { addDoc, collection, doc, updateDoc, increment, db } from "../firebase";
import { 
  Mic, 
  MicOff, 
  Send, 
  X, 
  SkipForward, 
  MessageSquare, 
  Video, 
  VideoOff,
  User as UserIcon,
  Bot,
  AlertTriangle,
  ScreenShare,
  Loader2
} from "lucide-react";

interface MockInterviewProps {
  profile: UserProfile;
}

export default function MockInterview({ profile }: MockInterviewProps) {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isVisionAnalyzing, setIsVisionAnalyzing] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [showIntro, setShowIntro] = useState(true);
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [cheatingNotes, setCheatingNotes] = useState<string[]>([]);
  const [malpracticeAlerts, setMalpracticeAlerts] = useState<{
    tabSwitches: number;
    videoOffCount: number;
    screenShareInterrupted: boolean;
    eyeMovementAlerts: number;
    deviceAlerts: number;
    multiPersonAlerts: number;
  }>({
    tabSwitches: 0,
    videoOffCount: 0,
    screenShareInterrupted: false,
    eyeMovementAlerts: 0,
    deviceAlerts: 0,
    multiPersonAlerts: 0
  });
  
  const [isMalpracticeEnding, setIsMalpracticeEnding] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Sync video stream to the video element whenever it changes or the intro ends
  useEffect(() => {
    if (mediaStream && videoRef.current && !showIntro) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream, showIntro]);

  // Visibility tracking
  useEffect(() => {
    if (showIntro || isFinishing) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        setMalpracticeAlerts(prev => ({ ...prev, tabSwitches: prev.tabSwitches + 1 }));
        console.warn("Malpractice: Tab switch detected!");
        
        // Immediate termination if they switch tabs during the interview
        handleMalpracticeTermination("Tab switching detected. Session terminated to maintain integrity.");
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [showIntro, isFinishing]);

  const handleMalpracticeTermination = (reason: string) => {
    if (isMalpracticeEnding || isFinishing) return;
    setIsMalpracticeEnding(true);
    setCheatingNotes(prev => [...prev, reason]);
    // Use setTimeout to ensure state updates before finishing
    setTimeout(() => {
      finishInterview(true, reason);
    }, 1000);
  };

  // Monitor Video and Screen tracks
  useEffect(() => {
    if (mediaStream) {
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack) {
        const handleEnded = () => {
          handleMalpracticeTermination("Video feed was disabled or interrupted.");
        };
        videoTrack.addEventListener("ended", handleEnded);
        return () => videoTrack.removeEventListener("ended", handleEnded);
      }
    }
  }, [mediaStream]);

  useEffect(() => {
    if (screenStream) {
      const screenTrack = screenStream.getVideoTracks()[0];
      if (screenTrack) {
        const handleEnded = () => {
          setMalpracticeAlerts(prev => ({ ...prev, screenShareInterrupted: true }));
          handleMalpracticeTermination("Screen sharing was stopped or interrupted.");
        };
        screenTrack.addEventListener("ended", handleEnded);
        return () => screenTrack.removeEventListener("ended", handleEnded);
      }
    }
  }, [screenStream]);

  // Handle Video Toggle (Internal)
  const toggleVideo = () => {
    if (videoEnabled) {
      setVideoEnabled(false);
      // In a real interview platform, disabling video might be permitted but flagged
      // Here we treat it as malpractice per user request if it's disabled permanently
      setMalpracticeAlerts(prev => ({ ...prev, videoOffCount: prev.videoOffCount + 1 }));
    } else {
      setVideoEnabled(true);
    }
  };

  // Periodic Vision Analysis for Malpractice Detection
  useEffect(() => {
    if (showIntro || isFinishing || isMalpracticeEnding) return;

    const interval = setInterval(async () => {
      if (!videoRef.current || !canvasRef.current || isVisionAnalyzing || isFinishing || isMalpracticeEnding) return;

      try {
        setIsVisionAnalyzing(true);
        const canvas = canvasRef.current;
        const video = videoRef.current;
        
        // Ensure accurate dims
        if (video.videoWidth === 0) return;

        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0);
        
        // Highest quality for micro-device detection
        const dataUrl = canvas.toDataURL("image/jpeg", 1.0);
        const base64 = dataUrl.split(",")[1];

        if (!base64 || base64.length < 100) return;

        const response = await ai.models.generateContent({
          model: MODELS.FLASH,
          contents: [
            { role: "user", parts: [
              { text: "STRICT INTEGRITY SCAN: Examine this frame. \n1. DEVICE: Are there any phones, earpods, wireless earbuds, wired earphones, tablets, or wearable devices? \n2. EYE_CONTACT: Is the candidate looking AT the screen/camera? \n3. PEOPLE: Are there TWO or more persons visible in the frame? \n\nREPLY FORMAT: \n- 'MALPRACTICE: DEVICE - <reason>' \n- 'MALPRACTICE: MULTI_PERSON - <reason>' \n- 'MALPRACTICE: LOOKING_AWAY - <reason>' \n- 'FOCUS' if everything is perfect." },
              { inlineData: { mimeType: "image/jpeg", data: base64 } }
            ]}
          ]
        });

        const finding = response.text || "";
        if (finding.includes("MALPRACTICE")) {
          const reason = finding.split("MALPRACTICE:")[1]?.trim() || "Suspicious behavior detected";
          const isDevice = finding.includes("DEVICE");
          const isMultiPerson = finding.includes("MULTI_PERSON");
          const type = isDevice ? "deviceAlerts" : (isMultiPerson ? "multiPersonAlerts" : "eyeMovementAlerts");
          
          setMalpracticeAlerts(prev => {
            const newCount = prev[type] + 1;
            const updated = { ...prev, [type]: newCount };
            
            // "More than once" means 2nd violation triggers termination for Device/Multi-person
            if ((isDevice || isMultiPerson) && newCount >= 2) {
              setTimeout(() => handleMalpracticeTermination(`Critical Integrity Violation: ${isDevice ? 'Electronic devices' : 'Multiple persons'} detected multiple times.`), 100);
            } else if (updated.eyeMovementAlerts >= 3) {
              setTimeout(() => handleMalpracticeTermination(`Excessive eye contact violations detected.`), 100);
            }
            
            return updated;
          });

          setCheatingNotes(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${reason}`]);
          alert(`CRITICAL INTEGRITY ALERT: ${reason}\nViolation detected for: ${type.replace('Alerts', '')}`);
        }
      } catch (err: any) {
        if (!err.message?.includes("429") && !err.message?.toLowerCase().includes("quota")) {
          console.error("Vision proctoring failed:", err);
        }
      } finally {
        setIsVisionAnalyzing(false);
      }
    }, 20000); // Check every 20 seconds for high sensitivity

    return () => clearInterval(interval);
  }, [showIntro, isFinishing, isAnalyzing, isMalpracticeEnding, malpracticeAlerts]);

  // Auto scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startInterview = async () => {
    setIsAnalyzing(true);
    
    try {
      // 1. Get Camera
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setMediaStream(stream);
      if (videoRef.current) videoRef.current.srcObject = stream;

      // 2. Get Screen Share
      alert("Integrity Check: Please share your ENTIRE screen to proceed with the interview.");
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ 
        video: true,
      } as DisplayMediaStreamOptions);
      setScreenStream(displayStream);

      // Confirm start
      setShowIntro(false);
      
      const role = profile.resumeData?.role || "Software Engineer";
      const initialPrompt = `You are a formal and professional technical interviewer for ${profile.targetCompanies[0] || "a top tech company"}. 
      The candidate is applying for the role: ${role}. 
      
      INSTRUCTIONS:
      1. Be highly formal and professional.
      2. Start definitively by asking the candidate to introduce themselves.
      3. Subsequent questions should be strictly technical or behavioral based on their resume: ${JSON.stringify(profile.resumeData)} and company: ${profile.targetCompanies[0]}.
      4. Only ask ONE question at a time.
      Start now by introducing yourself and asking the candidate to introduce themselves.`;

      const chat = ai.chats.create({ model: MODELS.FLASH });
      const response = await chat.sendMessage({ message: initialPrompt });
      setMessages([{ role: "assistant", content: response.text }]);
    } catch (error: any) {
      console.error("Permissions failed:", error);
      alert("Interview requires camera, microphone, and screen sharing permissions for malpractice monitoring. Please enable all to start.");
      if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
      if (screenStream) screenStream.getTracks().forEach(t => t.stop());
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSend = async (text: string) => {
    if (!text.trim() || isAnalyzing || isFinishing) return;
    
    const newMessages = [...messages, { role: "user", content: text } as ChatMessage];
    setMessages(newMessages);
    setInput("");
    setIsAnalyzing(true);

    try {
      const role = profile.resumeData?.role || "Software Engineer";
      const response = await ai.models.generateContent({
        model: MODELS.FLASH,
        contents: newMessages.map(m => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }]
        })),
        config: {
          systemInstruction: `You are a technical interviewer for ${profile.targetCompanies[0]} interviewing for a ${role} position. 
          Ask highly relevant technical and behavioral questions specific to ${role}. 
          Current candidate skills: ${profile.resumeData?.skills.join(", ")}.
          If the candidate asks for help or shows signs of confusion, provide subtle hints but keep evaluating.
          Interview length: 5-8 questions. Suggest wrap-up after enough data is gathered.`,
        }
      });

      setMessages([...newMessages, { role: "assistant", content: response.text }]);
    } catch (error: any) {
      console.error("Chat error:", error);
      alert("Connection interrupted. Your progress is being monitored.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const finishInterview = async (terminated = false, terminationReason = "") => {
    if (isFinishing) return;
    setIsFinishing(true);

    // Stop all tracks
    if (mediaStream) mediaStream.getTracks().forEach(t => t.stop());
    if (screenStream) screenStream.getTracks().forEach(t => t.stop());

    try {
      const malpracticeInfo = {
        terminated,
        terminationReason,
        tabSwitches: malpracticeAlerts.tabSwitches,
        eyeMovementAlerts: malpracticeAlerts.eyeMovementAlerts,
        deviceAlerts: malpracticeAlerts.deviceAlerts,
        multiPersonAlerts: malpracticeAlerts.multiPersonAlerts,
        videoInterrupted: malpracticeAlerts.videoOffCount > 0,
        screenShareInterrupted: malpracticeAlerts.screenShareInterrupted,
        cheatingNotes
      };

      const evalResponse = await ai.models.generateContent({
        model: MODELS.FLASH,
        config: {
          responseMimeType: "application/json",
          responseSchema: MOCK_INTERVIEW_SCHEMA,
        },
        contents: `Evaluate this interview transcript.
        Role: ${profile.resumeData?.role}
        Transcript: ${JSON.stringify(messages)}
        Malpractice Data: ${JSON.stringify(malpracticeInfo)}
        
        CRITICAL EVALUATION RULES:
        1. If 'terminated' is true or malpractice.isDetected, the total score MUST be reduced proportional to the severity.
        2. Specifically, if malpractice.eyeMovementAlerts >= 3 or deviceAlerts >= 2 or multiPersonAlerts >= 2, reduce technical and confidence scores by at least 50 points.
        3. If tabSwitches > 0 or screenShareInterrupted is true, set isCopyingDetected to true and reduce score drastically.
        4. Eye movement/Device/Multi-person alerts should be explicitly mentioned in the feedback.
        5. Provide an overall score reflecting both performance and integrity.`,
      });

      const evaluation = JSON.parse(evalResponse.text);
      
      const interviewResult = {
        id: Math.random().toString(36).substring(7), // Random ID for record
        userId: profile.uid,
        role: profile.resumeData?.role || "Software Engineer",
        company: profile.targetCompanies[0] || "Tech Company",
        score: Math.round((evaluation.scores.technical + evaluation.scores.communication + evaluation.scores.confidence) / 3),
        breakdown: evaluation.scores,
        feedback: evaluation.overallFeedback,
        malpractice: {
          isDetected: terminated || evaluation.plagiarismDetection.isCopyingDetected,
          reasons: [
            ...(terminated ? [terminationReason] : []),
            ...(evaluation.plagiarismDetection.isCopyingDetected ? [evaluation.plagiarismDetection.reason] : []),
            ...(malpracticeAlerts.eyeMovementAlerts > 1 ? ["Suspicious eye movements detected"] : []),
            ...(malpracticeAlerts.deviceAlerts > 0 ? ["Electronic device visibility detected"] : []),
            ...(malpracticeAlerts.multiPersonAlerts > 0 ? ["Multiple persons detected in frame"] : [])
          ],
          scoreImpact: terminated ? 50 : (evaluation.plagiarismDetection.isCopyingDetected ? 30 : 0),
          screenShareInterrupted: malpracticeAlerts.screenShareInterrupted,
          videoDisabled: !videoEnabled,
          eyeMovementAlerts: malpracticeAlerts.eyeMovementAlerts,
          deviceAlerts: malpracticeAlerts.deviceAlerts,
          multiPersonAlerts: malpracticeAlerts.multiPersonAlerts
        },
        transcript: messages,
        timestamp: new Date().toISOString(),
      };

      const docRef = await addDoc(collection(db, "interviews"), interviewResult);
      
      const userRef = doc(db, "users", profile.uid);
      await updateDoc(userRef, {
        totalInterviews: increment(1),
        averageScore: (profile.averageScore * profile.totalInterviews + interviewResult.score) / (profile.totalInterviews + 1)
      });

      navigate(`/results/${docRef.id}`);
    } catch (error: any) {
      console.error("Evaluation failed:", error);
      navigate("/dashboard");
    } finally {
      setIsFinishing(false);
    }
  };

  if (showIntro) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] text-center max-w-2xl mx-auto">
        <div className="bg-indigo-600 p-4 rounded-3xl text-white mb-8 shadow-xl shadow-indigo-100">
           <Video size={48} />
        </div>
        <h2 className="text-3xl font-bold text-slate-900 mb-4 tracking-tight">AI Mock Interview with Proctored Integrity</h2>
        <p className="text-slate-500 mb-10 text-lg">
          Prepare for <span className="font-bold text-indigo-600 uppercase tracking-wide">{profile.resumeData?.role}</span> interview for <span className="font-bold text-slate-900">{profile.targetCompanies[0]}</span>.
        </p>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full mb-12">
          <div className="bg-white p-6 rounded-3xl border border-slate-100 text-left">
            <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
              <ScreenShare className="text-indigo-600" size={18} /> Forced Integrity
            </h4>
            <p className="text-xs text-slate-500">Screen sharing, eye tracking, and tab-switch monitoring are enabled.</p>
          </div>
          <div className="bg-white p-6 rounded-3xl border border-slate-100 text-left">
            <h4 className="font-bold text-slate-900 mb-2 flex items-center gap-2">
              <AlertTriangle className="text-red-600" size={18} /> Role Matching
            </h4>
            <p className="text-xs text-slate-500">Questions are strictly generated based on the target role and company.</p>
          </div>
        </div>

        <button
          onClick={startInterview}
          className="px-10 py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl shadow-xl shadow-indigo-200 transition-all text-lg flex items-center gap-3 group"
        >
          Begin Proctored Session
          <SkipForward size={24} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </div>
    );
  }

  const toggleListening = () => {
    if (isListening) {
      setIsListening(false);
    } else {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = "en-US";
        recognition.onstart = () => setIsListening(true);
        recognition.onend = () => setIsListening(false);
        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInput(transcript);
          handleSend(transcript);
        };
        recognition.start();
      } else {
        alert("Speech recognition not supported in this browser.");
      }
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-8 h-[calc(100vh-140px)]">
      <canvas ref={canvasRef} className="hidden" />
      
      {/* Sidebar - Camera & Monitoring */}
      <div className="lg:w-1/3 flex flex-col gap-6">
        <div className="relative bg-slate-900 rounded-3xl overflow-hidden aspect-video lg:aspect-square group border-4 border-white shadow-2xl shadow-slate-200">
          {!videoEnabled ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-500">
              <VideoOff size={64} />
              <p className="mt-4 font-bold">Camera Interrupted</p>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover scale-x-[-1]"
            ></video>
          )}
          
          <div className="absolute top-4 left-4 bg-red-600 px-3 py-1 rounded-full text-white text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1.5 border border-red-400">
             <Video size={12} /> Live Proctoring
          </div>

          {isVisionAnalyzing && (
            <div className="absolute bottom-4 left-4 bg-indigo-600/90 px-3 py-1 rounded-full text-white text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 border border-indigo-400 backdrop-blur-sm shadow-lg overflow-hidden">
               <motion.div 
                 animate={{ x: [-20, 100] }} 
                 transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                 className="absolute left-0 w-20 h-full bg-gradient-to-r from-transparent via-white/30 to-transparent"
               />
               <Bot size={12} className="animate-spin" /> Integrity Scan...
            </div>
          )}
        </div>

        <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm grow flex flex-col gap-6">
           <div>
             <h3 className="text-lg font-bold text-slate-900 mb-1">{profile.targetCompanies[0]} Session</h3>
             <p className="text-xs text-slate-500 mb-6 uppercase tracking-widest font-bold">{profile.resumeData?.role}</p>
             
             <div className="space-y-3">
               <MonitorItem icon={<ScreenShare size={14} />} label="Screen Share" status={screenStream ? "ACTIVE" : "ERROR"} />
               <MonitorItem icon={<Video size={14} />} label="Proctoring" status={isVisionAnalyzing ? "SCANNING" : "MONITORING"} />
               <MonitorItem icon={<AlertTriangle size={14} />} label="Tab Integrity" status={malpracticeAlerts.tabSwitches > 0 ? "VIOLATED" : "SECURE"} />
               
               {(malpracticeAlerts.eyeMovementAlerts > 0 || malpracticeAlerts.deviceAlerts > 0 || malpracticeAlerts.multiPersonAlerts > 0) && (
                  <div className="p-3 bg-red-50 rounded-2xl border border-red-100 mt-2 space-y-1">
                    {malpracticeAlerts.eyeMovementAlerts > 0 && (
                      <p className="text-[10px] font-bold text-red-600 uppercase flex items-center gap-2">
                        <AlertTriangle size={10} /> Eyes: {malpracticeAlerts.eyeMovementAlerts}/3
                      </p>
                    )}
                    {malpracticeAlerts.deviceAlerts > 0 && (
                      <p className="text-[10px] font-bold text-red-600 uppercase flex items-center gap-2">
                        <AlertTriangle size={10} /> Devices: {malpracticeAlerts.deviceAlerts}/2
                      </p>
                    )}
                    {malpracticeAlerts.multiPersonAlerts > 0 && (
                      <p className="text-[10px] font-bold text-red-600 uppercase flex items-center gap-2">
                        <AlertTriangle size={10} /> Persons: {malpracticeAlerts.multiPersonAlerts}/2
                      </p>
                    )}
                  </div>
               )}
             </div>
           </div>

           <button
            onClick={() => finishInterview()}
            disabled={isFinishing || messages.length < 2 || isMalpracticeEnding}
            className="w-full py-4 bg-slate-900 hover:bg-black text-white font-bold rounded-2xl transition-all flex items-center justify-center gap-2"
          >
            {isFinishing ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                Analyzing Performance...
              </>
            ) : (
              <>
                Finish & Evaluate
                <X size={20} />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="lg:w-2/3 bg-white rounded-3xl border border-slate-100 shadow-xl flex flex-col overflow-hidden relative">
        {isMalpracticeEnding && (
           <div className="absolute inset-0 z-50 bg-white/90 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center">
              <AlertTriangle size={64} className="text-red-600 mb-4 animate-bounce" />
              <h2 className="text-2xl font-black text-slate-900 mb-2 uppercase">Session Interrupted</h2>
              <p className="text-slate-600 font-medium">Malpractice detected. Generating integrity-adjusted scorecard...</p>
           </div>
        )}

        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-8 space-y-6 scroll-smooth"
        >
          <AnimatePresence>
            {messages.map((m, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                className={`flex gap-4 ${m.role === "user" ? "flex-row-reverse" : "flex-row"}`}
              >
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                  m.role === "user" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"
                }`}>
                  {m.role === "user" ? <UserIcon size={20} /> : <Bot size={20} />}
                </div>
                <div className={`max-w-[80%] p-5 rounded-3xl leading-relaxed text-sm shadow-sm ${
                  m.role === "user" 
                    ? "bg-indigo-600 text-white rounded-tr-none" 
                    : "bg-slate-50 text-slate-800 rounded-tl-none border border-slate-100"
                }`}>
                  {m.content}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isAnalyzing && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex gap-4">
              <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <Bot size={20} />
              </div>
              <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100 flex gap-1.5 items-center">
                <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce"></span>
                <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
                <span className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
              </div>
            </motion.div>
          )}
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-100 flex gap-4">
          <div className="flex-1 relative">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSend(input)}
              placeholder="Type your response here..."
              className="w-full py-4 pl-6 pr-12 bg-white border border-slate-200 rounded-2xl shadow-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
            />
            <button 
              onClick={toggleListening}
              className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition-all ${
                isListening ? "bg-red-100 text-red-600 animate-pulse" : "text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
              }`}
            >
              {isListening ? <Mic size={20} /> : <MicOff size={20} />}
            </button>
          </div>
          <button 
            onClick={() => handleSend(input)}
            disabled={!input.trim() || isAnalyzing || isMalpracticeEnding}
            className="p-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl shadow-lg shadow-indigo-200 transition-all disabled:opacity-50"
          >
            <Send size={24} />
          </button>
        </div>
      </div>
    </div>
  );
}

function MonitorItem({ icon, label, status }: { icon: React.ReactNode, label: string, status: string }) {
  const isBad = ["ERROR", "VIOLATED"].includes(status);
  return (
    <div className="flex items-center justify-between p-3 bg-slate-50 rounded-2xl border border-slate-100">
       <div className="flex items-center gap-3">
          <div className="text-slate-400">{icon}</div>
          <span className="text-xs font-bold text-slate-600 uppercase">{label}</span>
       </div>
       <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
         isBad ? "bg-red-100 text-red-600" : "bg-emerald-100 text-emerald-600"
       }`}>
         {status}
       </span>
    </div>
  );
}
