import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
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
  listLibraryBorrowers: vi.fn(async ({ type = 'STUDENT', search = '' } = {}) => {
    const allBorrowers = {
      STUDENT: [
        { id: 'stu-1', fullName: 'Amina Hassan', identifier: 'ADM-2026-014' },
        { id: 'stu-2', fullName: 'Brian Kamau', identifier: 'ADM-2026-021' },
      ],
      TEACHER: [
        { id: 'tch-1', fullName: 'Samuel Ochieng', identifier: 'EMP-104' },
      ],
      STAFF: [
        { id: 'stf-1', fullName: 'Beatrice Muthoni', identifier: 'STF-009' },
      ],
    };
    const q = search.trim().toLowerCase();
    const rows = (allBorrowers[type] || []).filter((person) =>
      q
        ? `${person.fullName} ${person.identifier}`.toLowerCase().includes(q)
        : true,
    );
    return { borrowers: rows };
  }),
  getLibraryBook: vi.fn(async (bookId) => {
    const match = catalogFixture.find((item) => item.id === bookId);
    if (!match) return null;
    return {
      ...match,
      publisher: 'East African Educational Publishers',
      publicationYear: 2024,
      edition: '3rd Edition',
      dailyFineAmount: 25,
      description: 'Core curriculum reference for junior secondary learners.',
      copies: [
        {
          id: `${bookId}-copy-1`,
          accessionNumber: 'LIB-101-01',
          status: 'AVAILABLE',
          acquiredDate: '2026-09-01',
          conditionNote: 'Good condition',
        },
      ],
    };
  }),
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

import { LibraryBookFormPage } from '../LibraryBookFormPage.jsx';
import { LibraryIssueBookPage } from '../LibraryIssueBookPage.jsx';
import { LibraryPage } from '../LibraryPage.jsx';

