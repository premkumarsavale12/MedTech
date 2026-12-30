import React from 'react';

const VARIANT_CLASS = {
  launcher: 'chatbot-robot-avatar--launcher',
  header: 'chatbot-robot-avatar--header',
  page: 'chatbot-robot-avatar--page'
};

const AnimatedRobotAvatar = ({ variant, compact = false, className = '' }) => {
  const resolvedVariant = variant || (compact ? 'header' : 'launcher');
  const variantClass = VARIANT_CLASS[resolvedVariant] || VARIANT_CLASS.launcher;
  const showExtras = resolvedVariant !== 'header';

  return (
    <span
      className={`chatbot-robot-avatar ${variantClass} ${className}`.trim()}
      aria-hidden="true"
    >
      <span className="chatbot-robot-stage">
        {/* Dynamic ground shadow reacting to float height */}
        <img
          src="/chatbot-robot.png"
          alt=""
          className="chatbot-robot-layer chatbot-robot-shadow"
          draggable="false"
        />

        {/* Floating body rig */}
        <span className="chatbot-robot-rig">
          {/* Torso */}
          <img
            src="/chatbot-robot.png"
            alt=""
            className="chatbot-robot-layer chatbot-robot-torso"
            draggable="false"
          />

          {/* Left hanging arm */}
          <img
            src="/chatbot-robot.png"
            alt=""
            className="chatbot-robot-layer chatbot-robot-left-hand"
            draggable="false"
          />

          {/* Right waving arm */}
          <img
            src="/chatbot-robot.png"
            alt=""
            className="chatbot-robot-layer chatbot-robot-right-hand"
            draggable="false"
          />

          {/* Head group: head + antenna + eyes + visor shimmer move together */}
          <span className="chatbot-robot-head-group">
            <img
              src="/chatbot-robot.png"
              alt=""
              className="chatbot-robot-layer chatbot-robot-head"
              draggable="false"
            />

            <img
              src="/chatbot-robot.png"
              alt=""
              className="chatbot-robot-layer chatbot-robot-antenna"
              draggable="false"
            />

            {/* Antenna signal glow & expanding pulse ring */}
            <span className="chatbot-robot-antenna-beacon">
              <span className="chatbot-robot-antenna-core" />
              <span className="chatbot-robot-antenna-ring" />
            </span>

            {/* Visor glass shimmer sweep */}
            <span className="chatbot-robot-visor-shine" />

            {/* Natural eye blink overlays */}
            <span className="chatbot-robot-eye-blink chatbot-robot-eye-blink--left" />
            <span className="chatbot-robot-eye-blink chatbot-robot-eye-blink--right" />
          </span>
        </span>

        {/* Ambient AI sparkles */}
        {showExtras && (
          <>
            <span className="chatbot-robot-sparkle chatbot-robot-sparkle--1" />
            <span className="chatbot-robot-sparkle chatbot-robot-sparkle--2" />
          </>
        )}
      </span>
    </span>
  );
};

export default AnimatedRobotAvatar;
