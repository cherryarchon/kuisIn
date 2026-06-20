/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Calendar, Trash2, Award, ChevronDown, ChevronUp, Clock, AlertCircle, RefreshCw, Eye, BookOpenCheck } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Quiz } from '../types.js';

interface QuizHistoryViewProps {
  onRetake: (quiz: { title: string; questions: any[] }) => void;
  refreshTrigger: number;
}

export default function QuizHistoryView({ onRetake, refreshTrigger }: QuizHistoryViewProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  // Keep track of which historical card is expanded for review
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [isDeletingId, setIsDeletingId] = useState<number | null>(null);

  useEffect(() => {
    loadQuizHistory();
  }, [refreshTrigger]);

  const loadQuizHistory = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const response = await fetch('/api/quizzes');
      if (!response.ok) {
        throw new Error("Could not load historical records from backend API.");
      }
      const data = await response.json();
      setQuizzes(data);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to connect to backend server channels.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation(); // Avoid expanding card
    if (!confirm("Are you sure you want to permanently delete this quiz attempt from history?")) return;

    setIsDeletingId(id);
    try {
      const response = await fetch(`/api/quizzes/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error("Unable to delete selected historical index.");
      }
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
      if (expandedId === id) setExpandedId(null);
    } catch (err: any) {
      alert(err.message || "Failed to delete attempt.");
    } finally {
      setIsDeletingId(null);
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return isoString;
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  return (
    <div id="quiz-history-widget" className="space-y-6 text-left">
      <div className="flex justify-between items-center bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-600" />
            <span>Quiz History</span>
          </h2>
          <p className="text-slate-500 text-xs mt-0.5">Browse past quiz performance, review question sheets, or click any quiz to test yourself again.</p>
        </div>
        <button
          id="btn-refresh-history"
          onClick={loadQuizHistory}
          disabled={isLoading}
          className="p-2 border border-slate-200 hover:border-slate-350 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors"
          title="Refresh history logs"
        >
          <RefreshCw className={`w-4 h-4 text-slate-600 ${isLoading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {isLoading && quizzes.length === 0 ? (
        <div id="history-loading-spinner" className="flex flex-col items-center justify-center py-16 space-y-3">
          <div className="w-10 h-10 rounded-full border-4 border-slate-200 border-t-blue-600 animate-spin" />
          <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Loading history archives...</p>
        </div>
      ) : errorMsg ? (
        <div id="history-error" className="bg-red-50 border border-red-200 rounded-xl p-5 text-center space-y-2">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <h4 className="font-bold text-red-900 text-sm">Failed to Sync History</h4>
          <p className="text-red-800 text-xs leading-relaxed max-w-md mx-auto">{errorMsg}</p>
          <button 
            id="retry-history-load"
            onClick={loadQuizHistory} 
            className="px-4 py-2 bg-red-105 hover:bg-red-205 text-red-800 text-xs font-bold rounded-lg transition-colors cursor-pointer"
          >
            Retry Connection Link
          </button>
        </div>
      ) : quizzes.length === 0 ? (
        <div id="history-empty" className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4 shadow-sm">
          <div className="inline-block p-4 bg-slate-50 text-slate-400 rounded-xl border border-slate-200">
            <BookOpenCheck className="w-10 h-10 text-slate-300" />
          </div>
          <div className="space-y-1">
            <h3 className="font-bold text-slate-900 text-base">No Quizzes Logged Yet</h3>
            <p className="text-slate-500 text-xs max-w-sm mx-auto leading-normal">
              Once you compile study materials and answer an AI-generated exam, the summary and worksheet will appear here.
            </p>
          </div>
        </div>
      ) : (
        <div id="history-listing" className="space-y-4">
          {quizzes.map((quiz) => {
            const isExpanded = expandedId === quiz.id;
            const scorePercentage = Math.round((quiz.score / quiz.totalQuestions) * 100);

            return (
              <div
                id={`history-card-${quiz.id}`}
                key={quiz.id}
                className={`bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden hover:shadow-md transition-all duration-300 ${
                  isExpanded ? 'ring-1 ring-blue-100 border-blue-200' : ''
                }`}
              >
                {/* Summary Header Block - Clickable to expand */}
                <div 
                  id={`history-row-${quiz.id}`}
                  onClick={() => toggleExpand(quiz.id)}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-1.5 flex-1 text-left min-w-0">
                    <h3 className="font-bold text-slate-900 text-sm md:text-base leading-snug truncate pr-6" title={quiz.title}>
                      {quiz.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400 font-medium">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDate(quiz.createdAt)}</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Award className="w-3.5 h-3.5 text-slate-400" />
                        <span>{quiz.totalQuestions} questions</span>
                      </span>
                    </div>
                  </div>

                  {/* Accompany Score visualization & Actions */}
                  <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                    <div className="text-left md:text-right shrink-0">
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Score Grade</p>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className={`text-lg font-black ${
                          scorePercentage >= 80 ? 'text-emerald-600' : (scorePercentage >= 50 ? 'text-blue-600' : 'text-red-500')
                        }`}>
                          {quiz.score}/{quiz.totalQuestions}
                        </span>
                        <span className="text-xs text-slate-400">({scorePercentage}%)</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {/* Retake Button */}
                      <button
                        id={`btn-retake-${quiz.id}`}
                        onClick={() => onRetake(quiz)}
                        className="p-2 hover:bg-blue-50 text-blue-600 rounded-lg border border-slate-100 hover:border-blue-100 transition-colors cursor-pointer"
                        title="Retake Quiz Exam"
                      >
                        <RefreshCw className="w-4 h-4" />
                      </button>

                      {/* Delete Button */}
                      <button
                        id={`btn-delete-${quiz.id}`}
                        onClick={(e) => handleDelete(e, quiz.id)}
                        disabled={isDeletingId === quiz.id}
                        className="p-2 hover:bg-red-50 text-slate-400 hover:text-red-500 rounded-lg border border-slate-100 hover:border-red-100 transition-colors cursor-pointer disabled:opacity-55"
                        title="Delete from history"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      {/* Expand Toggle */}
                      <button
                        id={`btn-toggle-${quiz.id}`}
                        onClick={() => toggleExpand(quiz.id)}
                        className="p-2 hover:bg-slate-50 text-slate-400 hover:text-slate-650 rounded-lg transition-all cursor-pointer"
                      >
                        {isExpanded ? <ChevronUp className="w-4.5 h-4.5" /> : <ChevronDown className="w-4.5 h-4.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Expanded worksheet review panel */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      id={`expanded-review-panel-${quiz.id}`}
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.25 }}
                      className="border-t border-slate-205 bg-slate-50/40"
                    >
                      <div className="p-5 md:p-6 space-y-4">
                        <div className="flex items-center gap-2 border-b border-slate-150 pb-3">
                          <Eye className="w-4 h-4 text-blue-600 font-semibold" />
                          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-800">Review Questions Sheet</h4>
                        </div>

                        <div className="space-y-4">
                          {quiz.questions.map((q, qIndex) => {
                            const userAnswer = quiz.userAnswers?.[qIndex];
                            const isCorrect = userAnswer === q.correctAnswer;

                            return (
                              <div id={`hist-review-q-${quiz.id}-${qIndex}`} key={qIndex} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-sm">
                                <div className="flex items-start justify-between gap-4">
                                  <h5 className="font-bold text-sm text-slate-800 leading-snug">
                                    {qIndex + 1}. {q.question}
                                  </h5>
                                  <span className={`shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md flex items-center gap-0.5 ${
                                    isCorrect ? 'bg-emerald-50 text-emerald-700 border border-emerald-150' : 'bg-red-50 text-red-700 border border-red-155'
                                  }`}>
                                    {isCorrect ? 'Correct' : 'Missed'}
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                                  <div className="p-2 bg-slate-50 rounded-lg">
                                    <span className="text-slate-400 block uppercase text-[8px] font-bold">Your Selection:</span>
                                    <span className="font-semibold text-slate-700">{userAnswer || "N/A"}</span>
                                  </div>
                                  <div className="p-2 bg-emerald-50 text-emerald-950 rounded-lg">
                                    <span className="text-emerald-600 block uppercase text-[8px] font-bold">Correct Choice:</span>
                                    <span className="font-semibold">{q.correctAnswer}</span>
                                  </div>
                                </div>

                                <p className="text-xs text-slate-600 leading-relaxed pt-1">
                                  <strong className="text-slate-700 font-bold">Concept Explains:</strong> {q.explanation}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
