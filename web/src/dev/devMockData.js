// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Realistic School SMIS development datasets and stateful mock handlers so all
// dashboard widgets and the Library module can be tested before DB seeding.

import { DEV_MOCK_SCHOOL_ID } from "./devMockState.js";

const BRANCH_MAIN_ID = "dev-branch-0001-main";
const BRANCH_WEST_ID = "dev-branch-0002-westlands";
const STORAGE_KEY = "schoolSmisDevMockStoreV1";

function isoDaysFromToday(offsetDays) {
  const base = new Date();
  base.setUTCHours(0, 0, 0, 0);
  return new Date(base.getTime() + offsetDays * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

function isoMinutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60_000).toISOString();
}

export const DEV_MOCK_USER = {
  id: "dev-user-admin-001",
  fullName: "Grace Wanjiru",
  email: "grace.wanjiru@acaciagrove.ac.ke",
  role: "ADMIN",
  schoolId: DEV_MOCK_SCHOOL_ID,
  school: {
    id: DEV_MOCK_SCHOOL_ID,
    name: "Acacia Grove Academy",
    schoolName: "Acacia Grove Academy",
    slug: "acacia-grove-academy",
  },
  isActive: true,
  isDevMock: true,
};

const BASE_BRANCHES = [
  {
    id: BRANCH_MAIN_ID,
    schoolId: DEV_MOCK_SCHOOL_ID,
    name: "Main Campus · Karen",
    county: "Nairobi",
    subCounty: "Lang'ata",
    ward: "Karen",
    area: "Karen Hardy",
    nearestLandmark: "Bomas Junction",
    branchAdminName: "Samuel Njoroge",
    branchAdminTitle: "PRINCIPAL",
    branchAdminEmail: "principal.main@acaciagrove.ac.ke",
    branchAdminMobile: "+254712345001",
    documents: [],
  },
  {
    id: BRANCH_WEST_ID,
    schoolId: DEV_MOCK_SCHOOL_ID,
    name: "Westlands Prep Campus",
    county: "Nairobi",
    subCounty: "Westlands",
    ward: "Parklands",
    area: "Westlands",
    nearestLandmark: "Sarit Centre",
    branchAdminName: "Beatrice Mutiso",
    branchAdminTitle: "HEAD_TEACHER",
    branchAdminEmail: "head.westlands@acaciagrove.ac.ke",
    branchAdminMobile: "+254712345002",
    documents: [],
  },
];

const BASE_SCHOOL = {
  id: DEV_MOCK_SCHOOL_ID,
  name: "ACACIA GROVE ACADEMY",
  slug: "acacia-grove-academy",
  schoolCode: "AGA-001",
  schoolName: "ACACIA GROVE ACADEMY",
  schoolSlug: "acacia-grove-academy",
  schoolMotto: "Knowledge, Character, Excellence",
  visionStatement: "Nurturing curious, principled learners across Kenya.",
  missionStatement: "Delivering holistic CBC and secondary education.",
  officialPhone: "+254700112233",
  schoolEmail: "info@acaciagrove.ac.ke",
  phone: "+254700112233",
  email: "info@acaciagrove.ac.ke",
  website: "https://acaciagrove.ac.ke",
  schoolType: "multi-branch",
  schoolLocation: {
    county: "Nairobi",
    subCounty: "Lang'ata",
    ward: "Karen",
    area: "Karen Hardy",
  },
  headOfficeAddress: "P.O. Box 24510 - 00502, Karen, Nairobi",
  address: "P.O. Box 24510 - 00502, Karen, Nairobi",
  city: "Karen Hardy",
  county: "Nairobi",
  isActive: true,
  branches: BASE_BRANCHES,
  primaryAdmin: {
    name: "Grace Wanjiru",
    email: "grace.wanjiru@acaciagrove.ac.ke",
    mobile: "+254711223344",
  },
  logoUrl: null,
  documents: [],
  ownerships: [],
};

