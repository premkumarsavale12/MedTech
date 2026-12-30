import React, { useRef } from 'react';
import { Sparkles, Pill, Languages, ShieldCheck, MessageSquarePlus } from 'lucide-react';
import ChatInterface from '../../components/chatbot/ChatInterface';

const TOPIC_TEMPLATES = [
  {
    title: 'Medicine Uses Only',
    description: 'Get only what the medicine is used for.',
    prompt: 'What is Paracetamol 500mg used for?'
  },
  {
    title: 'Side Effects Only',
    description: 'Get only the side effects and critical risks.',
    prompt: 'What are the side effects of Paracetamol?'
  },
  {
    title: 'Shop Price & Stock Lookup',
    description: 'Get exact selling price or stock from your database.',
    prompt: 'What is the price of Paracetamol 500mg?'
  },
  {
    title: 'हिंदी में उपयोग पूछें',
    description: 'Ask a focused medicine question in Hindi.',
    prompt: 'Azithromycin 500 किस काम आती है?'
  },
  {
    title: 'मराठीत माहिती विचारा',
    description: 'Ask a focused medicine question in Marathi.',
    prompt: 'Montair LC गोळी कशासाठी वापरतात?'
  },
  {
    title: 'ગુજરાતીમાં દવાનો ઉપયોગ',
    description: 'Ask a focused medicine question in Gujarati.',
    prompt: 'Metformin 500mg શેના માટે વપરાય છે?'
  },
  {
    title: 'தமிழில் மருந்து பயன்பாடு',
    description: 'Ask a focused medicine question in Tamil.',
    prompt: 'Paracetamol 650 எதற்கு பயன்படுத்தப்படுகிறது?'
  }
];

const SmartAssistant = () => {
  const chatRef = useRef(null);

  return (
    <div className="space-y-4 h-[calc(100dvh-7.5rem)] flex flex-col">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <img
              src="/chatbot-robot.png"
              alt=""
              className="chatbot-page-avatar w-11 h-11 rounded-xl bg-blue-50 border border-blue-100 object-contain"
            />
            Medicare Smart AI Assistant
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Get short, proper answers for medicine descriptions, uses, precautions, and pharmacy queries in English, Hindi, Marathi, Gujarati, Tamil & more.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-medium border border-blue-200">
            <Languages className="w-3.5 h-3.5" /> 12+ Languages
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-medium border border-emerald-200">
            <Pill className="w-3.5 h-3.5" /> Stock-Aware
          </span>
        </div>
      </div>

      {/* Main Layout */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Quick Prompts Side Panel */}
        <div className="hidden lg:flex lg:col-span-4 flex-col gap-3 overflow-y-auto pr-1">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                Quick Multilingual Prompts
              </h2>
            </div>

            <div className="space-y-2">
              {TOPIC_TEMPLATES.map((item) => (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => chatRef.current?.sendPrompt(item.prompt)}
                  className="w-full text-left p-3 rounded-xl border border-gray-200 hover:border-blue-400 hover:bg-blue-50/50 transition-all group"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-gray-900 group-hover:text-blue-700">
                      {item.title}
                    </p>
                    <MessageSquarePlus className="w-3.5 h-3.5 text-gray-400 group-hover:text-blue-600 shrink-0" />
                  </div>
                  <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">{item.description}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              Safety Reminder
            </div>
            <p className="text-[11px] leading-relaxed text-amber-800">
              Medicare AI provides concise informational summaries for pharmacy staff and customers. Always follow a registered doctor&apos;s prescription for dosage, pregnancy, or pediatric care.
            </p>
          </div>
        </div>

        {/* Chat Area */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden flex flex-col min-h-0">
          <ChatInterface ref={chatRef} />
        </div>
      </div>
    </div>
  );
};
export default SmartAssistant;