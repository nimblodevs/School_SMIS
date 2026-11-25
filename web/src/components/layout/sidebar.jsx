import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRightLeft,
  Baby,
  Banknote,
  BarChart3,
  BookMarked,
  BookOpen,
  Briefcase,
  BusFront,
  CalendarCheck2,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  FileClock,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  School,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { cn } from "../../lib/cn.js";
import { canAccessAllPagesInDevelopment } from "../../lib/developmentPageAccess.js";
import { useAuth } from "../../lib/useAuth.js";

const navigationGroups = [
  {
    label: "Platform",
    items: [
      {
        label: "School",
        icon: School,
        children: [
          { label: "School profile", to: "/school/profile", icon: School },
          {
            label: "School directory",
            to: "/school/directory",
            icon: ClipboardList,
          },
        ],
      },
    ],
  },
  {
    label: "Learning",
    items: [
      {
        label: "Admissions",
        to: "/admissions",
        icon: ClipboardList,
      },
      {
        label: "New application",
        to: "/admissions/new",
        icon: UserPlus,
      },
      {
        label: "Academic years",
        to: "/admissions/academic-years",
        icon: School,
      },
      {
        label: "School calendar",
        to: "/calendar",
        icon: CalendarDays,
      },
      {
        label: "Attendance",
        to: "/attendance",
        icon: CalendarCheck2,
      },
      {
        label: "Timetable",
        to: "/timetable",
        icon: CalendarRange,
      },
      {
        label: "Classes and streams",
        to: "/admissions/classes",
        icon: School,
      },
      {
        label: "Library",
        to: "/library",
        icon: BookMarked,
      },
      {
        label: "Co-curricular",
        icon: Trophy,
        children: [
          {
            label: "Activities",
            to: "/cocurricular",
            icon: Trophy,
            exact: true,
          },
          {
            label: "Patron dashboard",
            to: "/cocurricular/patron",
            icon: ClipboardCheck,
          },
          {
            label: "Reports",
            to: "/cocurricular/reports",
            icon: BarChart3,
          },
        ],
      },
      {
        label: "Transport",
        to: "/transport",
        icon: BusFront,
      },
      {
        label: "Manage fleet",
        to: "/transport/fleet",
        icon: BusFront,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      {
        label: "Users",
        icon: UsersRound,
        children: [
          { label: "User directory", to: "/users", icon: UsersRound },
          { label: "Students", to: "/students", icon: Baby, exact: true },
          { label: "Parents", to: "/parents", icon: UsersRound, exact: true },
        ],
      },
      {
        label: "Fees",
        icon: Banknote,
        children: [
          { label: "Invoices", to: "/fees", icon: ReceiptText, exact: true },
          { label: "Payments", to: "/fees/payments", icon: WalletCards },
        ],
      },
      { label: "Staff & HR", to: "/staff", icon: Briefcase },
      { label: "My staff profile", to: "/staff/me", icon: Briefcase },
      { label: "Staff directory", to: "/staff/directory", icon: Briefcase },
      { label: "Visitors", to: "/visitors", icon: ShieldCheck },
      { label: "Transitions", to: "/transitions", icon: ArrowRightLeft },
      { label: "Audit logs", to: "/audit-logs", icon: FileClock },
    ],
  },
];

function SidebarLink({
  label,
  to,
  icon: Icon,
  disabled = false,
  exact = false,
  match,
  collapsed = false,
  isMobile = false,
  onNavigate,
}) {
  const { pathname } = useLocation();
  // `match` highlights a link by path prefix (eg. the details entry stays
  // active while a record is open) instead of NavLink's own matching.
  const prefixActive = match ? pathname.startsWith(match) : undefined;
  const className = ({ isActive = false } = {}) =>
    cn(
      "group relative flex items-center border-l-2 text-left text-[13px] font-semibold transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none",
      isMobile ? "min-h-11 gap-3 px-3 py-2.5" : "min-h-10 gap-3 px-3 py-2",
      collapsed && "justify-center px-0",
      (prefixActive ?? isActive)
        ? "border-mint-strong bg-white/[0.1] text-white"
        : "border-transparent text-white/65 hover:bg-white/[0.06] hover:text-white",
    );

  if (disabled) {
    return (
      <span
        aria-disabled="true"
        className={cn(className({}), "cursor-not-allowed opacity-60")}
        title={`${label} is not available yet`}
      >
        <Icon
          aria-hidden="true"
          className="size-[17px] shrink-0 text-mint-strong/70"
          strokeWidth={1.8}
        />
        <span className={cn("truncate", collapsed && "sr-only")}>{label}</span>
      </span>
    );
  }

  return (
    <NavLink
      to={to}
      end={exact || to === "/" || to === "/admissions"}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={className}
    >
      {({ isActive }) => (
        <>
          <Icon
            aria-hidden="true"
            className={cn(
              "size-[17px] shrink-0 transition-colors",
              (prefixActive ?? isActive)
                ? "text-mint-strong"
                : "text-mint-strong/70 group-hover:text-mint-strong",
            )}
            strokeWidth={1.8}
          />
          <span className={cn("truncate", collapsed && "sr-only")}>{label}</span>
        </>
      )}
    </NavLink>
  );
}

function SidebarSubmenu({
  item,
  user,
  isPlatformAdmin,
  canViewDirectory,
  canUpdateSchool,
  canManageUsers,
  canManageStudents,
  hasDevelopmentPageAccess,
  collapsed = false,
  isMobile = false,
  activeFlyout = null,
  onToggleFlyout,
  onNavigate,
}) {
  const [expanded, setExpanded] = useState(false);
  const { pathname } = useLocation();
  const isUsersMenu = item.label === "Users";
  const isFeesMenu = item.label === "Fees";
  const isCocurricularMenu = item.label === "Co-curricular";
  const isOnMenuPath = isUsersMenu
    ? ["/users", "/parents", "/students"].some(
        (path) => pathname === path || pathname.startsWith(`${path}/`),
      )
    : isFeesMenu
      ? pathname === "/fees" || pathname.startsWith("/fees/")
      : isCocurricularMenu
        ? pathname === "/cocurricular" || pathname.startsWith("/cocurricular/")
        : pathname === "/onboarding" || pathname.startsWith("/school/");
  const isOpen = expanded || isOnMenuPath;
  const isFlyoutOpen = collapsed && activeFlyout === item.label;
  const submenuId = `${item.label.toLowerCase()}-subnavigation${isMobile ? "-mobile" : ""}`;

  const visibleChildren = item.children
    .filter((child) => {
      if (isUsersMenu) {
        if (child.label === "Students") return canManageStudents;
        if (child.label === "Parents") {
          return (
            canManageUsers &&
            (hasDevelopmentPageAccess ||
              ["ADMIN", "SUPER_ADMIN"].includes(user?.role))
          );
        }
        return canManageUsers;
      }
      if (isFeesMenu || isCocurricularMenu) return true;
      if (child.label === "School directory") return canViewDirectory;
      return canUpdateSchool;
    })
    .map((child) => ({
      ...child,
      to:
        child.label === "School profile" && isPlatformAdmin
          ? "/school/view"
          : child.to,
    }));

  if (item.label === "School" && isPlatformAdmin) {
    visibleChildren.push({
      label: "School onboarding",
      to: "/onboarding",
      icon: Sparkles,
    });
  }

  if (collapsed) {
    const highlighted = isOnMenuPath || isFlyoutOpen;
    return (
      <div className="relative">
        <button
          type="button"
          title={item.label}
          aria-label={item.label}
          aria-expanded={isFlyoutOpen}
          aria-controls={submenuId}
          onClick={() => onToggleFlyout?.(item.label)}
          className={cn(
            "group relative flex min-h-10 w-full items-center justify-center border-l-2 px-0 py-2 text-[13px] font-semibold transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none",
            highlighted
              ? "border-mint-strong bg-white/[0.1] text-white"
              : "border-transparent text-white/65 hover:bg-white/[0.06] hover:text-white",
          )}
        >
          <item.icon
            aria-hidden="true"
            className={cn(
              "size-[17px] shrink-0 transition-colors",
              highlighted
                ? "text-mint-strong"
                : "text-mint-strong/70 group-hover:text-mint-strong",
            )}
            strokeWidth={1.8}
          />
        </button>

        {isFlyoutOpen ? (
          <div
            id={submenuId}
            role="region"
            aria-label={`${item.label} submenu`}
            className="absolute top-0 left-full z-50 ml-3 w-56 rounded-2xl border border-white/15 bg-sidebar p-2 shadow-2xl"
          >
            <div className="border-b border-white/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-mint-strong/75">
              {item.label}
            </div>
            <div className="mt-1 flex flex-col gap-0.5">
              {visibleChildren.map((child) => (
                <SidebarLink
                  key={child.label}
                  {...child}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={submenuId}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
        className={cn(
          "group relative flex w-full items-center gap-3 border-l-2 px-3 text-left text-[13px] font-semibold transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none",
          isMobile ? "min-h-11 py-2.5" : "min-h-10 py-2",
          isOpen
            ? "border-mint-strong bg-white/[0.1] text-white"
            : "border-transparent text-white/65 hover:bg-white/[0.06] hover:text-white",
        )}
      >
        <item.icon
          aria-hidden="true"
          className={cn(
            "size-[17px] shrink-0 transition-colors",
            isOpen
              ? "text-mint-strong"
              : "text-mint-strong/70 group-hover:text-mint-strong",
          )}
          strokeWidth={1.8}
        />
        <span className="flex-1 truncate">{item.label}</span>
        <ArrowDown
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 text-white/50 transition-transform duration-200",
            isOpen && "rotate-180 text-mint-strong",
          )}
        />
      </button>
      {isOpen ? (
        <div id={submenuId} className="ml-5 border-l border-white/10 py-1 pl-2">
          {visibleChildren.map((child) => (
            <SidebarLink
              key={child.label}
              {...child}
              isMobile={isMobile}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Sidebar({
  onboardingOnly = false,
  isMobileOpen = false,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
}) {
  const { pathname } = useLocation();
  const user = useAuth((state) => state.user);
  const [openFlyout, setOpenFlyout] = useState(null);
  const desktopSidebarRef = useRef(null);

  useEffect(() => {
    if (!isMobileOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isMobileOpen]);

  useEffect(() => {
    if (!isMobileOpen && !openFlyout) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenFlyout(null);
        if (isMobileOpen) {
          onCloseMobile?.();
        }
      }
    };

    const handlePointerDown = (event) => {
      if (
        openFlyout &&
        desktopSidebarRef.current &&
        !desktopSidebarRef.current.contains(event.target)
      ) {
        setOpenFlyout(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [isMobileOpen, onCloseMobile, openFlyout]);

  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const hasDevelopmentPageAccess = canAccessAllPagesInDevelopment(user);
  const canViewDirectory =
    hasDevelopmentPageAccess ||
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "ADMIN" && Boolean(user.schoolId));
  const canUpdateSchool =
    hasDevelopmentPageAccess ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    user?.role === "SUPER_ADMIN";
  const canManageUsers =
    hasDevelopmentPageAccess ||
    ["ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"].includes(user?.role);
  const canReadAuditLogs =
    hasDevelopmentPageAccess ||
    ((user?.role === "ADMIN" || user?.role === "SUPER_ADMIN") &&
      !user?.isImpersonated);
  const canAccessFees =
    hasDevelopmentPageAccess ||
    ["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("FEES"));
  const canReadApplications =
    hasDevelopmentPageAccess ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER"].includes(
      user?.role,
    ) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const canCreateApplications =
    hasDevelopmentPageAccess ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const canManageAcademics =
    hasDevelopmentPageAccess ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const canManageStudents =
    hasDevelopmentPageAccess ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const canAccessLibrary =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("LIBRARY"));
  const canAccessCocurricular =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "STUDENT",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("COCURRICULAR"));
  const canAccessVisitors =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("VISITORS"));
  const canAccessTransitions =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "BURSAR",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENT_TRANSITIONS"));
  const canAccessAttendance =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));
  const canAccessTimetable =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("TIMETABLE"));
  const canAccessStaffHr =
    hasDevelopmentPageAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "BURSAR",
    ].includes(user?.role) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STAFF_MANAGEMENT"));
  const canAccessStaffSelfService =
    !canAccessStaffHr && ["TEACHER", "STAFF"].includes(user?.role);
  const canAccessStaffDirectory =
    !canAccessStaffHr &&
    !canAccessStaffSelfService &&
    ["STUDENT", "PARENT"].includes(user?.role);
  const isSchoolProfile = pathname === "/school/profile";

  const handleDesktopNavigate = () => {
    setOpenFlyout(null);
  };

  const handleMobileNavigate = () => {
    setOpenFlyout(null);
    onCloseMobile?.();
  };

  const toggleFlyout = (label) => {
    setOpenFlyout((current) => (current === label ? null : label));
  };

  const renderNavItems = ({ desktopCollapsed, isMobile, onNavigate }) =>
    onboardingOnly ? (
      isPlatformAdmin || hasDevelopmentPageAccess ? (
        <SidebarLink
          label="School onboarding"
          to="/onboarding"
          icon={Sparkles}
          collapsed={desktopCollapsed}
          isMobile={isMobile}
          onNavigate={onNavigate}
        />
      ) : null
    ) : (
      <>
        <SidebarLink
          label="Overview"
          to="/overview"
          icon={LayoutGrid}
          collapsed={desktopCollapsed}
          isMobile={isMobile}
          onNavigate={onNavigate}
        />

        {navigationGroups.map((group) => (
          <section key={group.label}>
            {desktopCollapsed ? (
              <div
                aria-hidden="true"
                className="mx-2 mb-2 h-px bg-white/10"
              />
            ) : (
              <h2 className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-mint-strong/65">
                {group.label}
              </h2>
            )}
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                if (item.label === "Admissions" && !canReadApplications) {
                  return null;
                }
                if (
                  item.label === "New application" &&
                  !canCreateApplications
                ) {
                  return null;
                }
                if (item.label === "Academic setup" && !canManageAcademics) {
                  return null;
                }
                if (item.label === "Attendance" && !canAccessAttendance) {
                  return null;
                }
                if (item.label === "Timetable" && !canAccessTimetable) {
                  return null;
                }
                if (item.label === "Library" && !canAccessLibrary) {
                  return null;
                }
                if (item.label === "Co-curricular" && !canAccessCocurricular) {
                  return null;
                }
                if (
                  item.label === "Co-curricular" &&
                  ["STUDENT", "PARENT"].includes(user?.role) &&
                  !hasDevelopmentPageAccess
                ) {
                  return (
                    <SidebarLink
                      key={item.label}
                      label="Co-curricular"
                      to="/cocurricular"
                      icon={Trophy}
                      collapsed={desktopCollapsed}
                      isMobile={isMobile}
                      onNavigate={onNavigate}
                    />
                  );
                }
                if (item.label === "Staff & HR" && !canAccessStaffHr) {
                  return null;
                }
                if (
                  item.label === "My staff profile" &&
                  !canAccessStaffSelfService
                ) {
                  return null;
                }
                if (
                  item.label === "Staff directory" &&
                  !canAccessStaffDirectory
                ) {
                  return null;
                }
                if (item.label === "Visitors" && !canAccessVisitors) {
                  return null;
                }
                if (item.label === "Transitions" && !canAccessTransitions) {
                  return null;
                }
                if (item.label === "Audit logs" && !canReadAuditLogs) {
                  return null;
                }
                if (item.label === "Fees" && !canAccessFees) {
                  return null;
                }
                if (
                  (item.label === "Transport" ||
                    item.label === "Manage fleet") &&
                  !canManageStudents
                ) {
                  return null;
                }

                if (item.children) {
                  return (
                    <SidebarSubmenu
                      key={item.label}
                      item={item}
                      user={user}
                      isPlatformAdmin={isPlatformAdmin}
                      canViewDirectory={canViewDirectory}
                      canUpdateSchool={canUpdateSchool}
                      canManageUsers={canManageUsers}
                      canManageStudents={canManageStudents}
                      hasDevelopmentPageAccess={hasDevelopmentPageAccess}
                      collapsed={desktopCollapsed}
                      isMobile={isMobile}
                      activeFlyout={openFlyout}
                      onToggleFlyout={toggleFlyout}
                      onNavigate={onNavigate}
                    />
                  );
                }

                return (
                  <SidebarLink
                    key={item.label}
                    {...item}
                    collapsed={desktopCollapsed}
                    isMobile={isMobile}
                    onNavigate={onNavigate}
                  />
                );
              })}
            </div>
          </section>
        ))}
      </>
    );

  return (
    <>
      <aside
        ref={desktopSidebarRef}
        className={cn(
          "relative hidden bg-sidebar text-white md:col-start-1 md:row-start-2 md:flex md:flex-col",
          isCollapsed ? "md:overflow-visible" : "md:overflow-hidden",
          isSchoolProfile &&
            "md:sticky md:top-[4.5rem] md:h-[calc(100vh-4.5rem)] md:self-start",
        )}
      >
        <div
          className={cn(
            "flex items-center border-b border-white/10 px-2.5 py-2.5",
            isCollapsed ? "justify-center" : "justify-between",
          )}
        >
          {!isCollapsed ? (
            <span className="px-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
              Navigation
            </span>
          ) : null}
          {onToggleCollapse ? (
            <button
              type="button"
              onClick={() => {
                setOpenFlyout(null);
                onToggleCollapse();
              }}
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none"
            >
              {isCollapsed ? (
                <PanelLeftOpen aria-hidden="true" className="size-4" />
              ) : (
                <>
                  <PanelLeftClose aria-hidden="true" className="size-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          ) : null}
        </div>
        <nav
          aria-label={
            onboardingOnly ? "Onboarding navigation" : "Main navigation"
          }
          className={cn(
            "relative flex flex-1 flex-col gap-5 px-2.5 py-4",
            isCollapsed
              ? "overflow-visible"
              : isSchoolProfile
                ? "overflow-x-hidden overflow-y-hidden"
                : "overflow-x-hidden overflow-y-auto",
          )}
        >
          {renderNavItems({
            desktopCollapsed: isCollapsed,
            isMobile: false,
            onNavigate: handleDesktopNavigate,
          })}
        </nav>
      </aside>

      <div
        className={cn(
          "fixed inset-0 z-50 transition-all duration-200 motion-reduce:transition-none md:hidden",
          isMobileOpen
            ? "visible pointer-events-auto"
            : "invisible pointer-events-none",
        )}
        aria-hidden={!isMobileOpen}
      >
        <div
          onClick={onCloseMobile}
          className={cn(
            "fixed inset-0 bg-[#091410]/65 backdrop-blur-[2px] transition-opacity duration-200 motion-reduce:transition-none",
            isMobileOpen ? "opacity-100" : "opacity-0",
          )}
        />
        <aside
          id="mobile-sidebar-drawer"
          role="dialog"
          aria-modal="true"
          aria-label={
            onboardingOnly ? "Onboarding navigation" : "Navigation menu"
          }
          className={cn(
            "relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-sidebar text-white shadow-2xl transition-transform duration-200 ease-out motion-reduce:transition-none",
            isMobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex min-h-[3.75rem] items-center justify-between border-b border-white/10 px-4 sm:min-h-[4.5rem]">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-forest shadow-sm">
                <BookOpen aria-hidden="true" className="size-4" />
              </span>
              <div>
                <span className="block text-sm font-bold tracking-tight">
                  School<span className="text-mint-strong">SMIS</span>
                </span>
                <span className="block text-[10px] font-medium tracking-wide text-white/50">
                  NAVIGATION
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="grid size-11 place-items-center rounded-xl text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <nav
            aria-label={
              onboardingOnly ? "Onboarding navigation" : "Mobile navigation"
            }
            className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4"
          >
            {renderNavItems({
              desktopCollapsed: false,
              isMobile: true,
              onNavigate: handleMobileNavigate,
            })}
          </nav>
        </aside>
      </div>
    </>
  );
}
