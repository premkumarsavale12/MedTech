import React, { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from 'react';
import {
  Send,
  Sparkles,
  Trash2,
  Languages,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  AlertCircle,
  Loader2
} from 'lucide-react';
import api from '../../utils/axios';
import { useAuth } from '../../context/AuthContext';
import { CHAT_LANGUAGES, QUICK_PROMPTS } from './chatbotConstants';

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hello! I am **Medicare AI**. Ask any question about medicine uses, side effects, description, shop stock, price, or expiry in English, हिंदी, मराठी, ગુજરાતી, தமிழ், or other languages.',
  timestamp: new Date().toISOString()
};

const SYNC_EVENT = 'medicare-ai-chat-sync';

const renderInlineBold = (text) => {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-inherit">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const FormattedMessage = ({ content }) => {
  const lines = String(content || '').split('\n');

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed break-words">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={index} className="h-1" />;

        if (/^[-*•]\s+/.test(trimmed)) {
          return (
            <div key={index} className="flex items-start gap-2 pl-0.5">
              <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
              <span>{renderInlineBold(trimmed.replace(/^[-*•]\s+/, ''))}</span>
            </div>
          );
        }

        const numberedMatch = trimmed.match(/^(\d+[.)])\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={index} className="flex items-start gap-2 pl-0.5">
              <span className="font-semibold text-blue-600 shrink-0">{numberedMatch[1]}</span>
              <span>{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={index}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
};

const ChatInterface = forwardRef(({ compact = false }, ref) => {
  const { user } = useAuth();
  const storageKey = `medicare_ai_chat_${user?._id || 'guest'}`;
  const langStorageKey = `medicare_ai_lang_${user?._id || 'guest'}`;

  const [messages, setMessages] = useState(() => {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [WELCOME_MESSAGE];
  });

  const [language, setLanguage] = useState(() => {
    try {
      return sessionStorage.getItem(langStorageKey) || 'auto';
    } catch {
      return 'auto';
    }
  });

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [speakingId, setSpeakingId] = useState(null);
  const [listening, setListening] = useState(false);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const persistMessages = useCallback(
    (nextMessages) => {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(nextMessages.slice(-40)));
        window.dispatchEvent(
          new CustomEvent(SYNC_EVENT, { detail: { storageKey, messages: nextMessages.slice(-40) } })
        );
      } catch {
        // Ignore storage errors
      }
    },
    [storageKey]
  );

  useEffect(() => {
    const handleSync = (event) => {
      if (event.detail?.storageKey === storageKey && Array.isArray(event.detail.messages)) {
        setMessages(event.detail.messages);
      }
    };
    window.addEventListener(SYNC_EVENT, handleSync);
    return () => window.removeEventListener(SYNC_EVENT, handleSync);
  }, [storageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(langStorageKey, language);
    } catch {
      // Ignore storage errors
    }
  }, [langStorageKey, language]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (ttsSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [ttsSupported]);

  const sendMessage = useCallback(
    async (textToSend) => {
      const cleanText = String(textToSend ?? input).trim();
      if (!cleanText || loading) return;

      setErrorMsg('');
      const userMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: cleanText,
        timestamp: new Date().toISOString()
      };

      const historyPayload = messages
        .filter((m) => m.id !== 'welcome' && (m.role === 'user' || m.role === 'assistant'))
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const updatedMessages = [...messages, userMessage];
      setMessages(updatedMessages);
      persistMessages(updatedMessages);
      setInput('');
      setLoading(true);

      try {
        const res = await api.post(
          '/chatbot/ask',
          {
            message: cleanText,
            language,
            history: historyPayload
          },
          { skipErrorAlert: true }
        );

        const data = res?.data || {};
        const botMessage = {
          id: `bot-${Date.now()}`,
          role: 'assistant',
          content: data.reply || 'Sorry, I could not generate a response.',
          matchedProducts: Array.isArray(data.matchedProducts) ? data.matchedProducts : [],
          model: data.model || '',
          timestamp: new Date().toISOString()
        };

        const finalMessages = [...updatedMessages, botMessage];
        setMessages(finalMessages);
        persistMessages(finalMessages);
      } catch (err) {
        const msg =
          err?.response?.data?.message ||
          err?.message ||
          'Unable to reach Medicare AI right now. Please try again.';
        setErrorMsg(msg);
      } finally {
        setLoading(false);
        setTimeout(() => inputRef.current?.focus(), 50);
      }
    },
    [input, language, loading, messages, persistMessages]
  );

  useImperativeHandle(
    ref,
    () => ({
      sendPrompt: (text) => sendMessage(text)
    }),
    [sendMessage]
  );

  const handleClear = () => {
    if (ttsSupported) window.speechSynthesis.cancel();
    setSpeakingId(null);
    setErrorMsg('');
    const reset = [{ ...WELCOME_MESSAGE, timestamp: new Date().toISOString() }];
    setMessages(reset);
    persistMessages(reset);
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSpeak = (id, text) => {
    if (!ttsSupported) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/\*\*/g, ''));
    const langMeta = CHAT_LANGUAGES.find((l) => l.code === language);
    if (langMeta?.speechLang && language !== 'auto') {
      utterance.lang = langMeta.speechLang;
    }
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) return;

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    const langMeta = CHAT_LANGUAGES.find((l) => l.code === language);
    recognition.lang = langMeta?.speechLang || 'en-IN';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setListening(true);
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Toolbar: Language Selector & Clear */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border-b border-gray-200 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Languages className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <label htmlFor="chatbot-language-select" className="text-[11px] font-medium text-gray-600 shrink-0">
            Language:
          </label>
          <select
            id="chatbot-language-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="text-xs font-medium text-gray-800 bg-white border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500 max-w-44 truncate"
          >
            {CHAT_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleClear}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors shrink-0"
          title="Clear conversation"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 space-y-3 bg-gradient-to-b from-slate-50/60 to-white">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                  isUser
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm'
                }`}
              >
                {!isUser && (
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-600">
                      <Sparkles className="w-3 h-3" />
                      Medicare AI
                    </span>
                    <div className="flex items-center gap-1">
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={() => handleSpeak(msg.id, msg.content)}
                          className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"
                          title={speakingId === msg.id ? 'Stop reading' : 'Listen'}
                        >
                          {speakingId === msg.id ? (
                            <VolumeX className="w-3.5 h-3.5 text-blue-600" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.content)}
                        className="p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"
                        title="Copy answer"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {isUser ? (
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.content}
                  </p>
                ) : (
                  <FormattedMessage content={msg.content} />
                )}
              </div>
            </div>
          );
        })}

        {messages.length <= 1 && !loading && (
          <div className="pt-1">
            <p className="text-[11px] font-semibold text-gray-500 mb-2">
              Try asking in any language:
            </p>
            <div className={`flex flex-wrap gap-1.5 ${compact ? '' : 'max-w-2xl'}`}>
              {QUICK_PROMPTS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => void sendMessage(item.text)}
                  className="text-left text-[11px] font-medium px-2.5 py-1.5 rounded-full bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-white border border-gray-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-xs text-gray-500">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              <span>Thinking...</span>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="flex-1">{errorMsg}</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="p-2.5 sm:p-3 bg-white border-t border-gray-200 shrink-0">
        <div className="flex items-end gap-2 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 focus-within:bg-white transition-all">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask medicine use, symptoms, or anything in any language..."
            className="flex-1 bg-transparent resize-none text-xs sm:text-[13px] text-gray-800 placeholder-gray-400 focus:outline-none py-1.5 max-h-24"
          />

          {speechSupported && (
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2 rounded-lg transition-colors shrink-0 ${
                listening
                  ? 'bg-red-100 text-red-600 animate-pulse'
                  : 'text-gray-400 hover:text-blue-600 hover:bg-blue-50'
              }`}
              title={listening ? 'Stop voice input' : 'Speak your question'}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          <button
            type="button"
            disabled={loading || !input.trim()}
            onClick={() => void sendMessage()}
            className="p-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white transition-colors shrink-0"
            title="Send question"
            aria-label="Send question"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-gray-400 text-center">
          AI provides quick reference info. Always verify dosage with a doctor or licensed pharmacist.
        </p>
      </div>
    </div>
  );
});

ChatInterface.displayName = 'ChatInterface';

export default ChatInterface;
