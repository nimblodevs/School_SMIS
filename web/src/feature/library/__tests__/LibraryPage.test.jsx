import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../../test/renderWithProviders.jsx';

const catalogFixture = [
  {
    id: 'book-1',
    title: 'Discovering Mathematics Grade 7',
    subtitle: 'Learner Workbook',
    author: 'Peter Njoroge',
    isbn: '978-9966-46-123-0',
    categoryId: 'cat-1',
    categoryName: 'Textbooks',
    subjectArea: 'Mathematics',
    gradeLevel: 'Grade 7',
    shelfLocation: 'Shelf A-04',
    availableCopies: 4,
    totalCopies: 5,
    createdAt: '2026-09-01T10:00:00.000Z',
  },
  {
    id: 'book-2',
    title: 'The River Between',
    subtitle: '',
    author: 'Ngugi wa Thiong’o',
    isbn: '978-0-435-90548-4',
    categoryId: 'cat-2',
    categoryName: 'Literature',
    subjectArea: 'English',
    gradeLevel: 'Grade 9',
    shelfLocation: 'Shelf B-11',
    availableCopies: 0,
    totalCopies: 3,
    createdAt: '2026-10-15T10:00:00.000Z',
  },
  {
    id: 'book-3',
    title: 'Integrated Science Atlas',
    subtitle: 'Visual Lab Companion',
    author: 'Miriam Achieng',
    isbn: '978-9966-22-880-2',
    categoryId: 'cat-1',
    categoryName: 'Textbooks',
    subjectArea: 'Science',
    gradeLevel: 'Grade 8',
    shelfLocation: 'Shelf C-02',
    availableCopies: 2,
    totalCopies: 2,
    createdAt: '2026-11-01T10:00:00.000Z',
  },
];

const mockListBooks = vi.fn(async (params = {}) => {
  const query = (params.search || '').trim().toLowerCase();
  const normalizedIsbn = query.replaceAll('-', '');
  const searchBy = params.searchBy || 'all';

  let items = catalogFixture.filter((book) => {
    if (params.categoryId && book.categoryId !== params.categoryId) return false;
    if (params.subjectArea && book.subjectArea !== params.subjectArea) return false;
    if (params.availability === 'available' && book.availableCopies <= 0) return false;
    if (params.availability === 'out' && book.availableCopies > 0) return false;
    if (!query) return true;

    const cleanBookIsbn = (book.isbn || '').toLowerCase().replaceAll('-', '');
    if (searchBy === 'isbn') {
      return Boolean(normalizedIsbn) && cleanBookIsbn.includes(normalizedIsbn);
    }
    if (searchBy === 'title') {
      return `${book.title} ${book.subtitle}`.toLowerCase().includes(query);
    }
    if (searchBy === 'author') {
      return book.author.toLowerCase().includes(query);
    }
    return (
      `${book.title} ${book.subtitle} ${book.author} ${book.subjectArea} ${book.shelfLocation}`
        .toLowerCase()
        .includes(query) ||
      (Boolean(normalizedIsbn) && cleanBookIsbn.includes(normalizedIsbn))
    );
  });

  if (params.sort === 'title_desc') {
    items = [...items].sort((a, b) => b.title.localeCompare(a.title));
  } else if (params.sort === 'author_asc') {
    items = [...items].sort((a, b) => a.author.localeCompare(b.author));
  } else if (params.sort === 'available_desc') {
    items = [...items].sort((a, b) => b.availableCopies - a.availableCopies);
  } else {
    items = [...items].sort((a, b) => a.title.localeCompare(b.title));
  }

  return {
    items,
    pagination: {
      page: params.page || 1,
      pageSize: params.pageSize || 12,
      total: items.length,
      totalPages: 1,
    },
  };
});

vi.mock('../../../lib/useAuth.js', () => ({
  useAuth: (selector) =>
    selector({
      user: {
        id: 'user-admin',
        role: 'ADMIN',
        schoolId: 'school-1',
        modulePermissions: ['LIBRARY'],
      },
    }),
}));

