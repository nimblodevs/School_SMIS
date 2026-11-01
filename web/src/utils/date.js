const dateOnlyPattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const utcDatePattern = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.000)?Z$/;

function isDateOnly(value) {
  return dateOnlyPattern.test(String(value)) || utcDatePattern.test(String(value));
}

function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;

  const match = dateOnlyPattern.exec(String(value)) || utcDatePattern.exec(String(value));
  if (match) {
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    return date.getUTCFullYear() === Number(year)
      && date.getUTCMonth() === Number(month) - 1
      && date.getUTCDate() === Number(day)
      ? date
      : null;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function calendarParts(date, useUtc) {
  return useUtc
    ? { year: date.getUTCFullYear(), month: date.getUTCMonth(), day: date.getUTCDate() }
    : { year: date.getFullYear(), month: date.getMonth(), day: date.getDate() };
}

export function formatDate(value) {
  const date = parseDate(value);
  if (!date) return '—';

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(isDateOnly(value) ? { timeZone: 'UTC' } : {}),
  }).formatToParts(date)
    .filter(({ type }) => ['day', 'month', 'year'].includes(type))
    .map(({ value: part }) => part)
    .join('-');
}

export function formatDateTime(value) {
  const date = parseDate(value);
  if (!date) return '—';

  const dateText = formatDate(value);
  const timeText = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
  return `${dateText} ${timeText}`;
}

export function ageInYears(value) {
  const birthDate = parseDate(value);
  if (!birthDate) return null;

  // Date-only values are parsed as UTC, so compare them in UTC to avoid
  // shifting the birthday by a day in non-UTC time zones.
  const useUtc = isDateOnly(value);
  const birth = calendarParts(birthDate, useUtc);
  const today = calendarParts(new Date(), useUtc);

  let age = today.year - birth.year;
  const beforeBirthdayThisYear =
    today.month < birth.month ||
    (today.month === birth.month && today.day < birth.day);
  if (beforeBirthdayThisYear) age -= 1;
  return age >= 0 ? age : null;
}

export function formatAge(value) {
  const age = ageInYears(value);
  if (age === null) return '—';
  return `${age} ${age === 1 ? 'year' : 'years'}`;
}