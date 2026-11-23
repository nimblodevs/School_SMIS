import { useState } from "react";
import { Outlet } from "react-router-dom";
import { cn } from "../../lib/cn.js";
import { Footer } from "./footer.jsx";
import { Navbar } from "./navbar.jsx";
import { Sidebar } from "./sidebar.jsx";

const SIDEBAR_COLLAPSE_STORAGE_KEY = "schoolSmisSidebarCollapsed";

function readInitialSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function AppShell({ onboardingOnly = false, children = null }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(readInitialSidebarCollapsed);

  const toggleCollapse = () => {
    setIsCollapsed((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access errors in restricted contexts.
      }
      return next;
    });
  };

  return (
    <div
      className={cn(
        "mx-auto grid min-h-screen w-full max-w-[120rem] grid-cols-1 grid-rows-[auto_1fr_auto] overflow-x-clip bg-page transition-[grid-template-columns] duration-200 motion-reduce:transition-none md:grid-rows-[auto_1fr_auto]",
        isCollapsed
          ? "md:grid-cols-[4.5rem_minmax(0,1fr)]"
          : "md:grid-cols-[17rem_minmax(0,1fr)]",
      )}
    >
      <Navbar
        isMobileOpen={isMobileOpen}
        onOpenMobile={() => setIsMobileOpen(true)}
        isCollapsed={isCollapsed}
      />
      <Sidebar
        onboardingOnly={onboardingOnly}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      <main className="min-w-0 px-3.5 py-5 sm:px-6 sm:py-8 lg:px-10">
        {onboardingOnly ? children : <Outlet />}
      </main>
      <div
        aria-hidden="true"
        className="hidden bg-sidebar md:col-start-1 md:row-start-3 md:block"
      />
      <Footer className="md:col-start-2 md:row-start-3" />
    </div>
  );
}
