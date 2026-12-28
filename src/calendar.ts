import { Dhis2ValidationError } from "./errors.js";

export type Dhis2CalendarId =
  | "iso8601"
  | "gregorian"
  | "buddhist"
  | "ethiopian"
  | "coptic"
  | "islamic"
  | "persian"
  | "jalali"
  | (string & Record<never, never>);

export type Dhis2FixedPeriodType =
  | "Daily"
  | "Weekly"
  | "WeeklyWednesday"
  | "WeeklyThursday"
  | "WeeklySaturday"
  | "WeeklySunday"
  | "BiWeekly"
  | "Monthly"
  | "BiMonthly"
  | "Quarterly"
  | "SixMonthly"
  | "SixMonthlyApril"
  | "SixMonthlyNovember"
  | "Yearly"
  | "TwoYearly"
  | "FinancialApril"
  | "FinancialJuly"
  | "FinancialOctober"
  | "FinancialNovember";

export interface PeriodBounds {
  readonly startDate: string;
  readonly endDate: string;
}

export interface CalendarYearBounds extends PeriodBounds {
  readonly yearLabel: number;
}

export interface PeriodResult extends PeriodBounds {
  readonly periodId?: string | undefined;
  readonly periodRange: `${string}_${string}`;
}

export interface Dhis2CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface Dhis2CalendarAdapter {
  readonly calendarIds?: readonly string[] | undefined;
  readonly toGregorian: (date: Dhis2CalendarDate) => Dhis2CalendarDate;
  readonly fromGregorian: (date: Dhis2CalendarDate) => Dhis2CalendarDate;
}

const WEEK_STARTS: Readonly<Record<string, number>> = {
  Weekly: 1,
  WeeklyWednesday: 3,
  WeeklyThursday: 4,
  WeeklySaturday: 6,
  WeeklySunday: 0
};

export function periodStartEnd(periodId: string): PeriodBounds {
  const value = periodId.trim();
  const range = /^(\d{8})_(\d{8})$/u.exec(value);
  if (range) {
    const startDate = compactToIso(range[1] ?? "");
    const endDate = compactToIso(range[2] ?? "");
    if (dateMs(endDate) < dateMs(startDate)) {
      throw new Dhis2ValidationError(`Invalid period range with end before start: ${periodId}`);
    }
    return { startDate, endDate };
  }

  const daily = /^(\d{4})(\d{2})(\d{2})$/u.exec(value);
  if (daily) {
    const date = iso(Number(daily[1]), Number(daily[2]), Number(daily[3]), periodId);
    return { startDate: date, endDate: date };
  }

  const weekly = /^(\d{4})W(\d{2})$/u.exec(value);
  if (weekly) {
    const start = isoWeekStart(Number(weekly[1]), Number(weekly[2]));
    const end = addDays(start, 6);
    return { startDate: formatDate(start), endDate: formatDate(end) };
  }

  const quarterly = /^(\d{4})Q([1-4])$/u.exec(value);
  if (quarterly) {
    return quarterBounds("iso8601", Number(quarterly[1]), Number(quarterly[2]));
  }

  const sixMonthly = /^(\d{4})S([1-2])$/u.exec(value);
  if (sixMonthly) {
    return sixMonthlyBounds("iso8601", Number(sixMonthly[1]), "SixMonthly", Number(sixMonthly[2]));
  }

  const monthly = /^(\d{4})(\d{2})$/u.exec(value);
  if (monthly) {
    return monthBounds("iso8601", Number(monthly[1]), Number(monthly[2]));
  }

  const yearly = /^(\d{4})$/u.exec(value);
  if (yearly) {
    const year = Number(yearly[1]);
    return { startDate: iso(year, 1, 1, periodId), endDate: iso(year, 12, 31, periodId) };
  }

  throw new Dhis2ValidationError(`Unsupported or unrecognized period id: ${periodId}`);
}

