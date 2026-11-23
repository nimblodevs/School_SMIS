import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { DashboardSummary } from '../DashboardSummary.jsx';

const baseSummary = {
  totalStudents: 482,
  activeStudents: 470,
  totalTeachers: 34,
  activeTeachers: 32,
  totalStaff: 12,
  pendingAdmissions: 18,
  totalAdmissions: 95,
  pendingFeePayments: {
    outstandingAmount: 245000,
    pendingCount: 14,
    overdueCount: 3,
  },
  library: {
    totalTitles: 620,
    totalCopies: 1840,
    availableCopies: 1698,
    booksIssued: 142,
    overdueReturns: 7,
  },
  trends: {
    totalStudents: { percentChange: 4.2, direction: 'up', tone: 'positive' },
    activeTeachers: { delta: 2, newLabel: 'new this month', direction: 'up', tone: 'positive' },
    pendingFeePayments: { percentChange: -12.5, direction: 'down', tone: 'positive' },
    pendingAdmissions: { delta: 5, newLabel: 'new this month', direction: 'up', tone: 'neutral' },
    library: { delta: 24, newLabel: 'loans this month', direction: 'up', tone: 'positive' },
  },
};

describe('DashboardSummary', () => {
  it('renders enrollment, finance, admissions, and library circulation metrics', () => {
    renderWithProviders(
      <DashboardSummary
        summary={baseSummary}
        school={{ schoolType: 'single' }}
        user={{ role: 'ADMIN' }}
      />,
    );

    expect(screen.getByText('482')).toBeInTheDocument();
    expect(screen.getByText('+4.2% from last month')).toBeInTheDocument();
    expect(screen.getByText('32')).toBeInTheDocument();
    expect(screen.getByText('+2 new this month')).toBeInTheDocument();
    expect(screen.getByText('18')).toBeInTheDocument();
    expect(screen.getByText('-12.5% from last month')).toBeInTheDocument();
    expect(screen.getByText(/3 overdue · 14 open invoices/i)).toBeInTheDocument();

    expect(screen.getByText('Total Books')).toBeInTheDocument();
    expect(screen.getByText('1,840')).toBeInTheDocument();
    expect(screen.getByText('Books Issued')).toBeInTheDocument();
    expect(screen.getByText('142')).toBeInTheDocument();
    expect(screen.getByText('Overdue Returns')).toBeInTheDocument();
    expect(screen.getByText('7')).toBeInTheDocument();
    expect(screen.getByText('Follow-up required')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: /view students/i })).toHaveAttribute('href', '/students');
    expect(screen.getByRole('link', { name: /open library/i })).toHaveAttribute('href', '/library');
  });

  it('shows on-time status when overdue returns are zero', () => {
    renderWithProviders(
      <DashboardSummary
        summary={{
          ...baseSummary,
          library: { ...baseSummary.library, overdueReturns: 0 },
        }}
        user={{ role: 'ADMIN' }}
      />,
    );

    expect(screen.getByText('All returns on time')).toBeInTheDocument();
    expect(screen.queryByText('Follow-up required')).not.toBeInTheDocument();
  });

  it('renders loading, no-school, and error retry states', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = renderWithProviders(
      <DashboardSummary isLoading user={{ role: 'ADMIN' }} />,
    );
    expect(screen.getByLabelText('Loading school statistics')).toHaveAttribute('aria-busy', 'true');

    rerender(<DashboardSummary hasSchool={false} user={{ role: 'ADMIN' }} />);
    expect(screen.getByText('No school profile selected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start school setup/i })).toHaveAttribute('href', '/onboarding');

    rerender(
      <DashboardSummary
        isError
        errorMessage="Gateway timeout"
        onRetry={onRetry}
        user={{ role: 'ADMIN' }}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Gateway timeout');
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('gates drilldown links by user role permissions', () => {
    renderWithProviders(
      <DashboardSummary
        summary={baseSummary}
        user={{ role: 'BURSAR', modulePermissions: [] }}
      />,
    );

    expect(screen.getByRole('link', { name: /review fees/i })).toHaveAttribute('href', '/fees');
    expect(screen.queryByRole('link', { name: /view students/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /manage teachers/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /open library/i })).not.toBeInTheDocument();
  });
});
