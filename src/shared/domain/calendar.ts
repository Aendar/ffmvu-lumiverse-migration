import type { MutableRecord } from '../state-schema.js';
import { asArray, asRecord, isRecord, text } from './value-utils.js';

/**
 * In-world calendar, schema 1.9. The date is kept as numbers in
 * World.Calendar.Today and World.Date is only its display text:
 *
 *   "304 год после падения Империи, 23 июня, понедельник"
 *
 * Months, weekdays and the era come from the calendar record, so a setting
 * with its own months ("Жоугел") gets them by filling that record once.
 * Weekdays run from Anchor: a known date and its weekday.
 */
export interface CalendarMonth { Name: string; Of: string; Days: number }
export interface CalendarDate { Year: number; Month: number; Day: number }
export interface CalendarAnchor extends CalendarDate { Weekday: number }
export interface CalendarState {
  Era: string;
  Months: CalendarMonth[];
  Weekdays: string[];
  Anchor?: CalendarAnchor;
  Today?: CalendarDate;
}

export const DEFAULT_MONTHS: CalendarMonth[] = [
  ['январь', 'января', 31], ['февраль', 'февраля', 28], ['март', 'марта', 31], ['апрель', 'апреля', 30],
  ['май', 'мая', 31], ['июнь', 'июня', 30], ['июль', 'июля', 31], ['август', 'августа', 31],
  ['сентябрь', 'сентября', 30], ['октябрь', 'октября', 31], ['ноябрь', 'ноября', 30], ['декабрь', 'декабря', 31],
].map(([Name, Of, Days]) => ({ Name: String(Name), Of: String(Of), Days: Number(Days) }));

export const DEFAULT_WEEKDAYS = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'];
export const DEFAULT_ERA = 'год';

const fold = (value: string): string => value.toLowerCase().replace(/ё/g, 'е');
const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const intIn = (value: unknown, min: number, max: number): number | null => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
};

function normalizeMonths(value: unknown): CalendarMonth[] {
  const months = asArray(value).map(raw => {
    const month = asRecord(raw);
    const name = text(month.Name).trim();
    const of = text(month.Of).trim() || name;
    const days = intIn(month.Days, 1, 99);
    return name && days ? { Name: name, Of: of, Days: days } : null;
  }).filter((month): month is CalendarMonth => month !== null);
  return months.length ? months : DEFAULT_MONTHS.map(month => ({ ...month }));
}

function normalizeDate(value: unknown, calendar: Pick<CalendarState, 'Months'>): CalendarDate | undefined {
  if (!isRecord(value)) return undefined;
  const year = intIn(value.Year, -999999, 999999);
  const month = intIn(value.Month, 1, calendar.Months.length);
  if (year === null || month === null) return undefined;
  const day = intIn(value.Day, 1, calendar.Months[month - 1].Days);
  return day === null ? undefined : { Year: year, Month: month, Day: day };
}

/** Any stored shape as a valid calendar; unknown parts fall back to the ordinary Russian calendar. */
export function normalizeCalendar(value: unknown): CalendarState {
  const raw = asRecord(value);
  const months = normalizeMonths(raw.Months);
  const weekdays = asArray(raw.Weekdays).map(day => text(day).trim()).filter(Boolean);
  const calendar: CalendarState = {
    Era: text(raw.Era).trim() || DEFAULT_ERA,
    Months: months,
    Weekdays: weekdays.length ? weekdays : [...DEFAULT_WEEKDAYS],
  };
  const anchor = normalizeDate(raw.Anchor, calendar);
  if (anchor) {
    const weekday = intIn(asRecord(raw.Anchor).Weekday, 0, calendar.Weekdays.length - 1) ?? 0;
    calendar.Anchor = { ...anchor, Weekday: weekday };
  }
  const today = normalizeDate(raw.Today, calendar);
  if (today) calendar.Today = today;
  return calendar;
}

function yearLength(calendar: CalendarState): number {
  return calendar.Months.reduce((sum, month) => sum + month.Days, 0);
}

/** Days since the start of year 0 of this calendar. */
export function dayNumber(calendar: CalendarState, date: CalendarDate): number {
  let days = date.Year * yearLength(calendar);
  for (let index = 0; index < date.Month - 1; index++) days += calendar.Months[index].Days;
  return days + date.Day - 1;
}

