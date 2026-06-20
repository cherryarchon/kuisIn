/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctAnswer: string; // Exact text matching one of the options
  explanation: string;
}

export interface Quiz {
  id: number;
  title: string;
  createdAt: string;
  score: number;
  totalQuestions: number;
  questions: Question[];
  userAnswers?: string[]; // Holds the option chosen for each question
}

export interface DatabaseStatus {
  connected: boolean;
  type: 'postgres' | 'memory';
  error?: string;
  databaseUrlProvided: boolean;
}