export function nextPeriodId(periodId: string): string {
  const value = periodId.trim();
  const daily = /^(\d{4})(\d{2})(\d{2})$/u.exec(value);
  if (daily) {
    return compactDate(addDays(makeUtcDate(Number(daily[1]), Number(daily[2]), Number(daily[3]), periodId), 1));
  }

  const weekly = /^(\d{4})W(\d{2})$/u.exec(value);
  if (weekly) {
    const nextWeek = addDays(isoWeekStart(Number(weekly[1]), Number(weekly[2])), 7);
    const { year, week } = isoWeekParts(nextWeek);
    return `${year}W${pad2(week)}`;
  }

  const sixMonthly = /^(\d{4})S([1-2])$/u.exec(value);
  if (sixMonthly) {
    const year = Number(sixMonthly[1]);
    const half = Number(sixMonthly[2]);
    return half === 1 ? `${year}S2` : `${year + 1}S1`;
  }

  const quarterly = /^(\d{4})Q([1-4])$/u.exec(value);
  if (quarterly) {
    const year = Number(quarterly[1]);
    const quarter = Number(quarterly[2]);
    return quarter === 4 ? `${year + 1}Q1` : `${year}Q${quarter + 1}`;
  }

  const monthly = /^(\d{4})(\d{2})$/u.exec(value);
  if (monthly) {
    const year = Number(monthly[1]);
    const month = Number(monthly[2]);
    assertMonth(month, periodId);
    return month === 12 ? `${year + 1}01` : `${year}${pad2(month + 1)}`;
  }

  const yearly = /^(\d{4})$/u.exec(value);
  if (yearly) {
    return String(Number(yearly[1]) + 1);
  }

  throw new Dhis2ValidationError(`Unsupported or unrecognized period id: ${periodId}`);
}

export function periodKey(periodId: string): readonly [number, number] {
  const bounds = periodStartEnd(periodId);
  return [dateMs(bounds.startDate), dateMs(bounds.endDate)];
}

export function calendarYearBounds(
  calendarId: Dhis2CalendarId = "iso8601",
  today = new Date(),
  adapter?: Dhis2CalendarAdapter
): CalendarYearBounds {
  const normalized = normalizeCalendar(calendarId);
  const calendarToday = fromGregorian(normalized, startOfUtcDay(today), adapter);
  return {
    yearLabel: calendarToday.year,
    ...calendarYearBoundsFor(normalized, calendarToday.year, adapter)
  };
}

export function calendarYearBoundsFor(
  calendarId: Dhis2CalendarId = "iso8601",
  yearLabel: number,
  adapter?: Dhis2CalendarAdapter
): PeriodBounds {
  const normalized = normalizeCalendar(calendarId);
  if (usesAdapter(normalized, adapter)) {
    const start = toGregorian(normalized, { year: yearLabel, month: 1, day: 1 }, adapter);
    const nextStart = toGregorian(normalized, { year: yearLabel + 1, month: 1, day: 1 }, adapter);
    return { startDate: formatDate(start), endDate: formatDate(addDays(nextStart, -1)) };
  }
  return { startDate: iso(yearLabel, 1, 1), endDate: iso(yearLabel, 12, 31) };
}

export function monthBounds(
  calendarId: Dhis2CalendarId,
  yearLabel: number,
  monthIndex: number,
  adapter?: Dhis2CalendarAdapter
): PeriodBounds {
  assertMonth(monthIndex, `${yearLabel}${pad2(monthIndex)}`);
  const normalized = normalizeCalendar(calendarId);
  if (usesAdapter(normalized, adapter)) {
    const start = toGregorian(normalized, { year: yearLabel, month: monthIndex, day: 1 }, adapter);
    const nextMonth = monthIndex === 12 ? { year: yearLabel + 1, month: 1, day: 1 } : { year: yearLabel, month: monthIndex + 1, day: 1 };
    const end = addDays(toGregorian(normalized, nextMonth, adapter), -1);
    return { startDate: formatDate(start), endDate: formatDate(end) };
  }
  return { startDate: iso(yearLabel, monthIndex, 1), endDate: iso(yearLabel, monthIndex, daysInMonth(yearLabel, monthIndex)) };
}

export function quarterBounds(
  calendarId: Dhis2CalendarId,
  yearLabel: number,
  quarter: number,
  adapter?: Dhis2CalendarAdapter
): PeriodBounds {
  if (quarter < 1 || quarter > 4) {
    throw new Dhis2ValidationError("quarter must be between 1 and 4.");
  }
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  return {
    startDate: monthBounds(calendarId, yearLabel, startMonth, adapter).startDate,
    endDate: monthBounds(calendarId, yearLabel, endMonth, adapter).endDate
  };
}

