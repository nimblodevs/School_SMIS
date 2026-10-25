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