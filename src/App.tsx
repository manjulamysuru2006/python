/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import type { User } from "firebase/auth";
import { onAuthStateChanged, doc, getDoc, setDoc, auth, db } from "./firebase";
import { UserProfile } from "./types";
import Navbar from "./components/Navbar";
import Login from "./pages/Login";
import Onboarding from "./pages/Onboarding";
import Dashboard from "./pages/Dashboard";
import InterviewPrep from "./pages/InterviewPrep";
import MockInterview from "./pages/MockInterview";
import Results from "./pages/Results";
import SkillGapAnalysis from "./pages/SkillGapAnalysis";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const docRef = doc(db, "users", firebaseUser.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          // New user
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || "",
            displayName: firebaseUser.displayName || "",
            onboarded: false,
            targetCompanies: [],
            totalInterviews: 0,
            averageScore: 0,
            dailyProgress: 0,
            solvedQuestions: [],
            createdAt: new Date().toISOString(),
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  return (
    <Router>
      <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
        {user && <Navbar user={user} profile={profile} />}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <Routes>
            <Route path="/login" element={!user ? <Login /> : <Navigate to={profile?.onboarded ? "/dashboard" : "/onboarding"} />} />
            
            <Route path="/onboarding" element={user ? <Onboarding profile={profile} setProfile={setProfile} /> : <Navigate to="/login" />} />
            
            <Route path="/dashboard" element={user && profile?.onboarded ? <Dashboard profile={profile} /> : <Navigate to={user ? "/onboarding" : "/login"} />} />
            
            <Route path="/skill-gap" element={user && profile?.onboarded ? <SkillGapAnalysis profile={profile} setProfile={setProfile} /> : <Navigate to="/login" />} />
            
            <Route path="/interview-prep" element={user && profile?.onboarded ? <InterviewPrep profile={profile} /> : <Navigate to="/login" />} />
            
            <Route path="/mock-interview" element={user && profile?.onboarded ? <MockInterview profile={profile} /> : <Navigate to="/login" />} />
            
            <Route path="/results/:id" element={user && profile?.onboarded ? <Results user={user} /> : <Navigate to="/login" />} />

            <Route path="/" element={<Navigate to={user ? (profile?.onboarded ? "/dashboard" : "/onboarding") : "/login"} />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

