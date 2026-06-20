/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, XCircle, ArrowRight, ArrowLeft, RotateCcw, Award, Calendar, FileCheck2, HelpCircle } from 'lucide-react';
import { Question, Quiz } from '../types.js';

interface ActiveQuizRunnerProps {
  quiz: { title: string; questions: Question[] };
  onQuit: () => void;
  onCompleted: () => void;
}

export default function ActiveQuizRunner({ quiz, onQuit, onCompleted }: ActiveQuizRunnerProps) {
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState<boolean>(false);
  
  // Results DB Saving Status
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  const totalQuestions = quiz.questions.length;
  const currentQuestion = quiz.questions[currentIdx];
  const userChoice = selectedAnswers[currentIdx];
  const isQuestionAnswered = userChoice !== undefined;

  // Calculate score on the fly
  const correctCount = quiz.questions.reduce((acc, q, index) => {
    return acc + (selectedAnswers[index] === q.correctAnswer ? 1 : 0);
  }, 0);

  // Auto-save quiz attempt to backend once the score and results are unlocked
  useEffect(() => {
    if (showResults) {
      saveQuizAttempt();
    }
  }, [showResults]);

  const saveQuizAttempt = async () => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      // Map userSelectedAnswers order
      const answersArray = quiz.questions.map((_, idx) => selectedAnswers[idx] || "");

      const response = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: quiz.title,
          score: correctCount,
          totalQuestions: totalQuestions,
          questions: quiz.questions,
          userAnswers: answersArray,
        })
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "Failed to log quiz record to database.");
      }

      setSaveSuccess(true);
      // Notify parent history is worth refreshing
      onCompleted();
    } catch (err: any) {
      console.error(err);
      setSaveError(err.message || "Unreachable Database. Attempt cached in-memory.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSelectOption = (option: string) => {
    if (isQuestionAnswered) return; // Prevent clicking after locked
    
    setSelectedAnswers((prev) => ({
      ...prev,
      [currentIdx]: option
    }));
  };

  const handleNext = () => {
    if (currentIdx < totalQuestions - 1) {
      setCurrentIdx((prev) => prev + 1);
    } else {
      setShowResults(true);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((prev) => prev - 1);
    }
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setCurrentIdx(0);
    setShowResults(false);
    setSaveSuccess(false);
    setSaveError(null);
  };

  const scorePercentage = Math.round((correctCount / totalQuestions) * 100);

  // Get Score visual attributes
  const getScoreVerdict = () => {
    if (scorePercentage === 100) return { title: "Perfect Score! 🏆", sub: "Brilliant, you have mastered all key components of the material!", color: "text-emerald-600 bg-emerald-50 border-emerald-100" };
    if (scorePercentage >= 80) return { title: "Outstanding Work! 🌟", sub: "Fantastic understanding! You've got an excellent grasp is this area.", color: "text-blue-600 bg-blue-50 border-blue-100" };
    if (scorePercentage >= 50) return { title: "Good Attempt! 👍", sub: "Keen insight, but you can strengthen your knowledge on the missed ones.", color: "text-amber-600 bg-amber-50 border-amber-100" };
    return { title: "Keep Reviewing 📚", sub: "Don't discourage! Read through explanations and try again to improve.", color: "text-red-600 bg-red-50 border-red-100" };
  };

  const verdict = getScoreVerdict();

  return (
    <div id="quiz-runner-widget" className="w-full space-y-6">
      {/* Top control header */}
      <div className="flex items-center justify-between bg-white border border-gray-100 rounded-2xl px-5 py-4 shadow-xs">
        <div className="text-left">
          <p className="text-xs uppercase tracking-wider font-extrabold text-blue-600">Active Test Canvas</p>
          <h3 className="font-bold text-gray-900 text-sm max-w-[250px] md:max-w-xl truncate mt-0.5" title={quiz.title}>
            {quiz.title}
          </h3>
        </div>
        <button
          id="btn-quit-quiz"
          onClick={onQuit}
          className="text-xs font-semibold px-4 py-2 border border-slate-200 hover:border-red-200 hover:bg-red-50 hover:text-red-600 rounded-xl cursor-pointer transition-all shrink-0"
        >
          Exit Session
        </button>
      </div>

      {!showResults ? (
        <div id="active-quiz-game-panel" className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden text-left">
          {/* Top header strip from Clean Minimalism */}
          <div className="bg-blue-600 p-4 text-white flex justify-between items-center">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold bg-white/20 px-2.5 py-1 rounded">
                Question {currentIdx + 1} of {totalQuestions}
              </span>
              <span className="text-sm font-medium max-w-[180px] md:max-w-md truncate">
                {quiz.title}
              </span>
            </div>
            <div className="text-xs font-bold uppercase tracking-widest opacity-80 hidden sm:block">Active Quiz</div>
          </div>

          <div className="p-6 md:p-8 flex flex-col gap-6">
            <h2 className="text-xl font-bold leading-tight text-slate-800">
              {currentQuestion.question}
            </h2>

            {/* MCQ Option Grid */}
            <div className="grid grid-cols-1 gap-3">
              {currentQuestion.options.map((option, idx) => {
                const isSelected = userChoice === option;
                const isCorrect = currentQuestion.correctAnswer === option;
                
                // Style derivation based on locking state
                let optionStyle = "border-2 border-slate-100 text-slate-600 hover:bg-slate-50 cursor-pointer text-sm font-medium";
                let badgeIcon = null;

                if (isQuestionAnswered) {
                  if (isCorrect) {
                     optionStyle = "border-2 border-green-500 bg-green-50 text-green-700 font-bold";
                     badgeIcon = (
                       <svg className="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                         <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                       </svg>
                     );
                  } else if (isSelected) {
                     optionStyle = "border-2 border-red-500 bg-red-50 text-red-700 font-bold";
                     badgeIcon = (
                       <svg className="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 20 20">
                         <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 00-1.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clip-rule="evenodd" />
                       </svg>
                     );
                  } else {
                     optionStyle = "border-2 border-slate-100 text-slate-600 opacity-50";
                  }
                }

                const prefix = String.fromCharCode(65 + idx) + ". "; // A. , B. , etc.

                return (
                  <button
                    id={`opt-btn-${idx}`}
                    key={idx}
                    type="button"
                    onClick={() => handleSelectOption(option)}
                    disabled={isQuestionAnswered}
                    className={`w-full text-left p-4 rounded-xl flex items-center justify-between gap-4 transition-all duration-150 ${optionStyle}`}
                  >
                    <span>{prefix}{option}</span>
                    <div className="shrink-0 flex items-center justify-center">
                      {badgeIcon}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Smooth explanation panel */}
            <AnimatePresence>
              {isQuestionAnswered && (
                <motion.div
                  id={`explanation-panel-${currentIdx}`}
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className="overflow-hidden"
                >
                  {/* Clean Minimalist explanation box */}
                  <div className="mt-2 bg-blue-50 border border-blue-100 rounded-xl p-4 flex gap-3 text-left">
                    <div className="text-blue-600 shrink-0 mt-0.5">
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clip-rule="evenodd" />
                      </svg>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-blue-900 uppercase tracking-tight mb-1">AI Explanation</h4>
                      <p className="text-xs leading-relaxed text-blue-800">
                        {currentQuestion.explanation}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Steppers & next controls Footer */}
            <div className="flex justify-between items-center border-t border-slate-150 mt-4 pt-6">
              <button
                id="stepper-btn-back"
                onClick={handlePrev}
                disabled={currentIdx === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 hover:border-slate-350 disabled:opacity-40 text-sm text-slate-700 font-semibold cursor-pointer transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>

              <button
                id="stepper-btn-next"
                onClick={handleNext}
                disabled={!isQuestionAnswered}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-sm text-white font-bold rounded-xl cursor-pointer transition-all duration-200"
              >
                <span>{currentIdx === totalQuestions - 1 ? 'Finish & Check Score' : 'Next Question'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Quiz Finished View */
        <div id="results-dashboard-panel" className="bg-white border border-slate-200 rounded-2xl p-6 md:p-8 shadow-sm text-center max-w-3xl mx-auto space-y-6">
          <div className="space-y-4">
            <div className="inline-block p-4 bg-blue-50 text-blue-600 rounded-xl">
              <Award className="w-12 h-12" />
            </div>
            
            <div className="space-y-1">
              <span className="text-xs uppercase font-extrabold text-blue-600 tracking-wider">Exam Summary</span>
              <h2 className="text-2xl font-extrabold text-slate-900">Quiz Completed</h2>
            </div>
          </div>

          {/* Visual Score Rings */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center bg-slate-50 rounded-xl p-6 border border-slate-200">
            <div className="md:col-span-5 flex flex-col items-center justify-center space-y-2 py-4 border-b md:border-b-0 md:border-r border-slate-200">
              <div className="relative flex items-center justify-center w-32 h-32 rounded-full border-8 border-slate-100 bg-white shadow-xs">
                {/* SVG Ring representing percentage completeness */}
                <svg className="absolute w-full h-full transform -rotate-90">
                  <circle
                    cx="64"
                    cy="64"
                    r="48"
                    strokeWidth="8"
                    stroke={scorePercentage >= 50 ? "#10b981" : "#ef4444"}
                    fill="transparent"
                    strokeDasharray="301.6"
                    strokeDashoffset={301.6 - (301.6 * scorePercentage) / 100}
                    strokeLinecap="round"
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>
                <div className="text-center">
                  <p className="text-3xl font-extrabold text-slate-900">{correctCount}/{totalQuestions}</p>
                  <p className="text-[10px] uppercase font-bold text-slate-400 mt-0.5">Correct</p>
                </div>
              </div>
              <p className="text-sm font-bold text-slate-800 mt-2">{scorePercentage}% Score Grade</p>
            </div>

            <div className={`md:col-span-12 lg:col-span-7 p-4 border rounded-xl text-left space-y-1.5 ${verdict.color}`}>
              <h4 className="font-extrabold text-sm md:text-base flex items-center gap-1">
                {verdict.title}
              </h4>
              <p className="text-xs md:text-sm leading-relaxed font-medium">
                {verdict.sub}
              </p>
            </div>
          </div>

          {/* Database Synchronization Status Bar */}
          <div id="results-sync-status" className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between text-left">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl border border-slate-200">
                <FileCheck2 className="w-5 h-5 text-slate-600" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-slate-800">History Log Integration</p>
                <p className="text-[11px] text-slate-500">
                  {isSaving 
                    ? 'Saving your quiz attempts securely...' 
                    : (saveSuccess 
                        ? 'Successfully archived results to database history!' 
                        : `Database unavailable: ${saveError || 'attempt loaded cached locally'}`)}
                </p>
              </div>
            </div>
            
            <div className="shrink-0">
              {isSaving ? (
                <div className="w-4 h-4 border-2 border-gray-200 border-t-blue-600 rounded-full animate-spin" />
              ) : (saveSuccess ? (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 border border-emerald-100 rounded-md">🟢 Sync Safe</span>
              ) : (
                <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 border border-amber-100 rounded-md">⚠️ Cache Only</span>
              ))}
            </div>
          </div>

          {/* Review Question List */}
          <div className="space-y-4 text-left">
            <h3 className="text-lg font-bold text-slate-900 px-1">Detailed Worksheet Review</h3>
            <div className="space-y-4">
              {quiz.questions.map((q, index) => {
                const isUserCorrect = selectedAnswers[index] === q.correctAnswer;
                return (
                  <div id={`review-card-${index}`} key={index} className="border border-slate-200 rounded-xl p-4 bg-white space-y-3.5 shadow-sm">
                    <div className="flex items-start gap-2 justify-between">
                      <h4 className="font-bold text-sm text-slate-800 leading-snug">
                        {index + 1}. {q.question}
                      </h4>
                      <span className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 ${
                        isUserCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                      }`}>
                        {isUserCorrect ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Correct</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Incorrect</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                      <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                        <span className="text-slate-400 block font-medium uppercase text-[9px] tracking-wider mb-0.5">Your Choice:</span>
                        <span className="font-semibold text-slate-700">{selectedAnswers[index] || "Unanswered"}</span>
                      </div>
                      <div className="p-2 bg-emerald-50 text-emerald-950 rounded-lg border border-emerald-100">
                        <span className="text-emerald-600 block font-medium uppercase text-[9px] tracking-wider mb-0.5">Correct Choice:</span>
                        <span className="font-semibold">{q.correctAnswer}</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 leading-normal bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <strong>Rationale:</strong> {q.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Steppers footer */}
          <div className="flex flex-col sm:flex-row gap-3 pt-6 border-t border-slate-200">
            <button
              id="btn-results-retry"
              onClick={handleReset}
              className="flex-1 py-2.5 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 text-slate-700 font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4 text-slate-600" />
              <span>Retake Quiz Workbook</span>
            </button>
            <button
              id="btn-results-new"
              onClick={onQuit}
              className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-lg shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Create Another Quiz</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
