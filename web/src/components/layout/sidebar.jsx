import { useState } from "react";
import {
  ArrowDown,
  Baby,
  Banknote,
  BusFront,
  ClipboardList,
  FileClock,
  LayoutGrid,
  ReceiptText,
  School,
  Sparkles,
  UserPlus,
  UsersRound,
  WalletCards,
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
        label: "Classes and streams",
        to: "/admissions/classes",
        icon: School,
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
}) {
  const { pathname } = useLocation();
  // `match` highlights a link by path prefix (eg. the details entry stays
  // active while a record is open) instead of NavLink's own matching.
  const prefixActive = match ? pathname.startsWith(match) : undefined;
  const className = ({ isActive = false } = {}) =>
    cn(
      "group relative flex min-h-10 min-w-fit items-center gap-3 border-l-2 px-3 py-2 text-left text-[13px] font-semibold transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none md:min-w-0",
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
        <span className="truncate">{label}</span>
      </span>
    );
  }

  return (
    <NavLink
      to={to}
      end={exact || to === "/" || to === "/admissions"}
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
          <span className="truncate">{label}</span>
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
}) {
  const [expanded, setExpanded] = useState(false);
  const { pathname } = useLocation();
  const isUsersMenu = item.label === "Users";
  const isFeesMenu = item.label === "Fees";
  const isOnMenuPath = isUsersMenu
    ? ["/users", "/parents", "/students"].some(
        (path) => pathname === path || pathname.startsWith(`${path}/`),
      )
    : isFeesMenu
      ? pathname === "/fees" || pathname.startsWith("/fees/")
    : pathname === "/onboarding" || pathname.startsWith("/school/");
  const isOpen = expanded || isOnMenuPath;
  const submenuId = `${item.label.toLowerCase()}-subnavigation`;

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={submenuId}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
        className={cn(
          "group relative flex min-h-10 min-w-fit w-full items-center gap-3 border-l-2 px-3 py-2 text-left text-[13px] font-semibold transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none md:min-w-0",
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
          {item.children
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
              if (isFeesMenu) return true;
              if (child.label === "School directory") return canViewDirectory;
              return canUpdateSchool;
            })
            .map((child) => (
              <SidebarLink
                key={child.label}
                {...child}
                to={
                  child.label === "School profile" && isPlatformAdmin
                    ? "/school/view"
                    : child.to
                }
              />
            ))}
          {item.label === "School" && isPlatformAdmin ? (
            <SidebarLink
              label="School onboarding"
              to="/onboarding"
              icon={Sparkles}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function Sidebar({ onboardingOnly = false }) {
  const { pathname } = useLocation();
  const user = useAuth((state) => state.user);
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
  const isSchoolProfile = pathname === "/school/profile";

  return (
    <aside
      className={cn(
        "relative overflow-hidden bg-sidebar text-white md:col-start-1 md:row-start-2",
        isSchoolProfile &&
          "md:sticky md:top-[4.5rem] md:h-[calc(100vh-4.5rem)] md:self-start",
      )}
    >
      <nav
        aria-label={
          onboardingOnly ? "Onboarding navigation" : "Main navigation"
        }
        className={cn(
          "relative flex gap-3 overflow-x-auto p-2.5 md:h-full md:flex-col md:gap-5 md:overflow-x-hidden md:px-2.5 md:py-4",
          isSchoolProfile ? "md:overflow-y-hidden" : "md:overflow-y-auto",
        )}
      >
        {onboardingOnly ? (
          isPlatformAdmin || hasDevelopmentPageAccess ? (
            <SidebarLink
              label="School onboarding"
              to="/onboarding"
              icon={Sparkles}
            />
          ) : null
        ) : (
          <>
            <SidebarLink label="Overview" to="/overview" icon={LayoutGrid} />

            {navigationGroups.map((group) => (
              <section key={group.label} className="shrink-0 md:shrink">
                <h2 className="hidden px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-mint-strong/65 md:block">
                  {group.label}
                </h2>
                <div className="flex gap-1 md:flex-col">
                  {group.items.map((item) =>
                    item.label === "Admissions" ? (
                      canReadApplications ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.label === "New application" ? (
                      canCreateApplications ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.label === "Academic setup" ? (
                      canManageAcademics ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.label === "Audit logs" ? (
                      canReadAuditLogs ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.label === "Fees" ? (
                      canAccessFees ? (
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
                        />
                      ) : null
                    ) : item.label === "Transport" ? (
                      canManageStudents ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.label === "Manage fleet" ? (
                      canManageStudents ? (
                        <SidebarLink key={item.label} {...item} />
                      ) : null
                    ) : item.children ? (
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
                      />
                    ) : (
                      <SidebarLink key={item.label} {...item} />
                    ),
                  )}
                </div>
              </section>
            ))}
          </>
        )}
      </nav>
    </aside>
  );
}