function createInitialStore() {
  const categories = [
    {
      id: "dev-cat-math",
      name: "Mathematics",
      code: "MAT",
      description: "Primary & Junior School numeracy and workbook titles.",
      isActive: true,
    },
    {
      id: "dev-cat-sci",
      name: "Science & Technology",
      code: "SCI",
      description: "Integrated Science, Biology, Chemistry, and lab guides.",
      isActive: true,
    },
    {
      id: "dev-cat-lit",
      name: "Literature & Languages",
      code: "LIT",
      description: "English readers, set books, and Kiswahili fasihi.",
      isActive: true,
    },
    {
      id: "dev-cat-hum",
      name: "Humanities & Atlas",
      code: "HUM",
      description: "Social Studies, History, CRE, and reference atlases.",
      isActive: true,
    },
    {
      id: "dev-cat-fic",
      name: "Junior Fiction",
      code: "FIC",
      description: "Guided reading storybooks for upper and lower primary.",
      isActive: true,
    },
  ];

  const books = [
    {
      id: "dev-book-1",
      title: "The River Between",
      subtitle: "East African Classics Edition",
      author: "Ngugi wa Thiong'o",
      isbn: "978-9966-46-123-0",
      categoryId: "dev-cat-lit",
      categoryName: "Literature & Languages",
      publisher: "East African Educational Publishers",
      publicationYear: 2022,
      edition: "Revised",
      subjectArea: "English Literature",
      gradeLevel: "Grade 8 - 9",
      shelfLocation: "Shelf A-12",
      dailyFineAmount: 25,
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: "Core Kenyan literature set text for upper grades.",
    },
    {
      id: "dev-book-2",
      title: "Comprehensive CBC Mathematics Grade 8",
      subtitle: "Learner's Course Book",
      author: "J. K. Mbugua & P. Mwangi",
      isbn: "978-9966-25-884-1",
      categoryId: "dev-cat-math",
      categoryName: "Mathematics",
      publisher: "Longhorn Publishers",
      publicationYear: 2024,
      edition: "3rd Edition",
      subjectArea: "Mathematics",
      gradeLevel: "Grade 8",
      shelfLocation: "Shelf B-04",
      dailyFineAmount: 20,
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: "Aligned to CBC Junior School mathematics strands.",
    },
    {
      id: "dev-book-3",
      title: "Integrated Science Explorer Grade 7",
      subtitle: "Practical Workbook & Manual",
      author: "Dr. Miriam Ochieng",
      isbn: "978-9966-31-512-7",
      categoryId: "dev-cat-sci",
      categoryName: "Science & Technology",
      publisher: "Oxford University Press EA",
      publicationYear: 2024,
      edition: "2nd Edition",
      subjectArea: "Integrated Science",
      gradeLevel: "Grade 7",
      shelfLocation: "Shelf C-02",
      dailyFineAmount: 30,
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: "Laboratory experiments and formative strand tasks.",
    },
    {
      id: "dev-book-4",
      title: "Kiswahili Mufti Darasa la Saba",
      subtitle: "Kitabu cha Mwanafunzi",
      author: "Wallah Bin Wallah",
      isbn: "978-9966-14-409-3",
      categoryId: "dev-cat-lit",
      categoryName: "Literature & Languages",
      publisher: "Longhorn Publishers",
      publicationYear: 2023,
      edition: "Updated",
      subjectArea: "Kiswahili",
      gradeLevel: "Grade 7",
      shelfLocation: "Shelf A-18",
      dailyFineAmount: 20,
      branchId: BRANCH_WEST_ID,
      isActive: true,
      description: "Sarufi, insha, na ufahamu wa Kiswahili.",
    },
    {
      id: "dev-book-5",
      title: "Kenya & East Africa Comprehensive Atlas",
      subtitle: "Cartographic Reference",
      author: "Moran Cartography Team",
      isbn: "978-9966-63-018-4",
      categoryId: "dev-cat-hum",
      categoryName: "Humanities & Atlas",
      publisher: "Moran Publishers",
      publicationYear: 2025,
      edition: "5th Edition",
      subjectArea: "Social Studies",
      gradeLevel: "Grade 5 - 8",
      shelfLocation: "Reference R-01",
      dailyFineAmount: 40,
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: "Topographical maps, county profiles, and regional data.",
    },
    {
      id: "dev-book-6",
      title: "Adventures of Mzee Tortoise",
      subtitle: "Illustrated Reader Series",
      author: "Wanjiku Kabira",
      isbn: "978-9966-51-220-9",
      categoryId: "dev-cat-fic",
      categoryName: "Junior Fiction",
      publisher: "Phoenix Readers",
      publicationYear: 2021,
      edition: "1st Edition",
      subjectArea: "Reading Club",
      gradeLevel: "Grade 4 - 5",
      shelfLocation: "Shelf D-09",
      dailyFineAmount: 15,
      branchId: BRANCH_WEST_ID,
      isActive: true,
      description: "Short folk stories encouraging independent reading.",
    },
    {
      id: "dev-book-7",
      title: "Digital Literacy & Coding Fundamentals",
      subtitle: "Junior Secondary Guide",
      author: "A. Kiprop & S. Hassan",
      isbn: "978-9966-80-771-2",
      categoryId: "dev-cat-sci",
      categoryName: "Science & Technology",
      publisher: "Jomo Kenyatta Foundation",
      publicationYear: 2025,
      edition: "1st Edition",
      subjectArea: "Computer Studies",
      gradeLevel: "Grade 7 - 9",
      shelfLocation: "Shelf C-11",
      dailyFineAmount: 30,
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: "Scratch, logical thinking, and internet safety exercises.",
    },
    {
      id: "dev-book-8",
      title: "Foundation Primary Mathematics Grade 6",
      subtitle: "Revision & Practice",
      author: "C. Mutua & E. Kariuki",
      isbn: "978-9966-49-605-8",
      categoryId: "dev-cat-math",
      categoryName: "Mathematics",
      publisher: "KLB Publishers",
      publicationYear: 2023,
      edition: "4th Edition",
      subjectArea: "Mathematics",
      gradeLevel: "Grade 6",
      shelfLocation: "Shelf B-07",
      dailyFineAmount: 20,
      branchId: BRANCH_WEST_ID,
      isActive: true,
      description: "Worked examples and end-of-strand assessments.",
    },
  ];

  // Create tracked physical copies for each title (total = 44 copies)
  const copyCounts = {
    "dev-book-1": 8,
    "dev-book-2": 6,
    "dev-book-3": 6,
    "dev-book-4": 5,
    "dev-book-5": 4,
    "dev-book-6": 6,
    "dev-book-7": 4,
    "dev-book-8": 5,
  };

  const copies = [];
  books.forEach((book, bookIdx) => {
    const count = copyCounts[book.id] || 4;
    for (let i = 1; i <= count; i += 1) {
      copies.push({
        id: `dev-copy-${bookIdx + 1}-${i}`,
        bookId: book.id,
        accessionNumber: `LIB-20${bookIdx + 1}-${String(i).padStart(2, "0")}`,
        barcode: `97800${bookIdx + 1}${String(i).padStart(3, "0")}`,
        condition: i === count && bookIdx === 4 ? "FAIR" : "GOOD",
        conditionNote: i === count && bookIdx === 4 ? "Minor spine wear" : "",
        acquiredDate: isoDaysFromToday(-120),
        status: "AVAILABLE",
        notes: "",
        activeLoan: null,
      });
    }
  });

  const borrowers = {
    STUDENT: [
      {
        id: "dev-stu-1",
        type: "STUDENT",
        name: "Kamau Wanjiku",
        identifier: "ADM-2026-0142",
        subtitle: "Grade 8 · North",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-stu-2",
        type: "STUDENT",
        name: "Achieng Otieno",
        identifier: "ADM-2026-0194",
        subtitle: "Grade 7 · East",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-stu-3",
        type: "STUDENT",
        name: "Brian Kipchoge",
        identifier: "ADM-2025-0088",
        subtitle: "Grade 8 · North",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-stu-4",
        type: "STUDENT",
        name: "Faith Mwende",
        identifier: "ADM-2025-0115",
        subtitle: "Grade 6 · West",
        branchId: BRANCH_WEST_ID,
      },
      {
        id: "dev-stu-5",
        type: "STUDENT",
        name: "Hassan Omar",
        identifier: "ADM-2026-0209",
        subtitle: "Grade 7 · East",
        branchId: BRANCH_MAIN_ID,
      },
    ],
    TEACHER: [
      {
        id: "dev-tch-1",
        type: "TEACHER",
        name: "Daniel Karanja",
        identifier: "TSC-408219",
        subtitle: "Mathematics Dept.",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-tch-2",
        type: "TEACHER",
        name: "Lydia Chebet",
        identifier: "TSC-392104",
        subtitle: "Sciences Dept.",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-tch-3",
        type: "TEACHER",
        name: "Peter Omondi",
        identifier: "TSC-417892",
        subtitle: "Languages Dept.",
        branchId: BRANCH_WEST_ID,
      },
    ],
    STAFF: [
      {
        id: "dev-stf-1",
        type: "STAFF",
        name: "Esther Nyambura",
        identifier: "STF-018",
        subtitle: "Academic Registrar",
        branchId: BRANCH_MAIN_ID,
      },
      {
        id: "dev-stf-2",
        type: "STAFF",
        name: "Josephat Kioko",
        identifier: "STF-024",
        subtitle: "Lab Technician",
        branchId: BRANCH_WEST_ID,
      },
    ],
  };

  const loans = [
    {
      id: "dev-loan-1",
      bookId: "dev-book-1",
      copyId: "dev-copy-1-1",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-1",
      borrowerName: "Kamau Wanjiku",
      borrowerIdentifier: "ADM-2026-0142",
      issueDate: isoDaysFromToday(-19),
      dueDate: isoDaysFromToday(-5),
      returnDate: null,
      status: "OVERDUE",
      finePaid: false,
      fineAmount: 0,
      notes: "Reminder sent to class teacher.",
    },
    {
      id: "dev-loan-2",
      bookId: "dev-book-2",
      copyId: "dev-copy-2-1",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-3",
      borrowerName: "Brian Kipchoge",
      borrowerIdentifier: "ADM-2025-0088",
      issueDate: isoDaysFromToday(-17),
      dueDate: isoDaysFromToday(-3),
      returnDate: null,
      status: "OVERDUE",
      finePaid: false,
      fineAmount: 0,
      notes: "",
    },
    {
      id: "dev-loan-3",
      bookId: "dev-book-5",
      copyId: "dev-copy-5-1",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-4",
      borrowerName: "Faith Mwende",
      borrowerIdentifier: "ADM-2025-0115",
      issueDate: isoDaysFromToday(-16),
      dueDate: isoDaysFromToday(-2),
      returnDate: null,
      status: "OVERDUE",
      finePaid: false,
      fineAmount: 0,
      notes: "Social studies project reference.",
    },
    {
      id: "dev-loan-4",
      bookId: "dev-book-1",
      copyId: "dev-copy-1-2",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-2",
      borrowerName: "Achieng Otieno",
      borrowerIdentifier: "ADM-2026-0194",
      issueDate: isoDaysFromToday(-4),
      dueDate: isoDaysFromToday(10),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: "",
    },
    {
      id: "dev-loan-5",
      bookId: "dev-book-3",
      copyId: "dev-copy-3-1",
      borrowerType: "TEACHER",
      borrowerId: "dev-tch-2",
      borrowerName: "Lydia Chebet",
      borrowerIdentifier: "TSC-392104",
      issueDate: isoDaysFromToday(-6),
      dueDate: isoDaysFromToday(8),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: "Lab practical prep copy.",
    },
    {
      id: "dev-loan-6",
      bookId: "dev-book-4",
      copyId: "dev-copy-4-1",
      borrowerType: "TEACHER",
      borrowerId: "dev-tch-3",
      borrowerName: "Peter Omondi",
      borrowerIdentifier: "TSC-417892",
      issueDate: isoDaysFromToday(-3),
      dueDate: isoDaysFromToday(11),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: "",
    },
    {
      id: "dev-loan-7",
      bookId: "dev-book-7",
      copyId: "dev-copy-7-1",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-5",
      borrowerName: "Hassan Omar",
      borrowerIdentifier: "ADM-2026-0209",
      issueDate: isoDaysFromToday(-2),
      dueDate: isoDaysFromToday(12),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: "Coding club checkout.",
    },
    {
      id: "dev-loan-8",
      bookId: "dev-book-6",
      copyId: "dev-copy-6-1",
      borrowerType: "STAFF",
      borrowerId: "dev-stf-1",
      borrowerName: "Esther Nyambura",
      borrowerIdentifier: "STF-018",
      issueDate: isoDaysFromToday(-1),
      dueDate: isoDaysFromToday(13),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: "",
    },
    {
      id: "dev-loan-9",
      bookId: "dev-book-2",
      copyId: "dev-copy-2-2",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-2",
      borrowerName: "Achieng Otieno",
      borrowerIdentifier: "ADM-2026-0194",
      issueDate: isoDaysFromToday(-22),
      dueDate: isoDaysFromToday(-8),
      returnDate: isoDaysFromToday(-7),
      status: "RETURNED",
      finePaid: true,
      fineAmount: 20,
      notes: "Returned in good condition.",
    },
    {
      id: "dev-loan-10",
      bookId: "dev-book-8",
      copyId: "dev-copy-8-1",
      borrowerType: "STUDENT",
      borrowerId: "dev-stu-4",
      borrowerName: "Faith Mwende",
      borrowerIdentifier: "ADM-2025-0115",
      issueDate: isoDaysFromToday(-14),
      dueDate: isoDaysFromToday(-1),
      returnDate: isoDaysFromToday(-1),
      status: "RETURNED",
      finePaid: false,
      fineAmount: 0,
      notes: "",
    },
  ];

  // Sync copy statuses for active/overdue loans
  for (const loan of loans) {
    if (loan.status === "ISSUED" || loan.status === "OVERDUE") {
      const copy = copies.find((item) => item.id === loan.copyId);
      if (copy) {
        copy.status = "ISSUED";
        copy.activeLoan = {
          id: loan.id,
          borrowerName: loan.borrowerName,
          dueDate: loan.dueDate,
        };
      }
    }
  }

  const auditLogs = [
    {
      id: "dev-audit-1",
      action: "CREATE",
      entityType: "library_loan",
      entityId: "dev-loan-8",
      createdAt: isoMinutesAgo(12),
      actorName: "Grace Wanjiru",
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library book checked out",
        description: `The River Between · Copy LIB-201-02 · to student · Due ${isoDaysFromToday(10)}`,
        href: "/library",
      },
    },
    {
      id: "dev-audit-2",
      action: "CREATE",
      entityType: "AdmissionApplication",
      entityId: "dev-adm-418",
      createdAt: isoMinutesAgo(44),
      actorName: "Esther Nyambura",
      activity: {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "New admission application",
        description: "ADM-2026-0418 · Kamau Wanjiku · Grade 8",
        href: "/admissions",
      },
    },
    {
      id: "dev-audit-3",
      action: "UPDATE",
      entityType: "SchoolSettings",
      entityId: DEV_MOCK_SCHOOL_ID,
      createdAt: isoMinutesAgo(115),
      actorName: "Grace Wanjiru",
      activity: {
        category: "settings",
        categoryLabel: "Settings",
        title: "System settings updated",
        description: "Updated M-Pesa payments, M-Pesa shortcode",
        href: "/school/profile",
      },
    },
    {
      id: "dev-audit-4",
      action: "UPDATE",
      entityType: "library_loan",
      entityId: "dev-loan-9",
      createdAt: isoMinutesAgo(230),
      actorName: "Peter Omondi",
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library book returned",
        description: "Comprehensive CBC Mathematics Grade 8 · Condition: good",
        href: "/library",
      },
    },
    {
      id: "dev-audit-5",
      action: "PAYMENT_RECORDED",
      entityType: "Payment",
      entityId: "dev-pay-901",
      createdAt: isoMinutesAgo(390),
      actorName: "Bursar Office",
      activity: {
        category: "finance",
        categoryLabel: "Finance",
        title: "Payment Recorded",
        description: "Term 3 tuition installment reconciled (M-Pesa)",
        href: "/fees/payments",
      },
    },
    {
      id: "dev-audit-6",
      action: "CREATE",
      entityType: "Student",
      entityId: "dev-stu-2",
      createdAt: isoMinutesAgo(1520),
      actorName: "Grace Wanjiru",
      activity: {
        category: "admissions",
        categoryLabel: "Admissions",
        title: "Applicant enrolled as student",
        description: "ADM-2026-0194 · Achieng Otieno",
        href: "/students",
      },
    },
    {
      id: "dev-audit-7",
      action: "CREATE",
      entityType: "library_book",
      entityId: "dev-book-7",
      createdAt: isoMinutesAgo(2880),
      actorName: "Grace Wanjiru",
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Book added to library catalog",
        description: "Digital Literacy & Coding Fundamentals · 4 copies",
        href: "/library",
      },
    },
    {
      id: "dev-audit-8",
      action: "AUTH_LOGIN_SUCCESS",
      entityType: "Session",
      entityId: "dev-session-1",
      createdAt: isoMinutesAgo(4320),
      actorName: "Grace Wanjiru",
      activity: {
        category: "security",
        categoryLabel: "Security",
        title: "Auth Login Success",
        description: "School admin signed in from primary workstation",
        href: "/audit-logs",
      },
    },
  ];

  return {
    school: BASE_SCHOOL,
    branches: BASE_BRANCHES,
    categories,
    books,
    copies,
    borrowers,
    loans,
    auditLogs,
  };
}