function renderLibraryRoutes(initialRoute = '/library') {
  return renderWithProviders(
    <Routes>
      <Route path="/library" element={<LibraryPage />} />
      <Route path="/library/new" element={<LibraryBookFormPage />} />
      <Route path="/library/issue" element={<LibraryIssueBookPage />} />
      <Route
        path="/library/books/:bookId/edit"
        element={<LibraryBookFormPage />}
      />
    </Routes>,
    { route: initialRoute },
  );
}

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

  it('opens Book Details when clicking a book title', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LibraryPage />);

    const bookTitleButton = await screen.findByRole('button', {
      name: 'Discovering Mathematics Grade 7',
    });
    await user.click(bookTitleButton);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('heading', {
        name: 'Discovering Mathematics Grade 7',
      }),
    ).toBeInTheDocument();
    expect(
      await within(dialog).findByText(
        'East African Educational Publishers',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('3rd Edition')).toBeInTheDocument();
    expect(
      within(dialog).getByText(
        'Core curriculum reference for junior secondary learners.',
      ),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('LIB-101-01')).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', { name: 'Close' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('navigates to Add Book page with validation, copy stepper preview, live catalog preview, and submission', async () => {
    const { createLibraryBook } = await import('../../../lib/libraryApi.js');
    createLibraryBook.mockClear();
    createLibraryBook.mockResolvedValueOnce({ id: 'book-new', title: 'Civic Studies Form 1' });

    const user = userEvent.setup();
    renderLibraryRoutes('/library');

    const addLink = await screen.findByRole('link', { name: /add book/i });
    await user.click(addLink);

    expect(
      await screen.findByRole('heading', { name: 'Add book to library' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    const titleInput = screen.getByLabelText(/book title/i);
    expect(titleInput).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Add to catalog' }));
    expect(screen.getByText('Enter the book title.')).toBeInTheDocument();
    expect(screen.getByText("Enter the author's name.")).toBeInTheDocument();
    expect(createLibraryBook).not.toHaveBeenCalled();

    await user.type(titleInput, 'Civic Studies Form 1');
    await user.type(screen.getByLabelText(/author/i), 'Grace Wanjiku');
    await user.type(screen.getByLabelText(/isbn/i), '978-9966-10-400-1');
    await user.selectOptions(screen.getByLabelText(/category/i), 'cat-1');
    await user.type(screen.getByLabelText(/shelf location/i), 'Shelf D-03');

    await user.click(screen.getByRole('button', { name: 'Increase initial copies' }));
    await user.click(screen.getByRole('button', { name: 'Increase initial copies' }));
    expect(screen.getByText('3 available copies')).toBeInTheDocument();
    expect(screen.getByText('LIB-01 – LIB-03')).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/accession prefix/i));
    await user.type(screen.getByLabelText(/accession prefix/i), 'civ');
    expect(screen.getByText('CIV-01 – CIV-03')).toBeInTheDocument();
    expect(screen.getByText('3 / 3 available')).toBeInTheDocument();

    await user.type(
      screen.getByLabelText(/notes \/ description/i),
      'Introductory civics textbook.',
    );
    expect(screen.getByText('29 / 1000')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add to catalog' }));

    await waitFor(() => {
      expect(createLibraryBook).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Civic Studies Form 1',
          author: 'Grace Wanjiku',
          isbn: '978-9966-10-400-1',
          categoryId: 'cat-1',
          shelfLocation: 'Shelf D-03',
          initialCopies: 3,
          accessionPrefix: 'CIV',
          dailyFineAmount: 20,
          description: 'Introductory civics textbook.',
        }),
        { schoolId: 'school-1' },
      );
    });

    expect(
      await screen.findByRole('heading', { name: 'Library management' }),
    ).toBeInTheDocument();
  });

  it('supports batch cataloging on Add Book page when "Add another book after saving" is checked', async () => {
    const { createLibraryBook } = await import('../../../lib/libraryApi.js');
    createLibraryBook.mockClear();
    createLibraryBook.mockResolvedValueOnce({ id: 'book-batch-1', title: 'Atlas One' });

    const user = userEvent.setup();
    renderLibraryRoutes('/library/new');

    expect(
      await screen.findByRole('heading', { name: 'Add book to library' }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/book title/i), 'Atlas One');
    await user.type(screen.getByLabelText(/author/i), 'Jane Doe');
    await user.selectOptions(screen.getByLabelText(/category/i), 'cat-2');
    await user.click(
      screen.getByRole('checkbox', {
        name: /add another book after saving/i,
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Add to catalog' }));

    await waitFor(() => {
      expect(createLibraryBook).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByRole('heading', { name: 'Add book to library' }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText(/book title/i)).toHaveValue('');
      expect(screen.getByLabelText(/author/i)).toHaveValue('');
    });
    expect(screen.getByLabelText(/category/i)).toHaveValue('cat-2');
  });

  it('navigates to Edit Book page from catalog row and saves updates', async () => {
    const { updateLibraryBook } = await import('../../../lib/libraryApi.js');
    updateLibraryBook.mockClear();
    updateLibraryBook.mockResolvedValueOnce({ id: 'book-1' });

    const user = userEvent.setup();
    renderLibraryRoutes('/library');

    const editLink = await screen.findByRole('link', {
      name: 'Edit Discovering Mathematics Grade 7',
    });
    await user.click(editLink);

    expect(
      await screen.findByRole('heading', { name: 'Edit catalog book' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/book title/i)).toHaveValue(
      'Discovering Mathematics Grade 7',
    );

    const shelfInput = screen.getByLabelText(/shelf location/i);
    await user.clear(shelfInput);
    await user.type(shelfInput, 'Shelf A-09');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(updateLibraryBook).toHaveBeenCalledWith(
        'book-1',
        expect.objectContaining({
          title: 'Discovering Mathematics Grade 7',
          shelfLocation: 'Shelf A-09',
        }),
        { schoolId: 'school-1' },
      );
    });

    expect(
      await screen.findByRole('heading', { name: 'Library management' }),
    ).toBeInTheDocument();
  });

  it('navigates to Issue Book page with validation, borrower role switching, presets, and submission', async () => {
    const { issueLibraryLoan } = await import('../../../lib/libraryApi.js');
    issueLibraryLoan.mockClear();
    issueLibraryLoan.mockResolvedValueOnce({
      id: 'loan-new-1',
      accessionNumber: 'LIB-101-01',
    });

    const user = userEvent.setup();
    renderLibraryRoutes('/library');

    const issueLink = await screen.findByRole('link', { name: /issue book/i });
    await user.click(issueLink);

    expect(
      await screen.findByRole('heading', { name: 'Issue library book' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm checkout' }));
    expect(
      screen.getByText('Select an available book to issue.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Select a borrower.')).toBeInTheDocument();
    expect(issueLibraryLoan).not.toHaveBeenCalled();

    await user.selectOptions(screen.getByLabelText(/book title/i), 'book-1');
    await waitFor(() => {
      expect(screen.getByText('1 copy ready on shelf')).toBeInTheDocument();
    });
    await user.selectOptions(
      screen.getByLabelText(/physical copy/i),
      'book-1-copy-1',
    );

    await user.click(screen.getByRole('button', { name: 'Teacher' }));
    expect(
      await screen.findByRole('option', {
        name: /Samuel Ochieng · EMP-104/i,
      }),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/select borrower/i), 'tch-1');

    await user.click(screen.getByRole('button', { name: '7 days' }));
    await user.type(
      screen.getByLabelText(/checkout note/i),
      'Issued for Grade 7 math term project.',
    );
    expect(screen.getByText('37 / 300')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm checkout' }));

    await waitFor(() => {
      expect(issueLibraryLoan).toHaveBeenCalledWith(
        expect.objectContaining({
          bookId: 'book-1',
          copyId: 'book-1-copy-1',
          borrowerType: 'TEACHER',
          borrowerId: 'tch-1',
          notes: 'Issued for Grade 7 math term project.',
        }),
        { schoolId: 'school-1' },
      );
    });

    expect(
      await screen.findByRole('heading', { name: 'Library management' }),
    ).toBeInTheDocument();
  });

  it('pre-selects book from catalog row Issue button and supports batch checkout', async () => {
    const { issueLibraryLoan } = await import('../../../lib/libraryApi.js');
    issueLibraryLoan.mockClear();
    issueLibraryLoan.mockResolvedValueOnce({
      id: 'loan-batch-1',
      accessionNumber: 'LIB-101-01',
    });

    const user = userEvent.setup();
    renderLibraryRoutes('/library');

    expect(
      await screen.findByText('Discovering Mathematics Grade 7'),
    ).toBeInTheDocument();

    const mathRow = screen
      .getByText('Discovering Mathematics Grade 7')
      .closest('tr');
    await user.click(within(mathRow).getByRole('button', { name: 'Issue' }));

    expect(
      await screen.findByRole('heading', { name: 'Issue library book' }),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByLabelText(/book title/i)).toHaveValue('book-1');
    });

    expect(
      await screen.findByRole('option', {
        name: /Amina Hassan · ADM-2026-014/i,
      }),
    ).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText(/select borrower/i), 'stu-1');

    await user.click(
      screen.getByRole('checkbox', {
        name: /issue another book after checkout/i,
      }),
    );

    await user.click(screen.getByRole('button', { name: 'Confirm checkout' }));

    await waitFor(() => {
      expect(issueLibraryLoan).toHaveBeenCalledTimes(1);
    });

    expect(
      screen.getByRole('heading', { name: 'Issue library book' }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByLabelText(/book title/i)).toHaveValue('');
      expect(screen.getByLabelText(/select borrower/i)).toHaveValue('');
    });
  });

  it('exports the filtered library book list via Export to CSV and disables when empty', async () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue('blob:library-csv');
    const revokeObjectURL = vi
      .spyOn(URL, 'revokeObjectURL')
      .mockImplementation(() => {});
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      const user = userEvent.setup();
      renderWithProviders(<LibraryPage />);

      expect(
        await screen.findByText('Discovering Mathematics Grade 7'),
      ).toBeInTheDocument();

      const exportButton = screen.getByRole('button', {
        name: /export to csv/i,
      });
      expect(exportButton).toBeEnabled();

      await user.click(screen.getByRole('button', { name: 'Available' }));
      await waitFor(() => {
        expect(screen.getByText('2 matching titles')).toBeInTheDocument();
      });

      await user.click(exportButton);

      await waitFor(() => {
        expect(createObjectURL).toHaveBeenCalledTimes(1);
      });
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURL).toHaveBeenCalledWith('blob:library-csv');

      const blob = createObjectURL.mock.calls[0][0];
      const csvText = await blob.text();
      expect(csvText).toContain('Title,Subtitle,Author,ISBN,Category');
      expect(csvText).toContain('Discovering Mathematics Grade 7');
      expect(csvText).toContain('Integrated Science Atlas');
      expect(csvText).not.toContain('The River Between');

      await user.type(
        screen.getByRole('searchbox', { name: 'Search library catalog' }),
        'zzzz-no-match',
      );
      expect(
        await screen.findByText('No books match your current search or filters'),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /export to csv/i }),
      ).toBeDisabled();
    } finally {
      createObjectURL.mockRestore();
      revokeObjectURL.mockRestore();
      clickSpy.mockRestore();
    }
  });
});
