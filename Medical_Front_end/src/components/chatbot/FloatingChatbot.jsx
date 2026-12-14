import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, X, Maximize2, Sparkles } from 'lucide-react';
import ChatInterface from './ChatInterface';

const FloatingChatbot = () => {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Hide floating widget on the dedicated full-page assistant route
  if (location.pathname === '/assistant') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40">
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[410px] h-[540px] max-h-[82dvh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold leading-tight truncate flex items-center gap-1">
                  Medicare Smart AI
                  <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                </h3>
                <p className="text-[10px] text-blue-100 truncate">
                  Short answers · Medicine info · All languages
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/assistant');
                }}
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors"
                title="Open full screen assistant"
                aria-label="Open full screen assistant"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-blue-100 hover:text-white hover:bg-white/15 transition-colors"
                title="Close chat"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <ChatInterface compact />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex items-center gap-2.5 px-4 py-3 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-blue-300"
          aria-label="Open Medicare Smart AI Chatbot"
        >
          <div className="relative">
            <Bot className="w-5 h-5" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-blue-600" />
          </div>
          <span className="text-xs font-semibold tracking-wide hidden sm:inline">
            Ask Medicare AI
          </span>
        </button>
      )}
    </div>
  );
};

export default FloatingChatbot;
