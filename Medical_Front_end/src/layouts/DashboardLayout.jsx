import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from '../components/layout/Sidebar';
import Navbar from '../components/layout/Navbar';
import FloatingChatbot from '../components/chatbot/FloatingChatbot';

const DashboardLayout = () => {
  // Mobile sidebar drawer open/close
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Desktop sidebar collapse (icon-only) / expand (full)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="flex h-dvh overflow-hidden bg-gray-50">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
      />

      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <Navbar onToggleSidebar={() => setSidebarOpen(prev => !prev)} />

        <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 print:overflow-visible print:p-0 print:h-auto">
          <Outlet />
        </main>
      </div>

      <FloatingChatbot />
    </div>
  );
};
export default DashboardLayout;