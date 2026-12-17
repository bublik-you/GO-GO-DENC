// Sandbox only. There are no card fields and no connection to a bank.
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

import plan from "../src/wind/mvp/plans.json" with { type: "json" };

export const price = plan.price;
export class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; }
}

export function nextMonth(start) {
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCMonth(end.getUTCMonth() + 1, 1);
  const last = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
  end.setUTCDate(Math.min(day, last));
  return end.getTime();
}

export function billing({ env, db, now }) {
  const secret = env.WIND_TEST_SIGNING_KEY;
  const enabled = !!(env.WIND_TEST_PAYMENTS === "true" && secret?.length >= 32);
  const sign = (raw) => createHmac("sha256", secret).update(raw).digest();

  function subscription(account) {
    const end = enabled && Number(account?.paid_until);
    return {
      premium: !!end && end > now(),
      until: end ? new Date(end).toISOString() : undefined,
      requested: !!account?.requested_at,
      renew: enabled && !!account?.renew,
    };
  }

  // Verify original bytes before trusting any fields. The order and its amount
  // are issued by the server, never by the client or by an event payload.
  async function notify(raw, signature) {
    if (!enabled) throw new HttpError(403, "test_disabled");
    if (!/^[0-9a-f]{64}$/.test(signature ?? "") || !timingSafeEqual(sign(raw), Buffer.from(signature, "hex")))
      throw new HttpError(403, "invalid_signature");
    let event;
    try { event = JSON.parse(raw); } catch { throw new HttpError(400, "invalid_notification"); }
    if (event?.status !== "sandbox_paid" || event.currency !== "RUB" || event.amount !== price * 100
      || typeof event.id !== "string" || !Number.isSafeInteger(event.timestamp) || Math.abs(event.timestamp - now()) > 300000)
      throw new HttpError(400, "invalid_notification");
    return db.run(async (query, lock) => {
      const [order] = await query("UPDATE orders SET processed=? WHERE id=? AND amount=? AND processed IS NULL RETURNING *",
        now(), event.id, event.amount);
      if (!order) {
        const [seen] = await query("SELECT processed FROM orders WHERE id=? AND amount=?", event.id, event.amount);
        if (!seen) throw new HttpError(404, "unknown_order");
        return { duplicate: true };
      }
      const [account] = await query("SELECT paid_until FROM accounts WHERE id=?" + lock, order.account);
      // One paid period, even when two devices submit at the same time.
      if (Number(account.paid_until) > now()) return { duplicate: true };
      await query("UPDATE accounts SET paid_until=?,renew=?,requested_at=NULL WHERE id=?",
        nextMonth(now()), order.renew, order.account);
      await query("INSERT INTO events VALUES (?,?,?,?)", order.account, order.account, now(), "payment");
      return { duplicate: false };
    });
  }

  async function checkout(account, renew, automatic = false) {
    if (!enabled) throw new HttpError(403, "test_disabled");
    if (subscription(account).premium) return;
    const event = { id: randomUUID(), status: "sandbox_paid", amount: price * 100, currency: "RUB", timestamp: now() };
    const accepted = await db.run(async (query, lock) => {
      const [latest] = await query("SELECT renew,paid_until FROM accounts WHERE id=?" + lock, account.id);
      if (!latest || Number(latest.paid_until) > now() || (automatic && !latest.renew)) return false;
      await query("INSERT INTO orders (id,account,amount,renew,created) VALUES (?,?,?,?,?)",
        event.id, account.id, event.amount, Number(renew === true), event.timestamp);
      await query("INSERT INTO events VALUES (?,?,?,?)", account.id, account.id, now(), "checkout");
      return true;
    });
    if (accepted) {
      const raw = JSON.stringify(event);
      await notify(raw, sign(raw).toString("hex"));
    }
  }
  return { enabled, subscription, checkout, notify };
}
