import { useState, type FormEvent } from "react";
import { DialogSheet } from "../DialogSheet";
import { mainWallet, type FinancePlan, type SavingsGoal, type Wallet } from "../../data/financePlan";
import { newLedgerId, parseLedgerAmount, formatLedgerMonth } from "../../data/ledger";

export type Editor =
  | { kind: "wallet"; wallet?: Wallet; hasEntries?: boolean }
  | { kind: "goal"; goal?: SavingsGoal }
  | { kind: "budget"; month: string };

const amountText = (cents?: number) => cents ? String(cents / 100).replace(".", ",") : "";

export function PlanEditor({ editor, plan, onSave, onClose }: {
  editor: Editor;
  plan: FinancePlan;
  onSave: (plan: FinancePlan, wallet?: string, month?: string) => void;
  onClose: () => void;
}) {
  const { kind } = editor;
  const goal = editor.kind === "goal" ? editor.goal : undefined;
  const wallet = editor.kind === "wallet" ? editor.wallet : undefined;
  const [month, setMonth] = useState(editor.kind === "budget" ? editor.month : "");
  const [name, setName] = useState(wallet?.name ?? goal?.name ?? "");
  const [amount, setAmount] = useState(amountText(goal?.target ?? plan.limits[month]));
  const [saved, setSaved] = useState(amountText(goal?.saved));
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);

  function save(event: FormEvent) {
    event.preventDefault();
    const label = name.trim();
    if (kind !== "budget" && !label) return setError("Впиши название.");
    if (kind === "wallet") {
      const exists = [mainWallet, ...plan.wallets].some((item) =>
        item.id !== wallet?.id && item.name.toLocaleLowerCase("ru") === label.toLocaleLowerCase("ru"));
      if (exists || label.toLocaleLowerCase("ru") === "все кошельки") return setError("Выбери другое название для кошелька.");
      const next = { id: wallet?.id ?? newLedgerId(), name: label };
      return onSave({ ...plan, wallets: wallet
        ? plan.wallets.map((item) => item.id === wallet.id ? next : item)
        : [...plan.wallets, next] }, next.id);
    }
    const target = parseLedgerAmount(amount);
    if (!target) return setError("Укажи сумму больше нуля с точностью до копейки.");
    if (kind === "budget") {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return setError("Укажи месяц в формате ГГГГ-ММ.");
      return onSave({ ...plan, limits: { ...plan.limits, [month]: target } }, undefined, month);
    }
    const savedCents = parseLedgerAmount(saved.trim() || "0");
    if (savedCents === undefined) return setError("Проверь сумму накоплений. Укажи её в рублях с точностью до копейки.");
    const next = { id: goal?.id ?? newLedgerId(), name: label, target, saved: savedCents };
    onSave({ ...plan, goals: goal
      ? plan.goals.map((item) => item.id === goal.id ? next : item)
      : [...plan.goals, next] });
  }

  function remove() {
    if (goal) return onSave({ ...plan, goals: plan.goals.filter((item) => item.id !== goal.id) });
    if (wallet && editor.kind === "wallet" && !editor.hasEntries) {
      return onSave({ ...plan, wallets: plan.wallets.filter((item) => item.id !== wallet.id) }, "");
    }
    if (kind === "budget") {
      const limits = { ...plan.limits };
      delete limits[month];
      onSave({ ...plan, limits });
    }
  }

  const title = kind === "budget" ? "Бюджет на месяц" : kind === "goal" ? (goal ? "Моя цель" : "Новая цель")
    : wallet ? "Мой кошелёк" : "Новый кошелёк";
  const itemName = kind === "budget" ? "лимит" : kind === "goal" ? "цель" : "кошелёк";
  const canDelete = goal || (editor.kind === "wallet" && wallet && !editor.hasEntries) || plan.limits[month];

  return (
    <DialogSheet title={title} onClose={onClose} className="dialog-sheet--finance finance-plan-editor">
      {confirm ? <div className="finance-confirm" role="group" aria-label="Подтверждение удаления">
        <strong>Удалить {itemName} {month ? "за " + formatLedgerMonth(month) : "«" + (goal ?? wallet)?.name + "»"}?</strong>
        <div className="finance-actions">
          <button type="button" className="finance-danger" onClick={remove}>Удалить</button>
          <button type="button" className="finance-secondary" onClick={() => setConfirm(false)}>Оставить</button>
        </div>
      </div> : <form className="ledger-form" noValidate onSubmit={save} onChange={() => setError("")}>
        {kind === "budget" ? <>
          <p className="finance-muted">Общий лимит расходов по всем кошелькам. Для каждого месяца можно задать свою сумму.</p>
          <label className="finance-field">Месяц
            <input type="month" value={month} placeholder="ГГГГ-ММ" required onChange={(event) => {
              setMonth(event.target.value);
              setAmount(amountText(plan.limits[event.target.value]));
            }} />
          </label>
        </> : <label className="finance-field">Название
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} autoComplete="off"
            placeholder={kind === "goal" ? "Например, путешествие" : "Например, наличные"} required />
        </label>}
        {kind !== "wallet" && <label className="finance-field">{kind === "goal" ? "Сумма цели, ₽" : "Лимит расходов, ₽"}
          <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" maxLength={18} placeholder="0,00" required />
        </label>}
        {kind === "goal" && <>
          <label className="finance-field">Уже накоплено, ₽
            <input value={saved} onChange={(event) => setSaved(event.target.value)} inputMode="decimal" maxLength={18} placeholder="0,00" />
          </label>
          <p className="finance-muted">Обновляй сумму накоплений вручную. Баланс кошельков останется прежним.</p>
        </>}
        {editor.kind === "wallet" && <p className="finance-muted">{editor.hasEntries
          ? "Чтобы удалить кошелёк, сначала выбери другой кошелёк в его записях."
          : "Виртуальный кошелёк группирует записи. Выбирай его при добавлении дохода или расхода."}</p>}
        {error && <p className="finance-error" role="alert">{error}</p>}
        <div className="finance-actions">
          <button type="submit" className="primary-button">Сохранить</button>
          {Boolean(canDelete) && <button type="button" className="finance-delete" onClick={() => setConfirm(true)}>
            Удалить {itemName}
          </button>}
        </div>
      </form>}
    </DialogSheet>
  );
}
