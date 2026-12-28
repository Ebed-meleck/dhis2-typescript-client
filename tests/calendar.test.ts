import {
  Dhis2ValidationError,
  calendarYearBounds,
  latestClosedPeriod,
  monthBounds,
  nextPeriodId,
  periodKey,
  periodStartEnd,
  type Dhis2CalendarAdapter
} from "../src/index.js";

const shiftedCalendar: Dhis2CalendarAdapter = {
  calendarIds: ["shifted"],
  toGregorian: ({ year, month, day }) => ({
    year: month === 12 ? year + 1 : year,
    month: month === 12 ? 1 : month + 1,
    day
  }),
  fromGregorian: ({ year, month, day }) => ({
    year: month === 1 ? year - 1 : year,
    month: month === 1 ? 12 : month - 1,
    day
  })
};

describe("calendar helpers", () => {
  it("calculates strict bounds for common DHIS2 period ids", () => {
    expect(periodStartEnd("202502")).toEqual({ startDate: "2025-02-01", endDate: "2025-02-28" });
    expect(periodStartEnd("2024Q2")).toEqual({ startDate: "2024-04-01", endDate: "2024-06-30" });
    expect(periodStartEnd("2025W01")).toEqual({ startDate: "2024-12-30", endDate: "2025-01-05" });
    expect(periodStartEnd("20250115_20250131")).toEqual({ startDate: "2025-01-15", endDate: "2025-01-31" });
  });

  it("calculates next period ids across rollovers", () => {
    expect(nextPeriodId("20250131")).toBe("20250201");
    expect(nextPeriodId("202512")).toBe("202601");
    expect(nextPeriodId("2025Q4")).toBe("2026Q1");
    expect(nextPeriodId("2025W52")).toBe("2026W01");
    expect(nextPeriodId("2025S2")).toBe("2026S1");
    expect(periodKey("202512")[0]).toBeGreaterThan(periodKey("202511")[0]);
  });

  it("rejects invalid dates and period ranges", () => {
    expect(() => periodStartEnd("20250230")).toThrow(Dhis2ValidationError);
    expect(() => periodStartEnd("202513")).toThrow(Dhis2ValidationError);
    expect(() => periodStartEnd("20250131_20250101")).toThrow(Dhis2ValidationError);
    expect(() => periodStartEnd("2025W53")).toThrow(Dhis2ValidationError);
  });

  it("computes latest closed periods for production analytics workflows", () => {
    const today = new Date("2025-05-10T00:00:00Z");

    expect(latestClosedPeriod("Daily", { today })).toEqual({
      periodId: "20250509",
      startDate: "2025-05-09",
      endDate: "2025-05-09",
      periodRange: "20250509_20250509"
    });
    expect(latestClosedPeriod("Monthly", { today })).toEqual({
      periodId: "202504",
      startDate: "2025-04-01",
      endDate: "2025-04-30",
      periodRange: "20250401_20250430"
    });
    expect(latestClosedPeriod("Quarterly", { today })).toEqual({
      periodId: "2025Q1",
      startDate: "2025-01-01",
      endDate: "2025-03-31",
      periodRange: "20250101_20250331"
    });
    expect(latestClosedPeriod("FinancialApril", { today })).toEqual({
      periodId: "2024April",
      startDate: "2024-04-01",
      endDate: "2025-03-31",
      periodRange: "20240401_20250331"
    });
  });

  it("supports optional calendar adapters without runtime dependencies", () => {
    const today = new Date("2025-02-15T00:00:00Z");

    expect(calendarYearBounds("shifted", today, shiftedCalendar)).toEqual({
      yearLabel: 2025,
      startDate: "2025-02-01",
      endDate: "2026-01-31"
    });
    expect(monthBounds("shifted", 2025, 1, shiftedCalendar)).toEqual({
      startDate: "2025-02-01",
      endDate: "2025-02-28"
    });
    expect(latestClosedPeriod("Monthly", {
      today: new Date("2025-03-10T00:00:00Z"),
      calendarId: "shifted",
      calendarAdapter: shiftedCalendar
    })).toEqual({
      startDate: "2025-02-01",
      endDate: "2025-02-28",
      periodRange: "20250201_20250228"
    });
  });
});
