export function formatTerminalExpiry(value: string, timeZone: string): string | null {
  const expiry = new Date(value);
  if (!Number.isFinite(expiry.getTime()) || !timeZone.trim()) return null;

  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone.trim(),
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }).formatToParts(expiry);
    const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}:${fields.second}`;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
