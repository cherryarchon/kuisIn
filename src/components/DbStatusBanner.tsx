/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Database, FileText, CheckCircle, AlertTriangle, RefreshCw, Info } from 'lucide-react';
import { DatabaseStatus } from '../types.js';

interface DbStatusBannerProps {
  status: DatabaseStatus | null;
  loading: boolean;
  onRefresh: () => void;
}

export default function DbStatusBanner({ status, loading, onRefresh }: DbStatusBannerProps) {
  if (!status) return null;

  return (
    <div id="db-status-banner-container" className="mb-6">
      {status.connected ? (
        <div id="db-status-connected" className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-emerald-800 text-sm shadow-xs transition-all duration-300">
          <div className="flex items-center gap-2.5">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <Database className="w-4 h-4 text-emerald-600" />
            <span>
              <strong>KuisIn Database Connected:</strong> Secure PostgreSQL storage is online. Your quizzes are saved permanently.
            </span>
          </div>
          <button 
            id="db-refresh-btn-connected"
            onClick={onRefresh} 
            disabled={loading}
            className="p-1 hover:bg-emerald-100 rounded-md transition-colors"
            title="Refresh connection status"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      ) : (
        <div id="db-status-disconnected" className="bg-amber-50 border border-amber-200 rounded-xl p-4 shadow-xs transition-all duration-300">
          <div className="flex items-start justify-between">
            <div className="flex gap-3">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-700 shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h4 className="font-semibold text-amber-900 text-sm flex items-center gap-1.5">
                  Running in Demo Mode (In-Memory Fallback)
                </h4>
                <p className="text-amber-800 text-xs leading-relaxed max-w-4xl">
                  {status.databaseUrlProvided ? (
                    <>
                      <strong>PostgreSQL is unreachable:</strong> {status.error || 'Connection timed out.'} 
                      <br />
                      This happens when the database credentials are not fully set or the service is offline. 
                    </>
                  ) : (
                    <>
                      <strong>PostgreSQL database is not configured yet.</strong> We will fallback to server memory.
                      The quizzes you generate will persist during active server runtimes, but might be lost on restarts.
                    </>
                  )}
                  <br />
                  <span className="inline-block mt-1 font-medium text-amber-950">
                    💡 KuisIn is fully usable! You can generate, complete, and review quizzes right now.
                  </span>
                </p>
              </div>
            </div>
            
            <button 
              id="db-refresh-btn-disconnected"
              onClick={onRefresh} 
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-100 hover:bg-amber-200 disabled:opacity-50 text-amber-800 text-xs font-medium rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Retry Connection</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
