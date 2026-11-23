import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';
import { UpcomingEvents } from '../UpcomingEvents.jsx';

const todayIso = new Date().toISOString().slice(0, 10);
const tomorrowIso = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

const eventsFixture = {
  counts: { total: 2, exams: 1, activities: 1 },
  events: [
    {
      id: 'evt-exam-1',
      title: 'End-of-Term Mathematics Exam',
      date: todayIso,
      category: 'EXAM',
      categoryLabel: 'Examination',
      subtitle: 'Grade 7 · Main Hall',
    },
    {
      id: 'evt-act-1',
      title: 'Inter-House Science Fair',
      date: tomorrowIso,
      category: 'ACTIVITY',
      categoryLabel: 'School activity',
      subtitle: 'Science Block',
    },
  ],
};

describe('UpcomingEvents', () => {
  it('displays school activities and exam dates and switches date ranges', async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    const onDateChange = vi.fn();

    renderWithProviders(
      <UpcomingEvents
        eventsData={eventsFixture}
        rangeWindow="all"
        onRangeChange={onRangeChange}
        onDateChange={onDateChange}
        user={{ role: 'ADMIN' }}
      />,
    );

    expect(screen.getByText('1 exam · 1 activity')).toBeInTheDocument();
    expect(screen.getByText('End-of-Term Mathematics Exam')).toBeInTheDocument();
    expect(screen.getByText('Inter-House Science Fair')).toBeInTheDocument();
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next 7 days' }));
    expect(onRangeChange).toHaveBeenCalledWith('7d');
  });

  it('filters by date via DatePicker and allows clearing active date filter', async () => {
    const user = userEvent.setup();
    const onDateChange = vi.fn();

    const { rerender } = renderWithProviders(
      <UpcomingEvents
        eventsData={eventsFixture}
        selectedDate=""
        onDateChange={onDateChange}
        onRangeChange={vi.fn()}
        user={{ role: 'ADMIN' }}
      />,
    );

    await user.click(screen.getByRole('button', { name: /filter by date/i }));
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(onDateChange).toHaveBeenCalledWith(todayIso);

    rerender(
      <UpcomingEvents
        eventsData={{ counts: { total: 0, exams: 0, activities: 0 }, events: [] }}
        selectedDate={todayIso}
        onDateChange={onDateChange}
        onRangeChange={vi.fn()}
        user={{ role: 'ADMIN' }}
      />,
    );

    expect(screen.getByText('No events scheduled on this date')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /show all upcoming/i }));
    expect(onDateChange).toHaveBeenCalledWith('');
  });
});