export function sixMonthlyBounds(
  calendarId: Dhis2CalendarId,
  yearLabel: number,
  variant: "SixMonthly" | "SixMonthlyApril" | "SixMonthlyNovember",
  half: number,
  adapter?: Dhis2CalendarAdapter
): PeriodBounds {
  if (half !== 1 && half !== 2) {
    throw new Dhis2ValidationError("half must be 1 or 2.");
  }

  if (variant === "SixMonthly") {
    const startMonth = half === 1 ? 1 : 7;
    const endMonth = half === 1 ? 6 : 12;
    return {
      startDate: monthBounds(calendarId, yearLabel, startMonth, adapter).startDate,
      endDate: monthBounds(calendarId, yearLabel, endMonth, adapter).endDate
    };
  }

  if (variant === "SixMonthlyApril") {
    if (half === 1) {
      return {
        startDate: monthBounds(calendarId, yearLabel, 4, adapter).startDate,
        endDate: monthBounds(calendarId, yearLabel, 9, adapter).endDate
      };
    }
    return {
      startDate: monthBounds(calendarId, yearLabel, 10, adapter).startDate,
      endDate: monthBounds(calendarId, yearLabel + 1, 3, adapter).endDate
    };
  }

  if (half === 1) {
    return {
      startDate: monthBounds(calendarId, yearLabel - 1, 11, adapter).startDate,
      endDate: monthBounds(calendarId, yearLabel, 4, adapter).endDate
    };
  }
  return {
    startDate: monthBounds(calendarId, yearLabel, 5, adapter).startDate,
    endDate: monthBounds(calendarId, yearLabel, 10, adapter).endDate
  };
}

