import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';

const mockAuthState = {
  user: {
    id: 'user-1',
    role: 'ADMIN',
    schoolId: 'school-1',
    modulePermissions: ['STUDENTS', 'FEES', 'LIBRARY'],
  },
};

vi.mock('../../../lib/useAuth.js', () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

vi.mock('../../../lib/developmentPageAccess.js', () => ({
  canAccessAllPagesInDevelopment: () => false,
}));

import { Sidebar } from '../sidebar.jsx';

describe('Sidebar', () => {
  it('supports desktop collapse toggle and collapsed submenu flyouts', async () => {
    mockAuthState.user = {
      id: 'user-1',
      role: 'ADMIN',
      schoolId: 'school-1',
      modulePermissions: ['STUDENTS', 'FEES', 'LIBRARY'],
    };
    const user = userEvent.setup();
    const onToggleCollapse = vi.fn();

    const { rerender } = renderWithProviders(
      <Sidebar
        isCollapsed={false}
        onToggleCollapse={onToggleCollapse}
        isMobileOpen={false}
        onCloseMobile={vi.fn()}
      />,
    );

    const desktopNavExpanded = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(within(desktopNavExpanded).getByRole('link', { name: 'Visitors' })).toHaveAttribute('href', '/visitors');

    const collapseBtn = screen.getByRole('button', { name: /collapse sidebar/i });
    await user.click(collapseBtn);
    expect(onToggleCollapse).toHaveBeenCalledTimes(1);

    rerender(
      <Sidebar
        isCollapsed
        onToggleCollapse={onToggleCollapse}
        isMobileOpen={false}
        onCloseMobile={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /expand sidebar/i })).toBeInTheDocument();

    const desktopNav = screen.getByRole('navigation', { name: 'Main navigation' });
    const cocurricularBtn = within(desktopNav).getByRole('button', { name: 'Co-curricular' });
    await user.click(cocurricularBtn);
    expect(screen.getByRole('region', { name: 'Co-curricular submenu' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: 'Activities' })).toHaveAttribute('href', '/cocurricular');
    expect(within(desktopNav).getByRole('link', { name: 'Patron dashboard' })).toHaveAttribute('href', '/cocurricular/patron');
    expect(within(desktopNav).getByRole('link', { name: 'Reports' })).toHaveAttribute('href', '/cocurricular/reports');

    const usersBtn = within(desktopNav).getByRole('button', { name: 'Users' });
    await user.click(usersBtn);

    expect(screen.getByRole('region', { name: 'Users submenu' })).toBeInTheDocument();
    expect(within(desktopNav).getByRole('link', { name: 'Students' })).toHaveAttribute('href', '/students');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Users submenu' })).not.toBeInTheDocument();
  });

  it('controls mobile drawer visibility and closes after link selection', async () => {
    mockAuthState.user = {
      id: 'user-1',
      role: 'ADMIN',
      schoolId: 'school-1',
      modulePermissions: ['STUDENTS', 'FEES', 'LIBRARY'],
    };
    const user = userEvent.setup();
    const onCloseMobile = vi.fn();

    const { rerender } = renderWithProviders(
      <Sidebar
        isCollapsed={false}
        onToggleCollapse={vi.fn()}
        isMobileOpen={false}
        onCloseMobile={onCloseMobile}
      />,
    );

    const drawerWrapper = document.getElementById('mobile-sidebar-drawer').parentElement;
    expect(drawerWrapper).toHaveAttribute('aria-hidden', 'true');

    rerender(
      <Sidebar
        isCollapsed={false}
        onToggleCollapse={vi.fn()}
        isMobileOpen
        onCloseMobile={onCloseMobile}
      />,
    );

    expect(drawerWrapper).toHaveAttribute('aria-hidden', 'false');
    const mobileDrawer = screen.getByRole('dialog', { name: 'Navigation menu' });

    await user.click(within(mobileDrawer).getByRole('link', { name: 'Library' }));
    expect(onCloseMobile).toHaveBeenCalledTimes(1);

    await user.click(within(mobileDrawer).getByRole('button', { name: /close navigation menu/i }));
    expect(onCloseMobile).toHaveBeenCalledTimes(2);
  });

  it('gates the Visitors sidebar link by role and STAFF modulePermissions', () => {
    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['LIBRARY'],
    };
    const { rerender } = renderWithProviders(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Visitors' })).not.toBeInTheDocument();

    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['VISITORS'],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Visitors' })).toHaveAttribute('href', '/visitors');

    mockAuthState.user = {
      id: 'student-1',
      role: 'STUDENT',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Visitors' })).not.toBeInTheDocument();

    mockAuthState.user = {
      id: 'parent-1',
      role: 'PARENT',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Visitors' })).toHaveAttribute('href', '/visitors');
  });

  it('gates the Transitions sidebar link by role and STAFF STUDENT_TRANSITIONS permission', () => {
    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['LIBRARY'],
    };
    const { rerender } = renderWithProviders(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Transitions' })).not.toBeInTheDocument();

    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['STUDENT_TRANSITIONS'],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Transitions' })).toHaveAttribute('href', '/transitions');

    for (const allowedRole of ['ADMIN', 'TEACHER', 'BURSAR', 'PARENT']) {
      mockAuthState.user = {
        id: `${allowedRole.toLowerCase()}-1`,
        role: allowedRole,
        schoolId: 'school-1',
        modulePermissions: [],
      };
      rerender(
        <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
      );
      expect(screen.getByRole('link', { name: 'Transitions' })).toHaveAttribute('href', '/transitions');
    }

    mockAuthState.user = {
      id: 'student-1',
      role: 'STUDENT',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Transitions' })).not.toBeInTheDocument();
  });

  it('gates the Attendance sidebar link by role and STAFF ATTENDANCE permission', () => {
    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['LIBRARY'],
    };
    const { rerender } = renderWithProviders(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Attendance' })).not.toBeInTheDocument();

    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['ATTENDANCE'],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Attendance' })).toHaveAttribute('href', '/attendance');

    for (const allowedRole of ['ADMIN', 'TEACHER', 'PARENT', 'STUDENT']) {
      mockAuthState.user = {
        id: `${allowedRole.toLowerCase()}-1`,
        role: allowedRole,
        schoolId: 'school-1',
        modulePermissions: [],
      };
      rerender(
        <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
      );
      expect(screen.getByRole('link', { name: 'Attendance' })).toHaveAttribute('href', '/attendance');
    }

    mockAuthState.user = {
      id: 'bursar-1',
      role: 'BURSAR',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Attendance' })).not.toBeInTheDocument();
  });

  it('gates the Timetable sidebar link by role and STAFF TIMETABLE permission', () => {
    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['LIBRARY'],
    };
    const { rerender } = renderWithProviders(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Timetable' })).not.toBeInTheDocument();

    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['TIMETABLE'],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Timetable' })).toHaveAttribute('href', '/timetable');

    for (const allowedRole of ['ADMIN', 'TEACHER', 'PARENT', 'STUDENT']) {
      mockAuthState.user = {
        id: `${allowedRole.toLowerCase()}-1`,
        role: allowedRole,
        schoolId: 'school-1',
        modulePermissions: [],
      };
      rerender(
        <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
      );
      expect(screen.getByRole('link', { name: 'Timetable' })).toHaveAttribute('href', '/timetable');
    }

    mockAuthState.user = {
      id: 'bursar-1',
      role: 'BURSAR',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Timetable' })).not.toBeInTheDocument();
  });

  it('gates Staff & HR, self-service, and directory sidebar links by role and STAFF_MANAGEMENT permission', () => {
    mockAuthState.user = {
      id: 'staff-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['LIBRARY'],
    };
    const { rerender } = renderWithProviders(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Staff & HR' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My staff profile' })).toHaveAttribute('href', '/staff/me');

    mockAuthState.user = {
      id: 'staff-hr-1',
      role: 'STAFF',
      schoolId: 'school-1',
      modulePermissions: ['STAFF_MANAGEMENT'],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.getByRole('link', { name: 'Staff & HR' })).toHaveAttribute('href', '/staff');

    for (const allowedRole of ['ADMIN', 'MANAGER', 'BRANCH_ADMIN', 'BURSAR']) {
      mockAuthState.user = {
        id: `${allowedRole.toLowerCase()}-1`,
        role: allowedRole,
        schoolId: 'school-1',
        modulePermissions: [],
      };
      rerender(
        <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
      );
      expect(screen.getByRole('link', { name: 'Staff & HR' })).toHaveAttribute('href', '/staff');
    }

    mockAuthState.user = {
      id: 'parent-1',
      role: 'PARENT',
      schoolId: 'school-1',
      modulePermissions: [],
    };
    rerender(
      <Sidebar isCollapsed={false} onToggleCollapse={vi.fn()} isMobileOpen={false} onCloseMobile={vi.fn()} />,
    );
    expect(screen.queryByRole('link', { name: 'Staff & HR' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Staff directory' })).toHaveAttribute('href', '/staff/directory');
  });
});