let inMemoryStore = null;

function readStore() {
  if (inMemoryStore) return inMemoryStore;
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY);
    if (saved) {
      inMemoryStore = JSON.parse(saved);
      return inMemoryStore;
    }
  } catch {
    // Ignore storage read errors.
  }
  inMemoryStore = createInitialStore();
  return inMemoryStore;
}

function saveStore(store) {
  inMemoryStore = store;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors.
  }
}

export function resetDevMockStore() {
  inMemoryStore = createInitialStore();
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
  return inMemoryStore;
}

function computeOverdue(dueDate, dailyFineAmount = 0) {
  const today = isoDaysFromToday(0);
  const dueMs = Date.parse(`${String(dueDate).slice(0, 10)}T00:00:00.000Z`);
  const todayMs = Date.parse(`${today}T00:00:00.000Z`);
  if (Number.isNaN(dueMs) || Number.isNaN(todayMs) || todayMs <= dueMs) {
    return { isOverdue: false, daysOverdue: 0, accruedFine: 0 };
  }
  const daysOverdue = Math.floor((todayMs - dueMs) / 86_400_000);
  const accruedFine = Math.round(daysOverdue * Number(dailyFineAmount || 0) * 100) / 100;
  return { isOverdue: daysOverdue > 0, daysOverdue, accruedFine };
}

