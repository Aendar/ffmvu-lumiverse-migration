import type { MutableRecord } from '../state-schema.js';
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
export interface CalendarMonth {
    Name: string;
    Of: string;
    Days: number;
}
export interface CalendarDate {
    Year: number;
    Month: number;
    Day: number;
}
export interface CalendarAnchor extends CalendarDate {
    Weekday: number;
}
export interface CalendarState {
    Era: string;
    Months: CalendarMonth[];
    Weekdays: string[];
    Anchor?: CalendarAnchor;
    Today?: CalendarDate;
}
export declare const DEFAULT_MONTHS: CalendarMonth[];
export declare const DEFAULT_WEEKDAYS: string[];
export declare const DEFAULT_ERA = "\u0433\u043E\u0434";
/** Any stored shape as a valid calendar; unknown parts fall back to the ordinary Russian calendar. */
export declare function normalizeCalendar(value: unknown): CalendarState;
/** Days since the start of year 0 of this calendar. */
export declare function dayNumber(calendar: CalendarState, date: CalendarDate): number;
export declare function dateFromDayNumber(calendar: CalendarState, value: number): CalendarDate;
export declare function weekdayIndex(calendar: CalendarState, date: CalendarDate): number;
export declare function formatDate(calendar: CalendarState, date: CalendarDate): string;
/**
 * Reads "23 июня", "304 год после падения Империи, 23 июня" and the like.
 * The year is the number that is not the day; without one the date is placed
 * at or after `near` (so "2 января" after 30 December is next year).
 */
export declare function parseDate(calendar: CalendarState, raw: string, near?: CalendarDate): CalendarDate | null;
/**
 * The era of an old free-text date: "304 год после падения Империи, 23 июня"
 * gives "год после падения Империи". Searched in the date and in a time field
 * that carried the era after a comma.
 */
export declare function findEra(calendar: CalendarState, ...sources: string[]): string;
export declare function parseClock(value: unknown): number | null;
export declare function formatClock(minutes: number): string;
export declare function calendarRecord(calendar: CalendarState): MutableRecord;
