/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { BookMarked, History, Sparkles, Database, PlusCircle, HelpCircle } from 'lucide-react';
import DbStatusBanner from './components/DbStatusBanner.js';
import NewQuizCreator from './components/NewQuizCreator.js';
import ActiveQuizRunner from './components/ActiveQuizRunner.js';
import QuizHistoryView from './components/QuizHistoryView.js';
import { DatabaseStatus, Quiz, Question } from './types.js';

export default function App() {
  const [activeTab, setActiveTab] = useState<'new_quiz' | 'history'>('new_quiz');
  const [activeQuiz, setActiveQuiz] = useState<{ title: string; questions: Question[] } | null>(null);
  
  // Database health states
  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [isLoadingDb, setIsLoadingDb] = useState<boolean>(false);
  const [refreshHistoryCount, setRefreshHistoryCount] = useState<number>(0);

  useEffect(() => {
    fetchDbStatus();
  }, []);

  const fetchDbStatus = async () => {
    setIsLoadingDb(true);
    try {
      const response = await fetch('/api/db-status');
      if (response.ok) {
        const status = await response.json();
        setDbStatus(status);
      } else {
        setDbStatus({
          connected: false,
          type: 'memory',
          databaseUrlProvided: false,
          error: 'Backend API returned error code.'
        });
      }
    } catch (err: any) {
      console.error(err);
      setDbStatus({
        connected: false,
        type: 'memory',
        databaseUrlProvided: false,
        error: 'Backend connection lost.'
      });
    } finally {
      setIsLoadingDb(false);
    }
  };

  const handleQuizGenerated = (quizData: { title: string; questions: Question[] }) => {
    setActiveQuiz(quizData);
    setActiveTab('new_quiz');
  };

  const handleRetakeQuiz = (historicQuiz: { title: string; questions: Question[] }) => {
    setActiveQuiz({
      title: historicQuiz.title,
      questions: historicQuiz.questions
    });
    setActiveTab('new_quiz');
  };

  const handleQuizCompleted = () => {
    // Increment count to trigger history view reload silently
    setRefreshHistoryCount((prev) => prev + 1);
  };

  return (
    <div id="kuisin-app-shell" className="min-h-screen bg-slate-50/50 flex flex-col">
      {/* Universal header navigation */}
      <header id="kuisin-header" className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-gray-100/80 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between gap-6">
          
          {/* Logo Brand */}
          <div 
            id="brand-logo" 
            onClick={() => { setActiveTab('new_quiz'); setActiveQuiz(null); }}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="p-2.5 bg-blue-600 group-hover:bg-blue-700 text-white rounded-2xl shadow-md shadow-blue-500/10 transition-colors">
              <BookMarked className="w-5.5 h-5.5" />
            </div>
            <div className="text-left leading-tight">
              <h1 className="text-xl font-extrabold text-gray-950 tracking-tight flex items-center gap-1.5 font-display">
                <span>KuisIn</span>
                <span className="text-[10px] uppercase tracking-widest font-black bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded-md">
                  AI
                </span>
              </h1>
              <p className="text-[10px] text-gray-400 font-medium tracking-wide">Lecture Quiz Generator</p>
            </div>
          </div>

          {/* Navigation links styled as pills */}
          <nav id="navbar-links" className="flex bg-gray-50 border border-gray-200/80 p-1 rounded-2xl gap-1">
            <button
              id="nav-btn-new-quiz"
              onClick={() => setActiveTab('new_quiz')}
              className={`px-4 py-2 text-xs md:text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'new_quiz'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>New Quiz</span>
            </button>
            <button
              id="nav-btn-history"
              onClick={() => setActiveTab('history')}
              className={`px-4 py-2 text-xs md:text-sm font-semibold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>History</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Body Content with consistent padding */}
      <main id="kuisin-viewport" className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 md:py-8">
        
        {/* Dynamic Database Status Info strip */}
        <DbStatusBanner 
          status={dbStatus} 
          loading={isLoadingDb} 
          onRefresh={fetchDbStatus} 
        />

        <div id="view-transitions-wrapper">
          <AnimatePresence mode="wait">
            {activeTab === 'new_quiz' ? (
              <motion.div
                id="tab-view-new-quiz"
                key="new_quiz"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
              >
                {activeQuiz ? (
                  <ActiveQuizRunner 
                    quiz={activeQuiz} 
                    onQuit={() => setActiveQuiz(null)}
                    onCompleted={handleQuizCompleted}
                  />
                ) : (
                  <NewQuizCreator 
                    onQuizGenerated={handleQuizGenerated}
                    isLoadingDb={isLoadingDb}
                    dbConnected={dbStatus?.connected || false}
                  />
                )}
              </motion.div>
            ) : (
              <motion.div
                id="tab-view-history"
                key="history"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                transition={{ duration: 0.25 }}
              >
                <QuizHistoryView 
                  onRetake={handleRetakeQuiz}
                  refreshTrigger={refreshHistoryCount}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer Branding credits */}
      <footer id="kuisin-footer" className="bg-white border-t border-gray-100 py-6 text-center text-xs text-gray-400 mt-12 shrink-0">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 KuisIn. Powered by Gemini 3.5 Flash & PostgreSQL.</p>
          <p className="flex items-center gap-1">
            <span>Crafted for Student & Lecturer Productivity</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
