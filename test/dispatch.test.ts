import { describe, expect, it } from "vitest";
import { nextDispatchDate } from "../src/lib/dispatch";

const XMAS = [
  "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27", "2026-12-28",
  "2026-12-31", "2027-01-01", "2027-01-02",
];

describe("nextDispatchDate (Part 2)", () => {
  it("same day when approved on a weekday morning (winter, GMT)", () => {
    expect(nextDispatchDate(new Date("2027-01-11T09:00:00Z"))).toBe("2027-01-11");
  });
  it("next day when approved in the afternoon", () => {
    expect(nextDispatchDate(new Date("2027-01-11T12:30:00Z"))).toBe("2027-01-12");
  });
  it("Friday afternoon goes out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-15T13:00:00Z"))).toBe("2027-01-18");
  });
  it("weekend approvals go out on Monday", () => {
    expect(nextDispatchDate(new Date("2027-01-16T09:00:00Z"))).toBe("2027-01-18");
  });
  it("skips closure dates", () => {
    expect(nextDispatchDate(new Date("2026-12-22T13:00:00Z"), XMAS)).toBe("2026-12-29");
  });

  // Add your own tests below (summer time, exactly 12:00, ...).

  it("uses BST during summer", () => {
    // 10:00 UTC = 11:00 UK time during BST
    expect(
      nextDispatchDate(new Date("2027-07-12T10:00:00Z")),
    ).toBe("2027-07-12");
  });

  it("uses BST correctly after midday", () => {
    // 11:30 UTC = 12:30 UK time during BST
    expect(
      nextDispatchDate(new Date("2027-07-12T11:30:00Z")),
    ).toBe("2027-07-13");
  });

  it("dispatches at 11:59 UK time on the same day", () => {
    expect(
      nextDispatchDate(new Date("2027-01-11T11:59:00Z")),
    ).toBe("2027-01-11");
  });

  it("dispatches on the next day at exactly 12:00 UK time", () => {
    expect(
      nextDispatchDate(new Date("2027-01-11T12:00:00Z")),
    ).toBe("2027-01-12");
  });

  it("skips consecutive closure dates", () => {
    expect(
      nextDispatchDate(
        new Date("2027-01-11T13:00:00Z"),
        ["2027-01-12", "2027-01-13"],
      ),
    ).toBe("2027-01-14");
  });

  it("handles a Sunday afternoon approval", () => {
    expect(
      nextDispatchDate(new Date("2027-01-17T14:00:00Z")),
    ).toBe("2027-01-18");
  });

  it("handles a Friday morning approval", () => {
    expect(
      nextDispatchDate(new Date("2027-01-15T09:00:00Z")),
    ).toBe("2027-01-15");
  });

  it("rejects an invalid date", () => {
    expect(() =>
      nextDispatchDate(new Date("invalid")),
    ).toThrow("Invalid approval date");
  });

  it("skips a closure falling on a Monday", () => {
    expect(
      nextDispatchDate(
        new Date("2027-01-15T13:00:00Z"),
        ["2027-01-18"],
      ),
    ).toBe("2027-01-19");
  });
  
  it("moves to the next day at exactly 12:00 UK time during BST", () => {
    expect(
      nextDispatchDate(new Date("2027-07-12T11:00:00Z")),
    ).toBe("2027-07-13");
  });
});
