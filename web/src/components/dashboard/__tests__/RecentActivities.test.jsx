import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { RecentActivities } from '../RecentActivities.jsx';

const logsFixture = {
  total: 3,
  logs: [
    {
      id: 'log-1',
      action: 'LIBRARY_LOAN_ISSUED',
      actorName: 'Grace Wanjiku',
      createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      activity: {
        category: 'library',
        categoryLabel: 'Library',
        title: 'Library book checked out',
        description: 'Issued Discovering Mathematics Grade 7 to Amina Ochieng',
        href: '/library',
      },
    },
    {
      id: 'log-2',
      action: 'APPLICATION_SUBMITTED',
      actorName: 'Samuel Kamau',
      createdAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      activity: {
        category: 'admissions',
        categoryLabel: 'Admissions',
        title: 'New admission application',
        description: 'Application submitted for Brian Kiprop (Grade 4)',
        href: '/admissions',
      },
    },
    {
      id: 'log-3',
      action: 'SCHOOL_SETTINGS_UPDATED',
      actorName: 'Admin User',
      createdAt: new Date(Date.now() - 86_400_000).toISOString(),
      activity: {
        category: 'settings',
        categoryLabel: 'Settings',
        title: 'System settings updated',
        description: 'Updated term calendar configuration',
        href: '/school/profile',
      },
    },
  ],
};

describe('RecentActivities', () => {
  it('renders activity entries with relative times and category filters', async () => {
    const user = userEvent.setup();
    const onCategoryChange = vi.fn();

    renderWithProviders(
      <RecentActivities
        logsData={logsFixture}
        category="all"
        onCategoryChange={onCategoryChange}
      />,
    );

    expect(screen.getByText('3 events')).toBeInTheDocument();
    expect(screen.getByText('Library book checked out')).toBeInTheDocument();
    expect(screen.getByText('New admission application')).toBeInTheDocument();
    expect(screen.getByText('System settings updated')).toBeInTheDocument();
    expect(screen.getByText('By Grace Wanjiku')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Library' }));
    expect(onCategoryChange).toHaveBeenCalledWith('library');
  });

  it('shows empty filter state and resets back to all activity', async () => {
    const user = userEvent.setup();
    const onCategoryChange = vi.fn();

    renderWithProviders(
      <RecentActivities
        logsData={{ total: 0, logs: [] }}
        category="library"
        onCategoryChange={onCategoryChange}
      />,
    );

    expect(screen.getByText('No library activity recorded yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /show all activity/i }));
    expect(onCategoryChange).toHaveBeenCalledWith('all');
  });
});