export function latestClosedPeriod(
  periodType: Dhis2FixedPeriodType,
  options: {
    readonly today?: Date | undefined;
    readonly calendarId?: Dhis2CalendarId | undefined;
    readonly calendarAdapter?: Dhis2CalendarAdapter | undefined;
  } = {}
): PeriodResult {
  const today = startOfUtcDay(options.today ?? new Date());
  const calendarId = normalizeCalendar(options.calendarId ?? "iso8601");
  const calendarAdapter = options.calendarAdapter;
  const calendarYear = calendarYearBounds(calendarId, today, calendarAdapter).yearLabel;

  if (periodType === "Daily") {
    const end = addDays(today, -1);
    return result(compactDate(end), end, end);
  }

  if (periodType in WEEK_STARTS) {
    const bounds = closedWeekBounds(today, WEEK_STARTS[periodType] ?? 1);
    if (periodType === "Weekly") {
      const parts = isoWeekParts(bounds.end);
      return result(`${parts.year}W${pad2(parts.week)}`, bounds.start, bounds.end);
    }
    return result(undefined, bounds.start, bounds.end);
  }

  if (periodType === "BiWeekly") {
    const week = closedWeekBounds(today, 1);
    const parts = isoWeekParts(week.end);
    const end = parts.week % 2 === 0 ? week.end : addDays(week.end, -7);
    return result(undefined, addDays(end, -13), end);
  }

  if (periodType === "Monthly") {
    const calendarToday = fromGregorian(calendarId, today, calendarAdapter);
    const previous = previousCalendarMonth(calendarToday.year, calendarToday.month);
    const bounds = monthBounds(calendarId, previous.year, previous.month, calendarAdapter);
    const start = parseIso(bounds.startDate);
    const end = parseIso(bounds.endDate);
    return result(isGregorianLike(calendarId) ? `${start.getUTCFullYear()}${pad2(start.getUTCMonth() + 1)}` : undefined, start, end);
  }

  if (periodType === "BiMonthly") {
    const calendarToday = fromGregorian(calendarId, today, calendarAdapter);
    const previous = previousCalendarMonth(calendarToday.year, calendarToday.month);
    const pairStartMonth = previous.month % 2 === 0 ? previous.month - 1 : previous.month;
    const bounds = {
      startDate: monthBounds(calendarId, previous.year, pairStartMonth, calendarAdapter).startDate,
      endDate: monthBounds(calendarId, previous.year, pairStartMonth + 1, calendarAdapter).endDate
    };
    const start = parseIso(bounds.startDate);
    const end = parseIso(bounds.endDate);
    const id = isGregorianLike(calendarId) ? `${start.getUTCFullYear()}B${Math.floor((pairStartMonth + 1) / 2)}` : undefined;
    return result(id, start, end);
  }

  if (periodType === "Quarterly") {
    const calendarToday = fromGregorian(calendarId, today, calendarAdapter);
    const currentQuarter = Math.floor((calendarToday.month - 1) / 3) + 1;
    const quarter = currentQuarter > 1 ? currentQuarter - 1 : 4;
    const year = currentQuarter > 1 ? calendarYear : calendarYear - 1;
    const bounds = quarterBounds(calendarId, year, quarter, calendarAdapter);
    const start = parseIso(bounds.startDate);
    const end = parseIso(bounds.endDate);
    return result(isGregorianLike(calendarId) ? `${start.getUTCFullYear()}Q${quarter}` : undefined, start, end);
  }

  if (periodType === "SixMonthly" || periodType === "SixMonthlyApril" || periodType === "SixMonthlyNovember") {
    const candidates = [calendarYear - 1, calendarYear].flatMap((year) =>
      [1, 2].map((half) => ({ year, half, bounds: sixMonthlyBounds(calendarId, year, periodType, half, calendarAdapter) }))
    );
    const closed = candidates
      .map((candidate) => ({ ...candidate, end: parseIso(candidate.bounds.endDate), start: parseIso(candidate.bounds.startDate) }))
      .filter((candidate) => candidate.end.getTime() < today.getTime())
      .sort((a, b) => a.end.getTime() - b.end.getTime())
      .at(-1);
    if (!closed) {
      throw new Dhis2ValidationError(`Could not compute latest closed ${periodType} period.`);
    }
    const label = periodType === "SixMonthly" ? "S" : periodType === "SixMonthlyApril" ? "AprilS" : "NovS";
    return result(isGregorianLike(calendarId) ? `${closed.start.getUTCFullYear()}${label}${closed.half}` : undefined, closed.start, closed.end);
  }

  if (periodType === "Yearly") {
    const year = calendarYear - 1;
    const bounds = calendarYearBoundsFor(calendarId, year, calendarAdapter);
    const start = parseIso(bounds.startDate);
    const end = parseIso(bounds.endDate);
    return result(isGregorianLike(calendarId) ? String(start.getUTCFullYear()) : undefined, start, end);
  }

  if (periodType === "TwoYearly") {
    const startYear = calendarYear - 2;
    const startBounds = calendarYearBoundsFor(calendarId, startYear, calendarAdapter);
    const endBounds = calendarYearBoundsFor(calendarId, startYear + 1, calendarAdapter);
    const start = parseIso(startBounds.startDate);
    const end = parseIso(endBounds.endDate);
    return result(isGregorianLike(calendarId) ? `${start.getUTCFullYear()}${end.getUTCFullYear()}` : undefined, start, end);
  }

  if (periodType.startsWith("Financial")) {
    const anchor = financialAnchor(periodType);
    const thisAnchor = toGregorian(calendarId, { year: calendarYear, month: anchor, day: 1 }, calendarAdapter);
    const startYear = today.getTime() >= thisAnchor.getTime() ? calendarYear - 1 : calendarYear - 2;
    const start = toGregorian(calendarId, { year: startYear, month: anchor, day: 1 }, calendarAdapter);
    const end = addDays(toGregorian(calendarId, { year: startYear + 1, month: anchor, day: 1 }, calendarAdapter), -1);
    return result(isGregorianLike(calendarId) ? `${start.getUTCFullYear()}${periodType.replace("Financial", "")}` : undefined, start, end);
  }

  throw new Dhis2ValidationError(`Unsupported or unknown period type: ${periodType}`);
}

function result(periodId: string | undefined, start: Date, end: Date): PeriodResult {
  const startDate = formatDate(start);
  const endDate = formatDate(end);
  return {
    ...(periodId ? { periodId } : {}),
    startDate,
    endDate,
    periodRange: `${compactDate(start)}_${compactDate(end)}`
  };
}

function normalizeCalendar(calendarId: Dhis2CalendarId): string {
  return (calendarId || "iso8601").toLowerCase();
}

function isGregorianLike(calendarId: string): boolean {
  return calendarId === "iso8601" || calendarId === "gregorian" || calendarId === "buddhist";
}

function usesAdapter(calendarId: string, adapter: Dhis2CalendarAdapter | undefined): adapter is Dhis2CalendarAdapter {
  if (!adapter || isGregorianLike(calendarId)) {
    return false;
  }
  return !adapter.calendarIds || adapter.calendarIds.map(normalizeCalendar).includes(calendarId);
}

