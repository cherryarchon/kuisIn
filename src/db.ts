import pg from 'pg';
import { Quiz, DatabaseStatus } from './types.js';

const { Pool } = pg;

// Global memory fallback to store quizzes if Postgres is unavailable
let memoryQuizzes: Quiz[] = [];
let memoryIdCounter = 1;

let pool: pg.Pool | null = null;
let dbStatus: DatabaseStatus = {
  connected: false,
  type: 'memory',
  databaseUrlProvided: false,
};

export async function initializeDatabase() {
  const dbUrl = process.env.DATABASE_URL;

  if (!dbUrl) {
    console.warn('⚠️ No DATABASE_URL found in environment variables. Falling back to in-memory mode.');
    dbStatus = {
      connected: false,
      type: 'memory',
      databaseUrlProvided: false,
      error: 'DATABASE_URL environment variable is not defined.',
    };
    return;
  }

  dbStatus.databaseUrlProvided = true;

  try {
    pool = new Pool({
      connectionString: dbUrl,
      // 5-second connection timeout, so the server startup doesn't hang indefinitely
      connectionTimeoutMillis: 5000,
    });

    // Test connection
    const client = await pool.connect();
    console.log('✅ Connected to PostgreSQL successfully!');
    client.release();

    dbStatus.connected = true;
    dbStatus.type = 'postgres';
    dbStatus.error = undefined;

    // Create table if it doesn't exist
    await pool.query(`
      CREATE TABLE IF NOT EXISTS kuisin_quizzes (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL,
        score INTEGER NOT NULL,
        total_questions INTEGER NOT NULL,
        questions JSONB NOT NULL,
        user_answers JSONB
      );
    `);
    console.log('✅ Database table "kuisin_quizzes" verified/created successfully.');
  } catch (err: any) {
    console.error('❌ Failed to connect to PostgreSQL:', err.message);
    dbStatus = {
      connected: false,
      type: 'memory',
      databaseUrlProvided: true,
      error: `PostgreSQL Connection Failed: ${err.message || err}`,
    };
    // Clean up pool if initialized
    if (pool) {
      await pool.end().catch(() => {});
      pool = null;
    }
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  return dbStatus;
}

export async function fetchQuizzes(): Promise<Quiz[]> {
  if (dbStatus.type === 'postgres' && pool) {
    try {
      const result = await pool.query(`
        SELECT id, title, created_at as "createdAt", score, total_questions as "totalQuestions", 
               questions, user_answers as "userAnswers"
        FROM kuisin_quizzes
        ORDER BY created_at DESC
      `);
      return result.rows.map(row => ({
        id: row.id,
        title: row.title,
        createdAt: new Date(row.createdAt).toISOString(),
        score: row.score,
        totalQuestions: row.totalQuestions,
        questions: typeof row.questions === 'string' ? JSON.parse(row.questions) : row.questions,
        userAnswers: row.userAnswers ? (typeof row.userAnswers === 'string' ? JSON.parse(row.userAnswers) : row.userAnswers) : undefined,
      }));
    } catch (err: any) {
      console.error('❌ database query failed. Falling back to memory quizzes:', err.message);
      // Dynamically demote status to show connection error, but don't crash
      dbStatus.connected = false;
      dbStatus.error = `Database Query Failed: ${err.message}`;
      return memoryQuizzes;
    }
  }
  return [...memoryQuizzes].reverse();
}

export async function saveQuizToDb(quiz: Omit<Quiz, 'id'>): Promise<Quiz> {
  if (dbStatus.type === 'postgres' && pool) {
    try {
      const result = await pool.query(
        `INSERT INTO kuisin_quizzes (title, score, total_questions, questions, user_answers)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, created_at as "createdAt"`,
        [
          quiz.title,
          quiz.score,
          quiz.totalQuestions,
          JSON.stringify(quiz.questions),
          quiz.userAnswers ? JSON.stringify(quiz.userAnswers) : null,
        ]
      );
      const inserted = result.rows[0];
      return {
        ...quiz,
        id: inserted.id,
        createdAt: new Date(inserted.createdAt).toISOString(),
      };
    } catch (err: any) {
      console.error('❌ Failed to save quiz to PostgreSQL. Saving to memory:', err.message);
      dbStatus.connected = false;
      dbStatus.error = `Save Failed: ${err.message}. Quiz was saved in transient memory instead.`;
    }
  }

  // Memory fallback
  const newQuiz: Quiz = {
    id: memoryIdCounter++,
    title: quiz.title,
    createdAt: new Date().toISOString(),
    score: quiz.score,
    totalQuestions: quiz.totalQuestions,
    questions: quiz.questions,
    userAnswers: quiz.userAnswers,
  };
  memoryQuizzes.push(newQuiz);
  return newQuiz;
}

export async function deleteQuizFromDb(id: number): Promise<boolean> {
  if (dbStatus.type === 'postgres' && pool) {
    try {
      const result = await pool.query('DELETE FROM kuisin_quizzes WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    } catch (err: any) {
      console.error('❌ Failed to delete quiz from PostgreSQL:', err.message);
      dbStatus.connected = false;
      dbStatus.error = `Delete Failed: ${err.message}`;
      return false;
    }
  }

  const index = memoryQuizzes.findIndex(q => q.id === id);
  if (index !== -1) {
    memoryQuizzes.splice(index, 1);
    return true;
  }
  return false;
}
