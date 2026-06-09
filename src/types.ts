export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  onboarded: boolean;
  resumeData?: ResumeData;
  targetCompanies: string[];
  skillsGap?: SkillGap[];
  roadmap?: string;
  preparationDuration?: number; // duration in months
  totalInterviews: number;
  averageScore: number;
  dailyProgress: number;
  solvedQuestions: string[]; // List of question IDs/titles
  createdAt: string;
}

export interface ResumeData {
  role: string;
  skills: string[];
  experienceLevel: string;
  projects: Project[];
}

export interface Project {
  name: string;
  tech: string[];
  description: string;
}

export interface SkillGap {
  skill: string;
  priority: "High" | "Medium" | "Low";
  reason: string;
  resources: string[];
}

export interface InterviewSession {
  id: string;
  userId: string;
  role: string;
  company?: string;
  score: number;
  breakdown: {
    technical: number;
    communication: number;
    confidence: number;
  };
  feedback: string;
  malpractice?: {
    isDetected: boolean;
    reasons: string[];
    scoreImpact: number;
    screenShareInterrupted?: boolean;
    videoDisabled?: boolean;
    eyeMovementAlerts?: number;
  };
  transcript: ChatMessage[];
  timestamp: string;
}

export interface ChatMessage {
  role: "assistant" | "user";
  content: string;
}

export interface Question {
  id: string;
  title: string;
  category: "DSA" | "System Design" | "DBMS" | "OS" | "Computer Networks" | "HR" | "Behavioral" | "Theory";
  type: "coding" | "theory";
  difficulty: "Easy" | "Medium" | "Hard";
  company: string;
}