function toGregorian(calendarId: string, date: Dhis2CalendarDate, adapter: Dhis2CalendarAdapter | undefined): Date {
  if (!usesAdapter(calendarId, adapter)) {
    return makeUtcDate(date.year, date.month, date.day, `${date.year}-${date.month}-${date.day}`);
  }
  const converted = adapter.toGregorian(date);
  return makeUtcDate(converted.year, converted.month, converted.day, `${calendarId} calendar adapter`);
}

function fromGregorian(calendarId: string, date: Date, adapter: Dhis2CalendarAdapter | undefined): Dhis2CalendarDate {
  const gregorian = {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate()
  };
  if (!usesAdapter(calendarId, adapter)) {
    return gregorian;
  }
  return adapter.fromGregorian(gregorian);
}

function previousCalendarMonth(year: number, month: number): { readonly year: number; readonly month: number } {
  if (month < 1 || month > 12) {
    throw new Dhis2ValidationError(`Invalid calendar month: ${month}`);
  }
  return month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
}

function closedWeekBounds(today: Date, weekStart: number): { readonly start: Date; readonly end: Date } {
  const day = today.getUTCDay();
  const delta = (day - weekStart + 7) % 7;
  const currentStart = addDays(today, -delta);
  const currentEnd = addDays(currentStart, 6);
  if (currentEnd.getTime() < today.getTime()) {
    return { start: currentStart, end: currentEnd };
  }
  const previousStart = addDays(currentStart, -7);
  return { start: previousStart, end: addDays(previousStart, 6) };
}

function financialAnchor(periodType: string): number {
  if (periodType === "FinancialApril") return 4;
  if (periodType === "FinancialJuly") return 7;
  if (periodType === "FinancialOctober") return 10;
  if (periodType === "FinancialNovember") return 11;
  throw new Dhis2ValidationError(`Unsupported financial period type: ${periodType}`);
}

function isoWeekStart(year: number, week: number): Date {
  const maxWeeks = isoWeeksInYear(year);
  if (week < 1 || week > maxWeeks) {
    throw new Dhis2ValidationError(`Invalid ISO week ${week} for year ${year}; expected 1..${maxWeeks}.`);
  }
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const monday = addDays(jan4, -(jan4.getUTCDay() || 7) + 1);
  return addDays(monday, (week - 1) * 7);
}

function isoWeekParts(date: Date): { readonly year: number; readonly week: number } {
  const target = startOfUtcDay(date);
  target.setUTCDate(target.getUTCDate() + 4 - (target.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { year: target.getUTCFullYear(), week };
}

function isoWeeksInYear(year: number): number {
  return isoWeekParts(new Date(Date.UTC(year, 11, 28))).week;
}

function addDays(date: Date, days: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + days));
}

function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function parseIso(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
  if (!match) {
    throw new Dhis2ValidationError(`Invalid ISO date: ${value}`);
  }
  return makeUtcDate(Number(match[1]), Number(match[2]), Number(match[3]), value);
}

function compactToIso(value: string): string {
  return formatDate(makeUtcDate(Number(value.slice(0, 4)), Number(value.slice(4, 6)), Number(value.slice(6, 8)), value));
}

function compactDate(date: Date): string {
  return `${date.getUTCFullYear()}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}`;
}

function formatDate(date: Date): string {
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

function iso(year: number, month: number, day: number, context?: string): string {
  return formatDate(makeUtcDate(year, month, day, context ?? `${year}-${month}-${day}`));
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function dateMs(value: string): number {
  return parseIso(value).getTime();
}

function assertMonth(month: number, periodId: string): void {
  if (month < 1 || month > 12) {
    throw new Dhis2ValidationError(`Invalid month in period id: ${periodId}`);
  }
}

function makeUtcDate(year: number, month: number, day: number, context: string): Date {
  if (!Number.isInteger(year) || year < 1) {
    throw new Dhis2ValidationError(`Invalid year in date: ${context}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Dhis2ValidationError(`Invalid month in date: ${context}`);
  }
  const maxDay = daysInMonth(year, month);
  if (!Number.isInteger(day) || day < 1 || day > maxDay) {
    throw new Dhis2ValidationError(`Invalid day in date: ${context}`);
  }
  return new Date(Date.UTC(year, month - 1, day));
}