function decorateBooks(store, branchId) {
  return store.books
    .filter((book) =>
      branchId && branchId !== "all" ? book.branchId === branchId : true,
    )
    .map((book) => {
      const bookCopies = store.copies.filter((c) => c.bookId === book.id);
      const totalCopies = bookCopies.length;
      const availableCopies = bookCopies.filter(
        (c) => c.status === "AVAILABLE",
      ).length;
      return {
        ...book,
        totalCopies,
        availableCopies,
      };
    });
}

function computeLibrarySummaryData(store, branchId) {
  const books = decorateBooks(store, branchId);
  const bookIds = new Set(books.map((b) => b.id));
  const totalTitles = books.filter((b) => b.isActive !== false).length;
  const totalCopies = books.reduce((sum, b) => sum + b.totalCopies, 0);
  const availableCopies = books.reduce((sum, b) => sum + b.availableCopies, 0);

  let activeLoans = 0;
  let overdueLoans = 0;
  let outstandingFines = 0;

  for (const loan of store.loans) {
    if (!bookIds.has(loan.bookId)) continue;
    const book = store.books.find((b) => b.id === loan.bookId);
    const isOpen = loan.status === "ISSUED" || loan.status === "OVERDUE";
    if (isOpen) {
      activeLoans += 1;
      const overdue = computeOverdue(loan.dueDate, book?.dailyFineAmount);
      if (overdue.isOverdue || loan.status === "OVERDUE") {
        overdueLoans += 1;
        outstandingFines += overdue.accruedFine;
      }
    } else if (loan.fineAmount > 0 && !loan.finePaid) {
      outstandingFines += Number(loan.fineAmount || 0);
    }
  }

  return {
    totalTitles,
    totalCopies,
    availableCopies,
    activeLoans,
    overdueLoans,
    outstandingFines: Math.round(outstandingFines),
    categoriesCount: store.categories.filter((c) => c.isActive).length,
    scopedToBorrower: false,
  };
}

