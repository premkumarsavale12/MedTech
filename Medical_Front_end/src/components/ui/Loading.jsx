import React from 'react';

const Loading = ({ fullScreen = false }) => {
  const content = (
    <div className="flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 bg-white/80 z-50 flex items-center justify-center">
        {content}
      </div>
    );
  }

  return <div className="p-4">{content}</div>;
};

export default Loading;
