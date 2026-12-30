import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { X, Maximize2, Sparkles } from 'lucide-react';
import ChatInterface from './ChatInterface';

const AnimatedRobotAvatar = ({ compact = false }) => (
  <span
    className={`chatbot-robot-avatar ${compact ? 'chatbot-robot-avatar--header' : 'chatbot-robot-avatar--launcher'}`}
    aria-hidden="true"
  >
    <img
      src="/chatbot-robot.png"
      alt=""
      className="chatbot-robot-base"
      draggable="false"
    />
    <img
      src="/chatbot-robot.png"
      alt=""
      className="chatbot-robot-head"
      draggable="false"
    />
    <img
      src="/chatbot-robot.png"
      alt=""
      className="chatbot-robot-right-hand"
      draggable="false"
    />
    <img
      src="/chatbot-robot.png"
      alt=""
      className="chatbot-robot-left-hand"
      draggable="false"
    />
  </span>
);

const FloatingChatbot = () => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);
  const widgetRef = useRef(null);
  const dragRef = useRef(null);
  const suppressClickRef = useRef(false);
  const location = useLocation();
  const navigate = useNavigate();

  const clampPosition = (left, top, width, height) => ({
    left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
    top: Math.max(8, Math.min(top, window.innerHeight - height - 8))
  });

  const startDrag = (event) => {
    if (
      event.button !== 0 ||
      (event.currentTarget.tagName !== 'BUTTON' && event.target.closest('button'))
    ) {
      return;
    }

    const bounds = widgetRef.current?.getBoundingClientRect();
    if (!bounds) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
      moved: false
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveDrag = (event) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    const deltaY = event.clientY - drag.startY;
    if (!drag.moved && Math.abs(deltaX) < 4 && Math.abs(deltaY) < 4) return;

    drag.moved = true;
    setPosition(
      clampPosition(drag.left + deltaX, drag.top + deltaY, drag.width, drag.height)
    );
  };

  const endDrag = (event) => {
    if (dragRef.current?.pointerId !== event.pointerId) return;
    suppressClickRef.current = dragRef.current.moved;
    dragRef.current = null;
  };

  useEffect(() => {
    if (!position || !widgetRef.current) return undefined;

    const keepInViewport = () => {
      const bounds = widgetRef.current?.getBoundingClientRect();
      if (!bounds) return;
      const next = clampPosition(position.left, position.top, bounds.width, bounds.height);
      if (next.left !== position.left || next.top !== position.top) {
        setPosition(next);
      }
    };

    keepInViewport();
    window.addEventListener('resize', keepInViewport);
    return () => window.removeEventListener('resize', keepInViewport);
  }, [open, position]);

  // Hide floating widget on the dedicated full-page assistant route
  if (location.pathname === '/assistant') {
    return null;
  }

  return (
    <div
      ref={widgetRef}
      className={`fixed z-40 ${position ? '' : 'bottom-4 right-4 sm:bottom-5 sm:right-5'}`}
      style={position ? { left: position.left, top: position.top } : undefined}
    >
      {open ? (
        <div className="w-[calc(100vw-2rem)] sm:w-[410px] h-[540px] max-h-[82dvh] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white shrink-0 cursor-pointer touch-none"
            title="Drag to move"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <AnimatedRobotAvatar compact />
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
          onPointerDown={startDrag}
          onPointerMove={moveDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClick={(event) => {
            if (suppressClickRef.current) {
              suppressClickRef.current = false;
              event.preventDefault();
              return;
            }
            setOpen(true);
          }}
          className="group flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-r from-blue-600 to-indigo-600 p-1.5 text-white shadow-lg hover:shadow-xl transition-all duration-200 focus:outline-none focus:ring-4 focus:ring-blue-300 cursor-pointer touch-none sm:h-auto sm:w-auto sm:justify-start sm:gap-2 sm:py-2 sm:pl-2.5 sm:pr-4"
          aria-label="Open Medicare Smart AI Chatbot"
          title="Click to open or drag to move"
        >
          <div className="relative h-14 w-14 rounded-full bg-white flex items-center justify-center shadow-inner overflow-hidden sm:h-12 sm:w-12">
            <AnimatedRobotAvatar />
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