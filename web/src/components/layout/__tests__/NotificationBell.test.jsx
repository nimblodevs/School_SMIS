import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { NotificationBell } from '../NotificationBell.jsx';

const sampleAlerts = [
  {
    id: 'alert-1',
    title: 'Overdue library returns flagged',
    description: 'Three issued textbook copies have exceeded the return window.',
    category: 'Library',
    severity: 'urgent',
    timestamp: '10 min ago',
    href: '/library',
    read: false,
  },
  {
    id: 'alert-2',
    title: 'Term 3 fee arrears pending follow-up',
    description: 'Eighteen student fee invoices are past due.',
    category: 'Finance',
    severity: 'warning',
    timestamp: '30 min ago',
    href: '/fees',
    read: false,
  },
  {
    id: 'alert-3',
    title: 'Monthly compliance log archived',
    description: 'Records have been verified.',
    category: 'System',
    severity: 'info',
    timestamp: 'Yesterday',
    href: '/audit-logs',
    read: true,
  },
];

describe('NotificationBell', () => {
  it('shows unread alert count and toggles individual read/unread state in local state', async () => {
    const user = userEvent.setup();

    renderWithProviders(<NotificationBell initialAlerts={sampleAlerts} />);

    const trigger = screen.getByRole('button', {
      name: 'System alerts (2 unread)',
    });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'System alerts' });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByText('2 unread of 3')).toBeInTheDocument();

    const firstAlertItem = within(dialog)
      .getByRole('link', { name: 'Overdue library returns flagged' })
      .closest('li');
    expect(within(firstAlertItem).getByText('Unread')).toBeInTheDocument();

    await user.click(
      within(firstAlertItem).getByRole('button', { name: 'Mark as read' }),
    );

    expect(
      screen.getByRole('button', { name: 'System alerts (1 unread)' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('1 unread of 3')).toBeInTheDocument();
    expect(within(firstAlertItem).queryByText('Unread')).not.toBeInTheDocument();

    await user.click(
      within(firstAlertItem).getByRole('button', { name: 'Mark as unread' }),
    );

    expect(
      screen.getByRole('button', { name: 'System alerts (2 unread)' }),
    ).toBeInTheDocument();
    expect(within(firstAlertItem).getByText('Unread')).toBeInTheDocument();
  });

  it('filters unread alerts and marks all alerts as read', async () => {
    const user = userEvent.setup();

    renderWithProviders(<NotificationBell initialAlerts={sampleAlerts} />);

    await user.click(
      screen.getByRole('button', { name: 'System alerts (2 unread)' }),
    );

    const dialog = screen.getByRole('dialog', { name: 'System alerts' });

    await user.click(within(dialog).getByRole('tab', { name: 'Unread (2)' }));
    expect(
      within(dialog).queryByRole('link', {
        name: 'Monthly compliance log archived',
      }),
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Mark all read' }),
    );

    expect(
      screen.getByRole('button', { name: 'System alerts (no unread alerts)' }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('No unread alerts')).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Show all alerts' }),
    );
    expect(
      within(dialog).getByRole('link', {
        name: 'Monthly compliance log archived',
      }),
    ).toBeInTheDocument();
  });

  it('marks an alert as read when clicked and closes on Escape', async () => {
    const user = userEvent.setup();

    renderWithProviders(<NotificationBell initialAlerts={sampleAlerts} />);

    const trigger = screen.getByRole('button', {
      name: 'System alerts (2 unread)',
    });
    await user.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'System alerts' });
    await user.click(
      within(dialog).getByRole('link', {
        name: 'Overdue library returns flagged',
      }),
    );

    expect(
      screen.queryByRole('dialog', { name: 'System alerts' }),
    ).not.toBeInTheDocument();

    const updatedTrigger = screen.getByRole('button', {
      name: 'System alerts (1 unread)',
    });
    await user.click(updatedTrigger);
    expect(
      screen.getByRole('dialog', { name: 'System alerts' }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: 'System alerts' }),
    ).not.toBeInTheDocument();
  });
});