function prependAuditActivity(store, entry) {
  store.auditLogs.unshift({
    id: `dev-audit-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    actorName: DEV_MOCK_USER.fullName,
    ...entry,
  });
}

export const devMockSchoolApi = {
  listSchools() {
    const store = readStore();
    return {
      success: true,
      data: {
        schools: [store.school],
        total: 1,
        page: 1,
        pageSize: 10,
        totalPages: 1,
        summary: { registeredSchools: 1, multiBranchSchools: 1 },
      },
    };
  },

  listBranches() {
    return readStore().branches;
  },

  getSchool() {
    return readStore().school;
  },

  getOverview({ branchId = "all" } = {}) {
    const store = readStore();
    const libraryStats = computeLibrarySummaryData(store, branchId);
    const isMain = branchId === BRANCH_MAIN_ID;
    const isWest = branchId === BRANCH_WEST_ID;

    const totalStudents = isMain ? 812 : isWest ? 436 : 1248;
    const activeStudents = isMain ? 790 : isWest ? 420 : 1210;
    const totalTeachers = isMain ? 44 : isWest ? 24 : 68;
    const activeTeachers = isMain ? 42 : isWest ? 22 : 64;
    const totalStaff = isMain ? 17 : isWest ? 9 : 26;
    const outstandingAmount = isMain ? 318400 : isWest ? 166800 : 485200;
    const pendingCount = isMain ? 29 : isWest ? 18 : 47;
    const overdueCount = isMain ? 11 : isWest ? 7 : 18;

    return {
      ...store.school,
      summary: {
        totalStudents,
        activeStudents,
        totalTeachers,
        activeTeachers,
        totalStaff,
        activeUsers: activeTeachers + totalStaff + 14,
        pendingAdmissions: 19,
        totalAdmissions: 142,
        branchCount: store.branches.length,
        library: {
          totalTitles: libraryStats.totalTitles,
          totalCopies: libraryStats.totalCopies,
          availableCopies: libraryStats.availableCopies,
          booksIssued: libraryStats.activeLoans,
          overdueReturns: libraryStats.overdueLoans,
        },
        pendingFeePayments: {
          pendingCount,
          overdueCount,
          outstandingAmount,
          collectedAmount: isMain ? 4410000 : isWest ? 2430000 : 6840000,
          trend: {
            direction: "down",
            tone: "positive",
            percentChange: -12.5,
            periodLabel: "from last month",
          },
        },
        trends: {
          totalStudents: {
            direction: "up",
            tone: "positive",
            percentChange: 4.2,
            periodLabel: "from last month",
          },
          activeTeachers: {
            direction: "up",
            tone: "positive",
            percentChange: null,
            delta: isWest ? 1 : 3,
            newLabel: "added this month",
          },
          pendingFeePayments: {
            direction: "down",
            tone: "positive",
            percentChange: -12.5,
            periodLabel: "from last month",
          },
          pendingAdmissions: {
            direction: "down",
            tone: "positive",
            percentChange: -21,
            periodLabel: "from last month",
          },
          library: {
            direction: "up",
            tone: "positive",
            percentChange: 6.4,
            periodLabel: "from last month",
          },
        },
      },
    };
  },

  getEvents({ date, fromDate, toDate, limit = 20 } = {}) {
    const todayIso = isoDaysFromToday(0);
    const baseEvents = [
      {
        id: "dev-evt-1",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "End-Term Mathematics Assessment · MAT",
        subtitle: "Term 3 · Max score 100 · Grade 8",
        date: isoDaysFromToday(0),
      },
      {
        id: "dev-evt-2",
        category: "ACTIVITY",
        categoryLabel: "School activity",
        title: "Inter-House Athletics Finals",
        subtitle: "Main Sports Ground · 08:30 EAT",
        date: isoDaysFromToday(1),
      },
      {
        id: "dev-evt-3",
        category: "EXAM",
        categoryLabel: "Practical activity",
        title: "Integrated Science Lab Practical",
        subtitle: "Term 3 · Grade 7 · Science Block",
        date: isoDaysFromToday(3),
      },
      {
        id: "dev-evt-4",
        category: "ACTIVITY",
        categoryLabel: "Academic clinic",
        title: "Parents & Teachers Progress Review",
        subtitle: "All campuses · 09:00 – 15:00",
        date: isoDaysFromToday(6),
      },
      {
        id: "dev-evt-5",
        category: "EXAM",
        categoryLabel: "Exam",
        title: "Kiswahili Insha & Fasihi Paper",
        subtitle: "Term 3 · KIS · Max score 80",
        date: isoDaysFromToday(11),
      },
      {
        id: "dev-evt-6",
        category: "ACTIVITY",
        categoryLabel: "School activity",
        title: "Science & Robotics Innovation Fair",
        subtitle: "Acacia Hall · Open exhibition",
        date: isoDaysFromToday(16),
      },
      {
        id: "dev-evt-7",
        category: "ACTIVITY",
        categoryLabel: "School term",
        title: "Term 3 closes",
        subtitle: "2026 Academic Calendar",
        date: isoDaysFromToday(24),
      },
    ];

    const effectiveFrom = date || fromDate || todayIso;
    const effectiveTo = date || toDate || null;

    const filtered = baseEvents
      .filter((item) => {
        if (date) return item.date === date;
        if (item.date < effectiveFrom) return false;
        if (effectiveTo && item.date > effectiveTo) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));

    const counts = filtered.reduce(
      (acc, item) => {
        acc.total += 1;
        if (item.category === "EXAM") acc.exams += 1;
        else acc.activities += 1;
        return acc;
      },
      { total: 0, exams: 0, activities: 0 },
    );

    return {
      date: date || null,
      fromDate: effectiveFrom,
      toDate: effectiveTo,
      counts,
      events: filtered.slice(0, limit),
    };
  },
};

export const devMockAttendanceApi = {
  getRecentSummary({ branchId, date } = {}) {
    const todayIso = date || isoDaysFromToday(0);
    const allGroups = [
      {
        id: "dev-stream-8n",
        streamId: "dev-stream-8n",
        className: "Grade 8",
        streamName: "North",
        label: "Grade 8 · North",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 42,
        presentCount: 40,
        absentCount: 1,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 95.2,
        absentRate: 2.4,
        lastMarkedAt: isoMinutesAgo(18),
      },
      {
        id: "dev-stream-7e",
        streamId: "dev-stream-7e",
        className: "Grade 7",
        streamName: "East",
        label: "Grade 7 · East",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 44,
        presentCount: 41,
        absentCount: 2,
        lateCount: 0,
        excusedCount: 1,
        presentRate: 93.2,
        absentRate: 4.5,
        lastMarkedAt: isoMinutesAgo(27),
      },
      {
        id: "dev-stream-6w",
        streamId: "dev-stream-6w",
        className: "Grade 6",
        streamName: "West",
        label: "Grade 6 · West",
        branchId: BRANCH_WEST_ID,
        branchName: "Westlands Prep Campus",
        totalMarked: 38,
        presentCount: 37,
        absentCount: 1,
        lateCount: 0,
        excusedCount: 0,
        presentRate: 97.4,
        absentRate: 2.6,
        lastMarkedAt: isoMinutesAgo(35),
      },
      {
        id: "dev-stream-5c",
        streamId: "dev-stream-5c",
        className: "Grade 5",
        streamName: "Central",
        label: "Grade 5 · Central",
        branchId: BRANCH_MAIN_ID,
        branchName: "Main Campus · Karen",
        totalMarked: 40,
        presentCount: 36,
        absentCount: 3,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 90.0,
        absentRate: 7.5,
        lastMarkedAt: isoMinutesAgo(52),
      },
      {
        id: "dev-stream-4s",
        streamId: "dev-stream-4s",
        className: "Grade 4",
        streamName: "South",
        label: "Grade 4 · South",
        branchId: BRANCH_WEST_ID,
        branchName: "Westlands Prep Campus",
        totalMarked: 36,
        presentCount: 35,
        absentCount: 0,
        lateCount: 1,
        excusedCount: 0,
        presentRate: 97.2,
        absentRate: 0,
        lastMarkedAt: isoMinutesAgo(64),
      },
    ];

    const groups =
      branchId && branchId !== "all"
        ? allGroups.filter((g) => g.branchId === branchId)
        : allGroups;

    const totals = groups.reduce(
      (acc, g) => ({
        totalMarked: acc.totalMarked + g.totalMarked,
        presentCount: acc.presentCount + g.presentCount,
        absentCount: acc.absentCount + g.absentCount,
        lateCount: acc.lateCount + g.lateCount,
        excusedCount: acc.excusedCount + g.excusedCount,
      }),
      {
        totalMarked: 0,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        excusedCount: 0,
      },
    );

    const presentRate =
      totals.totalMarked > 0
        ? Math.round((totals.presentCount / totals.totalMarked) * 1000) / 10
        : 0;
    const absentRate =
      totals.totalMarked > 0
        ? Math.round((totals.absentCount / totals.totalMarked) * 1000) / 10
        : 0;

    return {
      date: todayIso,
      latestRecordedDate: todayIso,
      activeEnrolledCount: 1210,
      totals: {
        ...totals,
        presentRate,
        absentRate,
      },
      groups,
    };
  },
};

export const devMockAuditApi = {
  listAuditLogs(filters = {}) {
    const store = readStore();
    const { category = "all", search = "", page = 1, pageSize = 50 } = filters;

    const filtered = store.auditLogs.filter((item) => {
      if (category && category !== "all") {
        if (item.activity?.category !== category) return false;
      }
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          item.actorName,
          item.action,
          item.entityType,
          item.activity?.title,
          item.activity?.description,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    const sliced = filtered.slice(start, start + Number(pageSize));

    return {
      success: true,
      data: {
        logs: sliced,
        total,
        page: Number(page),
        pageSize: Number(pageSize),
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },
};

export const devMockLibraryApi = {
  getSummary({ branchId } = {}) {
    return computeLibrarySummaryData(readStore(), branchId);
  },

  listCategories({ includeInactive = false } = {}) {
    const store = readStore();
    const categories = store.categories
      .filter((cat) => includeInactive || cat.isActive)
      .map((cat) => ({
        ...cat,
        bookCount: store.books.filter((b) => b.categoryId === cat.id).length,
      }));
    return { categories };
  },

  createCategory(body) {
    const store = readStore();
    const created = {
      id: `dev-cat-${Date.now()}`,
      name: body.name,
      code: body.code || "",
      description: body.description || "",
      isActive: true,
    };
    store.categories.push(created);
    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_category",
      entityId: created.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library category created",
        description: created.name,
        href: "/library",
      },
    });
    saveStore(store);
    return created;
  },

  updateCategory(categoryId, body) {
    const store = readStore();
    const cat = store.categories.find((c) => c.id === categoryId);
    if (!cat) throw new Error("Category not found.");
    Object.assign(cat, body);
    saveStore(store);
    return cat;
  },

  listBooks({
    branchId,
    page = 1,
    pageSize = 12,
    search = "",
    searchBy = "all",
    categoryId = "",
    subjectArea = "",
    availability = "all",
    sort = "title_asc",
  } = {}) {
    const store = readStore();
    const decorated = decorateBooks(store, branchId);
    const filtered = decorated.filter((book) => {
      if (categoryId && book.categoryId !== categoryId) return false;
      if (subjectArea?.trim()) {
        const sub = String(book.subjectArea || "").toLowerCase();
        if (!sub.includes(subjectArea.trim().toLowerCase())) return false;
      }
      if (availability === "available" && book.availableCopies < 1) return false;
      if (availability === "out" && book.availableCopies >= book.totalCopies) {
        return false;
      }
      if (search?.trim()) {
        const q = search.trim().toLowerCase();
        const strippedQuery = q.replace(/[-\s]/g, "");
        const rawIsbn = String(book.isbn || "").toLowerCase();
        const strippedIsbn = rawIsbn.replace(/[-\s]/g, "");
        const matchesIsbn =
          rawIsbn.includes(q) ||
          (strippedQuery.length > 0 && strippedIsbn.includes(strippedQuery));
        const matchesTitle =
          String(book.title || "").toLowerCase().includes(q) ||
          String(book.subtitle || "").toLowerCase().includes(q);
        const matchesAuthor = String(book.author || "").toLowerCase().includes(q);

        if (searchBy === "isbn") {
          if (!matchesIsbn) return false;
        } else if (searchBy === "title") {
          if (!matchesTitle) return false;
        } else if (searchBy === "author") {
          if (!matchesAuthor) return false;
        } else {
          const matchesOther = [
            book.subjectArea,
            book.shelfLocation,
            book.categoryName,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q);
          if (!matchesTitle && !matchesAuthor && !matchesIsbn && !matchesOther) {
            return false;
          }
        }
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      if (sort === "title_desc") {
        return String(b.title).localeCompare(String(a.title));
      }
      if (sort === "author_asc") {
        return (
          String(a.author).localeCompare(String(b.author)) ||
          String(a.title).localeCompare(String(b.title))
        );
      }
      if (sort === "available_desc") {
        return (
          Number(b.availableCopies) - Number(a.availableCopies) ||
          String(a.title).localeCompare(String(b.title))
        );
      }
      if (sort === "newest") {
        return String(b.id).localeCompare(String(a.id));
      }
      return String(a.title).localeCompare(String(b.title));
    });

    const total = sorted.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    return {
      items: sorted.slice(start, start + Number(pageSize)),
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },

  getBook(bookId) {
    const store = readStore();
    const book = decorateBooks(store).find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const copies = store.copies.filter((c) => c.bookId === bookId);
    return { ...book, copies };
  },

  createBook(body) {
    const store = readStore();
    const category = store.categories.find((c) => c.id === body.categoryId);
    const id = `dev-book-${Date.now()}`;
    const created = {
      id,
      title: body.title,
      subtitle: body.subtitle || "",
      author: body.author,
      isbn: body.isbn || "",
      categoryId: body.categoryId || null,
      categoryName: category?.name || "General",
      publisher: body.publisher || "",
      publicationYear: body.publicationYear || null,
      edition: body.edition || "",
      subjectArea: body.subjectArea || "",
      gradeLevel: body.gradeLevel || "",
      shelfLocation: body.shelfLocation || "Shelf A-01",
      dailyFineAmount: Number(body.dailyFineAmount || 0),
      branchId: BRANCH_MAIN_ID,
      isActive: true,
      description: body.description || "",
    };
    store.books.unshift(created);

    const initialCount = Math.max(1, Number(body.initialCopies || 1));
    const prefix = (body.accessionPrefix || "LIB").toUpperCase();
    for (let i = 1; i <= initialCount; i += 1) {
      store.copies.push({
        id: `dev-copy-${Date.now()}-${i}`,
        bookId: id,
        accessionNumber: `${prefix}-${String(Date.now()).slice(-4)}-${String(i).padStart(2, "0")}`,
        barcode: "",
        condition: "NEW",
        status: "AVAILABLE",
        notes: "",
        activeLoan: null,
      });
    }

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_book",
      entityId: id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Book added to library catalog",
        description: `${created.title} · ${initialCount} ${initialCount === 1 ? "copy" : "copies"}`,
        href: "/library",
      },
    });
    saveStore(store);
    return created;
  },

  updateBook(bookId, body) {
    const store = readStore();
    const book = store.books.find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const category = store.categories.find((c) => c.id === body.categoryId);
    Object.assign(book, body, {
      categoryName: category?.name || book.categoryName || "General",
    });
    saveStore(store);
    return book;
  },

  addCopies(bookId, body) {
    const store = readStore();
    const book = store.books.find((b) => b.id === bookId);
    if (!book) throw new Error("Book not found.");
    const qty = Math.max(1, Number(body.count ?? body.quantity ?? 1));
    const prefix = (body.accessionPrefix || "LIB").toUpperCase();
    const added = [];
    for (let i = 1; i <= qty; i += 1) {
      const copy = {
        id: `dev-copy-${Date.now()}-${i}`,
        bookId,
        accessionNumber: `${prefix}-${String(Date.now()).slice(-4)}-${String(i).padStart(2, "0")}`,
        barcode: "",
        condition: body.condition || "GOOD",
        conditionNote: body.conditionNote || "",
        acquiredDate: isoDaysFromToday(0),
        status: "AVAILABLE",
        notes: body.notes || "",
        activeLoan: null,
      };
      store.copies.push(copy);
      added.push(copy);
    }
    saveStore(store);
    return { copies: added };
  },

  updateCopy(copyId, body) {
    const store = readStore();
    const copy = store.copies.find((c) => c.id === copyId);
    if (!copy) throw new Error("Book copy not found.");
    Object.assign(copy, body);
    saveStore(store);
    return copy;
  },

  listBorrowers({ type = "STUDENT", search = "", limit = 40 } = {}) {
    const store = readStore();
    const pool = store.borrowers[type] || [];
    const q = search?.trim().toLowerCase();
    const filtered = q
      ? pool.filter(
          (b) =>
            b.name.toLowerCase().includes(q) ||
            b.identifier.toLowerCase().includes(q),
        )
      : pool;
    const borrowers = filtered.slice(0, limit).map((b) => ({
      ...b,
      fullName: b.fullName || b.name,
    }));
    return { borrowers };
  },

  listLoans({
    branchId,
    page = 1,
    pageSize = 15,
    search = "",
    status = "ACTIVE",
    borrowerType = "all",
  } = {}) {
    const store = readStore();
    const items = store.loans
      .map((loan) => {
        const book = store.books.find((b) => b.id === loan.bookId);
        const copy = store.copies.find((c) => c.id === loan.copyId);
        if (!book) return null;
        if (branchId && branchId !== "all" && book.branchId !== branchId) {
          return null;
        }
        const isOpen = loan.status === "ISSUED" || loan.status === "OVERDUE";
        const overdue = isOpen
          ? computeOverdue(loan.dueDate, book.dailyFineAmount)
          : { isOverdue: false, daysOverdue: 0, accruedFine: 0 };
        const computedStatus =
          isOpen && overdue.isOverdue ? "OVERDUE" : loan.status;

        return {
          ...loan,
          status: computedStatus,
          bookTitle: book.title,
          bookAuthor: book.author,
          accessionNumber: copy?.accessionNumber || "LIB-001",
          daysOverdue: overdue.daysOverdue,
          estimatedFine: overdue.accruedFine,
        };
      })
      .filter(Boolean)
      .filter((loan) => {
        if (borrowerType !== "all" && loan.borrowerType !== borrowerType) {
          return false;
        }
        if (status === "ACTIVE") {
          if (!["ISSUED", "OVERDUE"].includes(loan.status)) return false;
        } else if (status !== "all" && loan.status !== status) {
          return false;
        }
        if (search?.trim()) {
          const q = search.trim().toLowerCase();
          const hay = [
            loan.bookTitle,
            loan.accessionNumber,
            loan.borrowerName,
            loan.borrowerIdentifier,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

    const total = items.length;
    const start = (Math.max(1, Number(page)) - 1) * Number(pageSize);
    return {
      items: items.slice(start, start + Number(pageSize)),
      pagination: {
        page: Number(page),
        pageSize: Number(pageSize),
        total,
        totalPages: Math.max(1, Math.ceil(total / Number(pageSize))),
      },
    };
  },

  issueLoan(body) {
    const store = readStore();
    const copy = store.copies.find(
      (c) =>
        (body.copyId && c.id === body.copyId) ||
        (!body.copyId && c.bookId === body.bookId && c.status === "AVAILABLE"),
    );
    if (!copy || copy.status !== "AVAILABLE") {
      throw new Error("No available copy found to issue.");
    }
    const book = store.books.find((b) => b.id === copy.bookId);
    const pool = store.borrowers[body.borrowerType] || [];
    const borrower = pool.find((b) => b.id === body.borrowerId);
    if (!borrower) throw new Error("Select a valid borrower.");

    const loan = {
      id: `dev-loan-${Date.now()}`,
      bookId: book.id,
      copyId: copy.id,
      borrowerType: body.borrowerType,
      borrowerId: borrower.id,
      borrowerName: borrower.name,
      borrowerIdentifier: borrower.identifier,
      issueDate: isoDaysFromToday(0),
      dueDate: body.dueDate || isoDaysFromToday(14),
      returnDate: null,
      status: "ISSUED",
      finePaid: false,
      fineAmount: 0,
      notes: body.notes || "",
    };

    copy.status = "ISSUED";
    copy.activeLoan = {
      id: loan.id,
      borrowerName: borrower.name,
      dueDate: loan.dueDate,
    };
    store.loans.unshift(loan);

    prependAuditActivity(store, {
      action: "CREATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library book checked out",
        description: `${book.title} · Copy ${copy.accessionNumber} · to ${String(
          body.borrowerType,
        ).toLowerCase()} · Due ${loan.dueDate}`,
        href: "/library",
      },
    });
    saveStore(store);
    return { ...loan, accessionNumber: copy.accessionNumber };
  },

  returnLoan(loanId, body = {}) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    const book = store.books.find((b) => b.id === loan.bookId);
    const copy = store.copies.find((c) => c.id === loan.copyId);
    const overdue = computeOverdue(loan.dueDate, book?.dailyFineAmount);

    const isLost = body.condition === "LOST" || Boolean(body.markLost);
    const isDamaged = body.condition === "DAMAGED";
    const resolvedFine =
      body.fineAmountOverride !== undefined
        ? Number(body.fineAmountOverride)
        : body.fineAmount !== undefined
          ? Number(body.fineAmount)
          : overdue.accruedFine;

    loan.status = isLost ? "LOST" : "RETURNED";
    loan.returnDate = isoDaysFromToday(0);
    loan.fineAmount = resolvedFine;
    loan.finePaid = resolvedFine === 0 ? true : Boolean(body.finePaid);
    if (body.notes) loan.notes = body.notes;

    if (copy) {
      copy.status = isLost ? "LOST" : isDamaged ? "DAMAGED" : "AVAILABLE";
      const nextCondition = body.condition || body.returnCondition;
      if (nextCondition) copy.condition = nextCondition;
      copy.activeLoan = null;
    }

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: isLost ? "Library copy reported lost" : "Library book returned",
        description: `${book?.title || "Book"} · Copy ${copy?.accessionNumber || ""}`,
        href: "/library",
      },
    });
    saveStore(store);
    return loan;
  },

  renewLoan(loanId, body = {}) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    const book = store.books.find((b) => b.id === loan.bookId);
    loan.dueDate = body.dueDate || isoDaysFromToday(14);
    loan.status = "ISSUED";
    const copy = store.copies.find((c) => c.id === loan.copyId);
    if (copy?.activeLoan) copy.activeLoan.dueDate = loan.dueDate;

    prependAuditActivity(store, {
      action: "UPDATE",
      entityType: "library_loan",
      entityId: loan.id,
      activity: {
        category: "library",
        categoryLabel: "Library",
        title: "Library loan renewed",
        description: `${book?.title || "Book"} · Extended to ${loan.dueDate}`,
        href: "/library",
      },
    });
    saveStore(store);
    return loan;
  },

  markFinePaid(loanId, finePaid) {
    const store = readStore();
    const loan = store.loans.find((l) => l.id === loanId);
    if (!loan) throw new Error("Loan record not found.");
    loan.finePaid = Boolean(finePaid);
    saveStore(store);
    return loan;
  },
};

export const devMockSecondaryApis = {
  feeSummary() {
    return {
      summary: {
        dueSoonInvoices: 29,
        overdueInvoices: 18,
        totalOutstanding: 485200,
        totalCollected: 6840000,
        outstandingTrend: {
          direction: "down",
          tone: "positive",
          percentChange: -12.5,
          periodLabel: "from last month",
        },
      },
    };
  },

  feeInvoices() {
    return {
      invoices: [
        {
          id: "dev-inv-1",
          invoiceNumber: "INV-2026-0842",
          studentName: "Kamau Wanjiku",
          admissionNo: "ADM-2026-0142",
          termName: "Term 3 · 2026",
          totalAmount: 42500,
          amountPaid: 25000,
          balance: 17500,
          dueDate: isoDaysFromToday(-4),
          status: "PARTIALLY_PAID",
        },
        {
          id: "dev-inv-2",
          invoiceNumber: "INV-2026-0843",
          studentName: "Achieng Otieno",
          admissionNo: "ADM-2026-0194",
          termName: "Term 3 · 2026",
          totalAmount: 42500,
          amountPaid: 42500,
          balance: 0,
          dueDate: isoDaysFromToday(10),
          status: "PAID",
        },
      ],
      pagination: { page: 1, pageSize: 10, total: 2, totalPages: 1 },
    };
  },

  feePayments() {
    return {
      payments: [
        {
          id: "dev-pay-1",
          receiptNumber: "RCP-2026-0311",
          studentName: "Achieng Otieno",
          amount: 42500,
          method: "MPESA",
          reference: "TJK91M2P0Q",
          paidAt: isoMinutesAgo(390),
          status: "CONFIRMED",
        },
      ],
      pagination: { page: 1, pageSize: 10, total: 1, totalPages: 1 },
    };
  },

  studentsList() {
    const store = readStore();
    return {
      success: true,
      data: {
        students: store.borrowers.STUDENT.map((s, idx) => ({
          id: s.id,
          admissionNo: s.identifier,
          firstName: s.name.split(" ")[0],
          lastName: s.name.split(" ").slice(1).join(" "),
          fullName: s.name,
          className: s.subtitle.split(" · ")[0],
          streamName: s.subtitle.split(" · ")[1] || "North",
          branchId: s.branchId,
          gender: idx % 2 === 0 ? "MALE" : "FEMALE",
          lifecycleStatus: "ACTIVE",
          isActive: true,
          isSuspended: false,
        })),
        pagination: {
          page: 1,
          pageSize: 25,
          total: 1248,
          totalPages: 50,
        },
      },
    };
  },

  admissionsSummary() {
    return {
      success: true,
      data: {
        total: 142,
        counts: {
          SUBMITTED: 11,
          RESUBMITTED: 3,
          UNDER_REVIEW: 5,
          ACCEPTED: 108,
          ENROLLED: 94,
          REJECTED: 15,
        },
      },
    };
  },
};
