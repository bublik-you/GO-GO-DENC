// The caller authenticates the session and checks Premium before passing that user's snapshot.
// No transaction labels, dates, raw rows or wallet names leave this calculation.
export function insights(state, month, walletId) {
  const values = [];
  let outside = 0;
  let count = 0;
  const byDay = new Map();
  if (typeof month !== "string" || (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    || typeof walletId !== "string" || (walletId && !/^(?:main|[a-f0-9]{32})$/.test(walletId))) {
    return { available: false };
  }
  for (const [key, record] of Object.entries(state)) {
    const batch = key.startsWith("denc.ledger.batch.");
    if (!batch && !key.startsWith("denc.ledger.entry.")) continue;
    let data;
    try { data = JSON.parse(record); } catch { continue; }
    if (batch && !Array.isArray(data)) continue;
    for (const entry of batch ? data : [data]) {
      if (entry?.kind !== "expense" || typeof entry.date !== "string"
        || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(entry.date)
        || !entry.date.startsWith(month) || !Number.isSafeInteger(entry.cents)
        || entry.cents <= 0 || entry.cents > 99_999_999_999
        || (walletId && walletId !== (entry.walletId ?? "main"))) continue;
      values.push(entry.cents);
      if (entry.unplanned === true) {
        count++;
        outside += entry.cents;
      }
      byDay.set(entry.date, (byDay.get(entry.date) ?? 0) + entry.cents);
    }
  }
  if (values.length < 5 || byDay.size < 3) return { available: false };
  values.sort((a, b) => a - b);
  const mid = Math.floor(values.length / 2);
  const median = values.length % 2 ? values[mid] : Math.round((values[mid - 1] + values[mid]) / 2);
  const total = values.reduce((sum, value) => sum + value, 0);
  return {
    available: true, median, outside, count, share: Math.round(outside / total * 100),
    averageDay: Math.round(total / byDay.size), days: byDay.size,
  };
}
