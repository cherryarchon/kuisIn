/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Upload, FileText, Sparkles, BookOpen, Trash2, HelpCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Question } from '../types.js';

interface NewQuizCreatorProps {
  onQuizGenerated: (quiz: { title: string; questions: Question[] }) => void;
  isLoadingDb: boolean;
  dbConnected: boolean;
}

const LOADER_MESSAGES = [
  "Reading your uploaded study notes...",
  "Analyzing key themes, facts, and glossary definitions...",
  "Querying Gemini 3.5 Flash pedagogic brain...",
  "Formulating multiple-choice questions & logic distractors...",
  "Brewing conceptual, educational answer explanations...",
  "Polishing questions for maximum clarity & cognitive testing...",
  "Finalizing KuisIn quiz workbook output..."
];

export default function NewQuizCreator({ onQuizGenerated, isLoadingDb, dbConnected }: NewQuizCreatorProps) {
  const [activeTab, setActiveTab] = useState<'paste' | 'upload'>('paste');
  const [notesText, setNotesText] = useState<string>('');
  
  // File upload states
  const [filePayload, setFilePayload] = useState<{
    base64: string;
    mimeType: string;
    name: string;
  } | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [quizAmount, setQuizAmount] = useState<number>(5);

  // Loading & error states
  const [isGenerating, setIsGenerating] = useState(false);
  const [loaderMsgIdx, setLoaderMsgIdx] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Rotate custom loading messages while generating
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGenerating) {
      interval = setInterval(() => {
        setLoaderMsgIdx((prev) => (prev + 1) % LOADER_MESSAGES.length);
      }, 2500);
    } else {
      setLoaderMsgIdx(0);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  // Handle Drag events
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const selectFileManual = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  // Convert files: text & md parsed to string, PDF is converted to Base64
  const processFile = (file: File) => {
    setIsParsingFile(true);
    setErrorMsg(null);

    const name = file.name;
    const extension = name.split('.').pop()?.toLowerCase();

    if (extension !== 'pdf' && extension !== 'txt' && extension !== 'md') {
      setErrorMsg("Unsupported format! Please upload a PDF (.pdf), Text file (.txt), or Markdown file (.md).");
      setIsParsingFile(false);
      return;
    }

    const reader = new FileReader();

    if (extension === 'pdf') {
      reader.readAsDataURL(file);
      reader.onload = () => {
        const resultString = reader.result as string;
        const base64Content = resultString.split(',')[1];
        setFilePayload({
          base64: base64Content,
          mimeType: 'application/pdf',
          name: name
        });
        setIsParsingFile(false);
      };
      reader.onerror = () => {
        setErrorMsg("Failed to read the PDF file.");
        setIsParsingFile(false);
      };
    } else {
      // txt or md file
      reader.readAsText(file);
      reader.onload = () => {
        const textResult = reader.result as string;
        // Also populate text box in case they want to switch or add more
        setNotesText(textResult);
        setFilePayload({
          base64: btoa(unescape(encodeURIComponent(textResult))),
          mimeType: 'text/plain',
          name: name
        });
        setIsParsingFile(false);
      };
      reader.onerror = () => {
        setErrorMsg("Failed to read text file content.");
        setIsParsingFile(false);
      };
    }
  };

  const clearFile = () => {
    setFilePayload(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // API Call - Quiz Generation
  const handleGenerateQuiz = async () => {
    setErrorMsg(null);

    // Validation
    if (activeTab === 'paste') {
      if (!notesText || notesText.trim().length < 20) {
        setErrorMsg("Material too short! Please paste or type at least 20 characters of notes to build a proper quiz.");
        return;
      }
    } else {
      if (!filePayload) {
        setErrorMsg("Please upload an study document (PDF, TXT, or MD) first.");
        return;
      }
    }

    setIsGenerating(true);

    try {
      const payload: any = {
        amount: quizAmount
      };

      if (activeTab === 'paste') {
        payload.text = notesText;
      } else if (filePayload) {
        if (filePayload.mimeType === 'text/plain') {
          // Send as both text and file base64 for best alignment
          payload.text = notesText;
        } else {
          payload.fileBase64 = filePayload.base64;
          payload.mimeType = filePayload.mimeType;
          payload.fileName = filePayload.name;
        }
      }

      const response = await fetch('/api/generate-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Server returned an error generating quiz.');
      }

      onQuizGenerated(data);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Connecting to Gemini API failed. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div id="new-quiz-creator-widget" className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
      {isGenerating ? (
        <AnimatePresence mode="wait">
          <motion.div 
            id="quiz-gen-loader"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="flex flex-col items-center justify-center py-16 text-center space-y-6"
          >
            <div className="relative">
              <div className="w-20 h-20 rounded-full border-4 border-blue-50 border-t-blue-600 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-blue-500 animate-pulse" />
              </div>
            </div>
            
            <div className="space-y-2 max-w-md">
              <h3 className="text-xl font-bold text-slate-900">Generating Your AI Quiz</h3>
              <p className="text-sm font-medium text-blue-600 min-h-[2.5rem] px-4 animate-fade-in transition-all duration-300">
                "{LOADER_MESSAGES[loaderMsgIdx]}"
              </p>
              <p className="text-xs text-slate-400">This usually takes about 10-15 seconds. Thank you for your patience!</p>
            </div>
          </motion.div>
        </AnimatePresence>
      ) : (
        <div id="quiz-gen-form" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-5.5 h-5.5 text-blue-600 font-bold" />
                <span>Create New Quiz</span>
              </h2>
              <p className="text-slate-500 text-sm mt-1">Upload slides, notes, or essays and let Gemini turn them into an interactive exam instantly.</p>
            </div>

            {/* Quiz length selector */}
            <div className="flex flex-col space-y-1.5 shrink-0">
              <label id="quiz-amount-lbl" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Question Count</label>
              <div className="flex bg-slate-100 p-1 rounded-xl">
                {[5, 10, 15].map((amt) => (
                  <button
                    id={`amt-btn-${amt}`}
                    key={amt}
                    type="button"
                    onClick={() => setQuizAmount(amt)}
                    className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                      quizAmount === amt 
                        ? 'bg-white text-blue-600 shadow-xs' 
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {amt}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Source Tabs */}
          <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl gap-1">
            <button
              id="tab-paste-notes"
              onClick={() => { setActiveTab('paste'); setErrorMsg(null); }}
              className={`py-2.5 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'paste' 
                  ? 'bg-white text-blue-600 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Paste Study Material</span>
            </button>
            <button
              id="tab-upload-document"
              onClick={() => { setActiveTab('upload'); setErrorMsg(null); }}
              className={`py-2.5 text-xs font-bold rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                activeTab === 'upload' 
                  ? 'bg-white text-blue-600 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Upload Document</span>
            </button>
          </div>

          {/* Active Tab View */}
          <div className="min-h-[220px]">
            {activeTab === 'paste' ? (
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs text-slate-400">
                  <span className="font-medium">Type or paste lecture notes, articles, or chapters:</span>
                  <span>{notesText.length} characters</span>
                </div>
                <textarea
                  id="study-notes-text-area"
                  rows={8}
                  value={notesText}
                  onChange={(e) => {
                    setNotesText(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Paste your course syllabus, lecture materials, or study guides here (min 20 characters)..."
                  className="w-full p-4 text-sm bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none transition-all"
                />
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  id="file-element-input"
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileSelect}
                  accept=".pdf,.txt,.md"
                  className="hidden"
                />

                {filePayload ? (
                  <div id="file-attachment-card" className="flex items-center justify-between bg-blue-50/50 border border-blue-100 rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <div className="p-3 bg-blue-500 text-white rounded-xl">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div className="text-left">
                        <p className="font-semibold text-slate-800 text-sm max-w-sm truncate">{filePayload.name}</p>
                        <p className="text-xs text-slate-400">{filePayload.mimeType === 'application/pdf' ? 'Adobe PDF Document' : 'Text File'}</p>
                      </div>
                    </div>
                    <button
                      id="remove-file-attachment"
                      onClick={clearFile}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all cursor-pointer"
                      title="Remove file"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <div
                    id="dropzone-area"
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={selectFileManual}
                    className={`flex flex-col items-center justify-center border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-all duration-300 ${
                      isDragging 
                        ? 'border-blue-500 bg-blue-50/20 scale-[0.99]' 
                        : 'border-slate-200 hover:border-blue-400 hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="p-4 bg-blue-50 text-blue-600 rounded-2xl mb-4">
                      <Upload className="w-7 h-7" />
                    </div>
                    <h4 className="font-semibold text-slate-700 text-sm">Drag & Drop your study notes</h4>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs leading-normal">
                      Accepted file extensions: <strong className="text-slate-600 font-bold">.pdf</strong>, <strong className="text-slate-600 font-bold">.txt</strong>, or <strong className="text-slate-600 font-bold">.md</strong>
                    </p>
                    <button 
                      id="browse-files-btn"
                      type="button"
                      className="mt-4 px-4 py-2 bg-slate-50 border border-slate-200 text-blue-600 text-xs font-semibold rounded-lg hover:bg-slate-100 transition-colors pointer-events-none"
                    >
                      Browse Document files
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Errors View */}
          <AnimatePresence>
            {errorMsg && (
              <motion.div 
                id="creation-error"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-850 text-xs text-left leading-relaxed flex gap-2"
              >
                <div id="err-indicator" className="w-2 h-2 rounded-full bg-red-500 mt-1 shrink-0" />
                <span className="font-medium">{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Action Trigger Button */}
          <button
            id="trigger-generate-btn"
            onClick={handleGenerateQuiz}
            disabled={isParsingFile || isGenerating}
            className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-blue-100 flex items-center justify-center gap-2 cursor-pointer transition-all duration-200"
          >
            <Sparkles className="w-5 h-5 text-white" />
            <span>Generate Quiz</span>
          </button>
        </div>
      )}
    </div>
  );
}
