import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';

vi.mock('../../../lib/useAuth.js', () => ({
  useAuth: (selector) =>
    selector({
      user: {
        id: 'user-1',
        role: 'ADMIN',
        schoolId: 'school-1',
        modulePermissions: ['STUDENTS', 'FEES', 'LIBRARY'],
      },
    }),
}));

vi.mock('../../../lib/developmentPageAccess.js', () => ({
  canAccessAllPagesInDevelopment: () => false,
}));

import { Sidebar } from '../sidebar.jsx';

describe('Sidebar', () => {
  it('supports desktop collapse toggle and collapsed submenu flyouts', async () => {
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
});
