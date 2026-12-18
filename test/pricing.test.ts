import { describe, expect, it } from "vitest";
import { db, resetDb } from "../src/db";
import { computeTotals, isPriceLockActive, lastSinglePenDispatch } from "../src/lib/pricing";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2027-01-20T10:00:00Z");

describe("isPriceLockActive", () => {
  it("is off when there was no previous single pen", () => {
    expect(isPriceLockActive(null, now)).toBe(false);
  });
  it("is on 24 days after dispatch", () => {
    expect(isPriceLockActive(new Date(now.getTime() - 24 * DAY), now)).toBe(true);
  });

  it("is off exactly 25 days after dispatch", () => {
    const dispatched = new Date(now.getTime() - 25 * DAY);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});

describe("computeTotals", () => {
  resetDb();

  it("adds delivery to a zero-VAT order", () => {
    const t = computeTotals(
      [{ productId: 1, quantity: 1, unitPrice: "109.00" }],
      db.products,
      "4.99",
    );
    expect(t).toEqual({
      subtotal: "109.00",
      vat: "0.00",
      delivery: "4.99",
      total: "113.99",
    });
  });

  it("works out the VAT included in a 20% item", () => {
    const t = computeTotals(
      [{ productId: 3, quantity: 1, unitPrice: "12.00" }],
      db.products,
      "4.99",
    );
    expect(t.vat).toBe("2.00");
    expect(t.total).toBe("16.99");
  });

});

describe("lastSinglePenDispatch", () => {
  it("returns the most recent dispatched single-pen order", () => {
    const result = lastSinglePenDispatch(
      [
        {
          id: 1,
          userId: "u_alice",
          status: "dispatched",
          lines: [{ productId: 1, quantity: 1, unitPrice: "149.00" }],
          subtotal: "149.00",
          vat: "0.00",
          delivery: "4.99",
          total: "153.99",
          createdAt: new Date("2027-01-01"),
          dispatchedAt: new Date("2027-01-05"),
          paymentId: "pay_1",
        },
        {
          id: 2,
          userId: "u_alice",
          status: "dispatched",
          lines: [{ productId: 1, quantity: 1, unitPrice: "149.00" }],
          subtotal: "149.00",
          vat: "0.00",
          delivery: "4.99",
          total: "153.99",
          createdAt: new Date("2027-01-10"),
          dispatchedAt: new Date("2027-01-15"),
          paymentId: "pay_2",
        },
      ],
      db.products,
    );

    expect(result).toEqual(new Date("2027-01-15"));
  });
  it("is off after 25 days", () => {
    const dispatched = new Date(now.getTime() - 26 * DAY);
    expect(isPriceLockActive(dispatched, now)).toBe(false);
  });
});
