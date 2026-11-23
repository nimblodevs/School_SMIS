import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { RecentAttendance } from '../RecentAttendance.jsx';

const attendanceFixture = {
  date: '2026-11-23',
  totals: {
    totalMarked: 120,
    presentCount: 112,
    absentCount: 6,
    lateCount: 2,
    excusedCount: 0,
    presentRate: 93,
    absentRate: 5,
  },
  groups: [
    {
      id: 'g-1',
      label: 'Grade 7 East',
      branchName: 'Main Campus',
      totalMarked: 40,
      presentCount: 38,
      absentCount: 2,
      lateCount: 0,
      excusedCount: 0,
      presentRate: 95,
      lastMarkedAt: '2026-11-23T08:15:00.000Z',
    },
  ],
};

describe('RecentAttendance', () => {
  it('renders overall and stream-level present vs absent visual bars', async () => {
    const user = userEvent.setup();
    const onRefresh = vi.fn();

    renderWithProviders(
      <RecentAttendance
        attendance={attendanceFixture}
        user={{ role: 'ADMIN' }}
        onRefresh={onRefresh}
      />,
    );

    expect(screen.getByText('Recent attendance')).toBeInTheDocument();
    expect(screen.getByText('120 learners marked across 1 stream')).toBeInTheDocument();
    expect(screen.getByText('Grade 7 East')).toBeInTheDocument();
    expect(screen.getByText('93% present')).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'Overall: 112 present, 6 absent out of 120 marked learners',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('img', {
        name: 'Grade 7 East: 38 present, 2 absent out of 40 marked learners',
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /refresh/i }));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders empty state when no attendance is marked and handles error retry', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = renderWithProviders(
      <RecentAttendance
        attendance={{
          date: '2026-11-23',
          activeEnrolledCount: 240,
          latestRecordedDate: '2026-11-20',
          totals: { totalMarked: 0, presentCount: 0, absentCount: 0, lateCount: 0, excusedCount: 0 },
          groups: [],
        }}
        user={{ role: 'TEACHER' }}
      />,
    );

    expect(screen.getByText('No attendance marked yet today')).toBeInTheDocument();
    expect(screen.getByText(/240 active learners enrolled/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view learner directory/i })).toHaveAttribute('href', '/students');

    rerender(
      <RecentAttendance
        isError
        errorMessage="Attendance service unavailable"
        onRetry={onRetry}
        user={{ role: 'TEACHER' }}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Attendance service unavailable');
    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