vi.mock('../../../lib/libraryApi.js', () => ({
  getLibrarySummary: vi.fn(async () => ({
    totalTitles: 3,
    totalCopies: 10,
    availableCopies: 6,
    activeLoans: 4,
    overdueLoans: 1,
    outstandingFines: 200,
    categoriesCount: 2,
  })),
  listLibraryCategories: vi.fn(async () => ({
    categories: [
      { id: 'cat-1', name: 'Textbooks', isActive: true },
      { id: 'cat-2', name: 'Literature', isActive: true },
    ],
  })),
  listLibraryBooks: (...args) => mockListBooks(...args),
  listLibraryLoans: vi.fn(async () => ({
    items: [],
    pagination: { page: 1, pageSize: 15, total: 0, totalPages: 1 },
  })),
  listLibraryBorrowers: vi.fn(async () => ({ borrowers: [] })),
  getLibraryBook: vi.fn(),
  createLibraryBook: vi.fn(),
  updateLibraryBook: vi.fn(),
  addLibraryBookCopies: vi.fn(),
  updateLibraryCopy: vi.fn(),
  createLibraryCategory: vi.fn(),
  updateLibraryCategory: vi.fn(),
  issueLibraryLoan: vi.fn(),
  returnLibraryLoan: vi.fn(),
  renewLibraryLoan: vi.fn(),
  markLibraryFinePaid: vi.fn(),
}));

import { LibraryPage } from '../LibraryPage.jsx';

describe('LibraryPage search and filtering bar', () => {
  beforeEach(() => {
    mockListBooks.mockClear();
  });

  it('supports scoped search by ISBN (ignoring hyphens), author, and title', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LibraryPage />);

    expect(await screen.findByText('Discovering Mathematics Grade 7')).toBeInTheDocument();
    expect(screen.getByText('The River Between')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Search library catalog' });

    await user.click(screen.getByRole('button', { name: 'ISBN' }));
    await user.type(searchInput, '9789966461230{Enter}');

    await waitFor(() => {
      expect(screen.getByText('1 matching title')).toBeInTheDocument();
    });
    expect(screen.getByText('Discovering Mathematics Grade 7')).toBeInTheDocument();
    expect(screen.queryByText('The River Between')).not.toBeInTheDocument();
    expect(mockListBooks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: '9789966461230',
        searchBy: 'isbn',
      }),
      expect.any(Object),
    );

    await user.click(screen.getByRole('button', { name: 'Clear search query' }));
    await user.click(screen.getByRole('button', { name: 'Author' }));
    await user.type(searchInput, 'Ngugi{Enter}');

    await waitFor(() => {
      expect(screen.getByText('The River Between')).toBeInTheDocument();
      expect(screen.queryByText('Discovering Mathematics Grade 7')).not.toBeInTheDocument();
    });
  });

  it('filters by category, subject, availability, and resets via Clear filters', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LibraryPage />);

    expect(await screen.findByText('Discovering Mathematics Grade 7')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by category'), 'cat-1');
    await user.selectOptions(screen.getByLabelText('Filter by subject'), 'Science');
    await user.click(screen.getByRole('button', { name: 'Available' }));

    await waitFor(() => {
      expect(screen.getByText('Integrated Science Atlas')).toBeInTheDocument();
      expect(screen.queryByText('Discovering Mathematics Grade 7')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Checked out' }));
    expect(
      await screen.findByText('No books match your current search or filters'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /reset search & filters/i }));

    await waitFor(() => {
      expect(screen.getByText('3 matching titles')).toBeInTheDocument();
    });
    expect(screen.getByText('Discovering Mathematics Grade 7')).toBeInTheDocument();
    expect(screen.getByText('The River Between')).toBeInTheDocument();
  });

  it('focuses the catalog search input when pressing "/"', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LibraryPage />);

    const searchInput = await screen.findByRole('searchbox', {
      name: 'Search library catalog',
    });
    expect(searchInput).not.toHaveFocus();

    await user.keyboard('/');
    expect(searchInput).toHaveFocus();
  });
});
