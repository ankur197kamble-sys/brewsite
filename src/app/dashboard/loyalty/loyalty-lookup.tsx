"use client";

import { useState, type FormEvent } from "react";
import { maskPhone, STAMPS_PER_REWARD, stampsOnCard, type LoyaltyView } from "@/app/lib/orders";
import { ConfirmDialog } from "../confirm-dialog";

function errorMessage(payload: unknown): string | null {
  if (typeof payload !== "object" || payload === null) return null;
  const { message } = payload as { message?: unknown };
  return typeof message === "string" ? message : null;
}

/** Look up a customer by mobile number, see their stamps, redeem a treat. */
export function LoyaltyLookup() {
  const [phone, setPhone] = useState("");
  const [card, setCard] = useState<LoyaltyView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState("");
  const codeDigits = code.replace(/[\s-]/g, "");
  const [confirmingErase, setConfirmingErase] = useState(false);

  async function lookUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    // A failed lookup must never leave the previous customer's card on screen.
    setCard(null);
    setNotice(null);
    setCode("");
    try {
      const response = await fetch("/api/loyalty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
        cache: "no-store",
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setCard(null);
        setError(errorMessage(payload) ?? "Could not look up that number");
      } else {
        setCard((payload as { data: LoyaltyView }).data);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function redeem() {
    if (!card) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/loyalty/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: card.phone, code: codeDigits }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) setError(errorMessage(payload) ?? "Could not redeem");
      else {
        setCard((payload as { data: LoyaltyView }).data);
        setCode("");
        setNotice("Treat redeemed. Enjoy!");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  async function erase() {
    if (!card) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/loyalty/erase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: card.phone }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) setError(errorMessage(payload) ?? "Could not delete this customer's data");
      else {
        const { ordersCleared } = (payload as { data: { ordersCleared: number } }).data;
        setNotice(
          `Deleted. ${maskPhone(card.phone)} and its stamps are gone` +
            (ordersCleared > 0
              ? `, and the number was removed from ${ordersCleared} past order${ordersCleared === 1 ? "" : "s"}.`
              : "."),
        );
        setCard(null);
        setPhone("");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
      setConfirmingErase(false);
    }
  }

  const filled = card ? stampsOnCard(card.stamps, card.rewardsAvailable) : 0;

  return (
    <div className="mt-8 max-w-xl">
      <form onSubmit={lookUp} className="flex flex-col gap-3 rounded-2xl border border-black/10 bg-white/60 p-5 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="loyalty-phone" className="text-sm font-medium">
            Customer&apos;s mobile number
          </label>
          <input
            id="loyalty-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="98765 43210"
            className="mt-2 w-full rounded-xl border border-black/15 bg-white px-4 py-3 text-base outline-none focus:border-black/40"
          />
        </div>
        <button
          type="submit"
          disabled={busy || phone.trim().length < 10}
          className="min-h-12 rounded-full bg-[#1f1a17] px-6 text-sm font-semibold text-white transition hover:opacity-85 disabled:opacity-40"
        >
          {busy ? "Looking up…" : "Look up"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-900/20 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="status" className="mt-4 rounded-xl border border-green-900/20 bg-green-50 px-4 py-3 text-sm text-green-900">
          {notice}
        </p>
      )}

      <p role="status" className="sr-only">
        {card
          ? `${maskPhone(card.phone)}: ${card.stamps} stamp${card.stamps === 1 ? "" : "s"}, ${card.rewardsAvailable} treat${card.rewardsAvailable === 1 ? "" : "s"} ready`
          : ""}
      </p>

      {card && (
        <section aria-label="Loyalty card" className="mt-6 rounded-2xl bg-[#27201c] p-6 text-[#fffaf3]">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#e8b995] uppercase">{maskPhone(card.phone)}</p>
          <p className="mt-2 text-2xl font-semibold">
            {card.stamps === 0
              ? "No stamps yet"
              : card.rewardsAvailable > 0
                ? `${card.rewardsAvailable} treat${card.rewardsAvailable === 1 ? "" : "s"} ready to redeem`
                : `${filled} of ${STAMPS_PER_REWARD} stamps towards the next treat`}
          </p>
          <ol className="mt-5 grid grid-cols-10 gap-1.5" aria-label={`${filled} of ${STAMPS_PER_REWARD} stamps`}>
            {Array.from({ length: STAMPS_PER_REWARD }, (_, index) => (
              <li
                key={index}
                className={`aspect-square rounded-full border ${index < filled ? "border-[#e8b995] bg-[#e8b995]" : "border-white/25"}`}
              />
            ))}
          </ol>
          <p className="mt-4 text-sm text-white/70">
            {card.stamps} stamp{card.stamps === 1 ? "" : "s"} in total · {card.rewardsRedeemed} treat
            {card.rewardsRedeemed === 1 ? "" : "s"} redeemed
          </p>
          {card.rewardsAvailable > 0 && (
            <div className="mt-5">
              <label htmlFor="treat-code" className="text-sm font-medium text-white/85">
                Treat code from the customer&apos;s phone
              </label>
              <p className="mt-1 text-xs text-white/60">
                Ask them to open the stamp card in the café&apos;s app on their own phone. Never redeem on a number
                alone.
              </p>
              <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                <input
                  id="treat-code"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={7}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="123 456"
                  className="w-full rounded-xl border border-white/20 bg-white/10 px-4 py-3 font-mono text-lg tracking-[0.2em] text-white outline-none placeholder:text-white/30 focus:border-white/50 sm:w-44"
                />
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  disabled={busy || !/^\d{6}$/.test(codeDigits)}
                  className="min-h-12 rounded-full bg-[#e8b995] px-6 font-semibold text-[#27201c] transition hover:opacity-90 disabled:opacity-50"
                >
                  Redeem a treat
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {card && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setConfirmingErase(true)}
            disabled={busy}
            className="min-h-11 rounded-full border border-red-900/25 px-5 text-sm font-semibold text-red-900 transition hover:bg-red-50 disabled:opacity-50"
          >
            Delete this customer&apos;s loyalty data
          </button>
          <p className="mt-2 text-xs text-black/55">
            Use this when a customer asks you to forget their number. It removes their stamps and their number
            from past orders, and cannot be undone.
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirming}
        title="Redeem a treat?"
        message={card ? `This uses one treat for ${maskPhone(card.phone)}. Hand over the treat after confirming.` : ""}
        confirmLabel="Redeem"
        busy={busy}
        onConfirm={redeem}
        onCancel={() => setConfirming(false)}
      />

      <ConfirmDialog
        open={confirmingErase}
        title="Delete this customer's loyalty data?"
        message={
          card
            ? `This permanently deletes ${maskPhone(card.phone)}, its stamps and unused treats, and removes the number from every past order. It cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        busy={busy}
        onConfirm={erase}
        onCancel={() => setConfirmingErase(false)}
      />
    </div>
  );
}