export function dateFromDayNumber(calendar: CalendarState, value: number): CalendarDate {
  const length = yearLength(calendar);
  const year = Math.floor(value / length);
  let rest = value - year * length;
  let month = 0;
  while (month < calendar.Months.length - 1 && rest >= calendar.Months[month].Days) {
    rest -= calendar.Months[month].Days;
    month += 1;
  }
  return { Year: year, Month: month + 1, Day: rest + 1 };
}

export function weekdayIndex(calendar: CalendarState, date: CalendarDate): number {
  const anchor = calendar.Anchor ?? { ...date, Weekday: 0 };
  const count = calendar.Weekdays.length;
  const shift = dayNumber(calendar, date) - dayNumber(calendar, anchor);
  return (((anchor.Weekday + shift) % count) + count) % count;
}

export function formatDate(calendar: CalendarState, date: CalendarDate): string {
  const month = calendar.Months[date.Month - 1];
  return date.Year + ' ' + calendar.Era + ', ' + date.Day + ' ' + month.Of + ', ' + calendar.Weekdays[weekdayIndex(calendar, date)];
}

/**
 * Reads "23 июня", "304 год после падения Империи, 23 июня" and the like.
 * The year is the number that is not the day; without one the date is placed
 * at or after `near` (so "2 января" after 30 December is next year).
 */
export function parseDate(calendar: CalendarState, raw: string, near?: CalendarDate): CalendarDate | null {
  const source = fold(raw);
  const forms = calendar.Months.flatMap((month, index) => [month.Of, month.Name].map(form => ({ form: fold(form), index })))
    .filter(item => item.form)
    .sort((a, b) => b.form.length - a.form.length);
  let found: { index: number; start: number; end: number } | null = null;
  for (const { form, index } of forms) {
    const match = new RegExp('(^|[^\\p{L}])(' + escapeRegex(form) + ')(?![\\p{L}])', 'u').exec(source);
    if (match && (!found || match.index < found.start)) {
      found = { index, start: match.index + match[1].length, end: match.index + match[1].length + match[2].length };
    }
  }
  if (!found) return null;

  const before = /(\d{1,2})\s*$/.exec(source.slice(0, found.start));
  const after = /^\s*(\d{1,2})(?!\d)/.exec(source.slice(found.end));
  const dayMatch = before ?? after;
  if (!dayMatch) return null;
  const day = Number(dayMatch[1]);
  const month = found.index + 1;
  if (day < 1 || day > calendar.Months[found.index].Days) return null;

  const dayStart = before ? found.start - before[0].length + before[0].indexOf(before[1]) : found.end + after!.index + after![0].indexOf(after![1]);
  let year: number | null = null;
  for (const match of source.matchAll(/\d+/g)) {
    if (match.index === dayStart) continue;
    year = Number(match[0]);
    break;
  }
  if (year === null) {
    year = near?.Year ?? calendar.Anchor?.Year ?? 1;
    if (near && dayNumber(calendar, { Year: year, Month: month, Day: day }) < dayNumber(calendar, near) - 1) year += 1;
  }
  return { Year: year, Month: month, Day: day };
}

/**
 * The era of an old free-text date: "304 год после падения Империи, 23 июня"
 * gives "год после падения Империи". Searched in the date and in a time field
 * that carried the era after a comma.
 */
export function findEra(calendar: CalendarState, ...sources: string[]): string {
  const months = new Set(calendar.Months.flatMap(month => [fold(month.Of), fold(month.Name)]));
  for (const source of sources) {
    for (const match of source.matchAll(/\d+\s+([^,;\d]+)/g)) {
      const words = match[1].trim();
      const first = fold(words.split(/\s+/)[0] ?? '');
      if (!words || months.has(first) || calendar.Weekdays.some(day => fold(day) === first)) continue;
      return words;
    }
  }
  return '';
}

export function parseClock(value: unknown): number | null {
  const match = /(\d{1,2}):(\d{2})/.exec(text(value));
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

export function formatClock(minutes: number): string {
  const value = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
}

export function calendarRecord(calendar: CalendarState): MutableRecord {
  return JSON.parse(JSON.stringify(calendar)) as MutableRecord;
}
