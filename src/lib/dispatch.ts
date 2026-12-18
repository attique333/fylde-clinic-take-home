/**
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */

export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  if (Number.isNaN(approvedAt.getTime())) {
    throw new Error("Invalid approval date");
  }

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(approvedAt);

  const getPart = (type: string): number => {
    const value = parts.find((part) => part.type === type)?.value;

    if (!value) {
      throw new Error(`Unable to determine ${type}`);
    }

    return Number(value);
  };

  const year = getPart("year");
  const month = getPart("month");
  const day = getPart("day");
  const hour = getPart("hour");

  const ukDate = new Date(Date.UTC(year, month - 1, day));

  // Before midday on a weekday, same-day dispatch is possible.
  // At midday or later, move to the next calendar day.
  if (hour >= 12) {
    ukDate.setUTCDate(ukDate.getUTCDate() + 1);
  }

  const closureSet = new Set(closures);

  while (true) {
    const weekday = ukDate.getUTCDay();

    const dateString = [
      ukDate.getUTCFullYear(),
      String(ukDate.getUTCMonth() + 1).padStart(2, "0"),
      String(ukDate.getUTCDate()).padStart(2, "0"),
    ].join("-");

    const isWeekend = weekday === 0 || weekday === 6;
    const isClosed = closureSet.has(dateString);

    if (!isWeekend && !isClosed) {
      return dateString;
    }

    ukDate.setUTCDate(ukDate.getUTCDate() + 1);
  }
}
