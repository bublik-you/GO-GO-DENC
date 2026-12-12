import { useEffect, useRef, useState } from "react";
import { ChartNoAxesCombined, FileSpreadsheet, LockKeyhole } from "lucide-react";
import { sortLedger, type LedgerEntry } from "../../data/ledger";
import { readLedgerFile, type ImportedTable } from "../../data/ledgerImport";
import { DialogSheet } from "../DialogSheet";
import { FinancialReport } from "./FinancialReport";
import { LedgerForm } from "./LedgerForm";
import { LedgerList, LedgerPeriod } from "./LedgerViews";

const sources = { ledger: "Мои операции", manual: "Вручную", file: "Из файла" } as const;
type Source = keyof typeof sources;
type ImportState = { name: string; loading?: boolean; tables?: ImportedTable[]; error?: string };
const template = "\uFEFFДата;Тип;Сумма;Категория;Описание\r\n2026-11-18;Доход;15000;Работа;Подработка\r\n2026-11-20;Расход;1200,50;Продукты;Продукты на неделю\r\n";

export function FinancialAnalysisDialog({ entries, initialPeriod, onClose }: {
  entries: LedgerEntry[]; initialPeriod?: string; onClose: () => void;
}) {
  const [source, setSource] = useState<Source>(entries.length ? "ledger" : "manual");
  const [period, setPeriod] = useState(initialPeriod ?? "");
  const [manual, setManual] = useState<LedgerEntry[]>([]);
  const [editing, setEditing] = useState<LedgerEntry>();
  const [file, setFile] = useState<ImportState>();
  const [sheet, setSheet] = useState(0);
  const [report, setReport] = useState<{ entries: LedgerEntry[]; revision: number }>();
  const request = useRef(0);
  const reportRevision = useRef(0);
  const reportRef = useRef<HTMLElement>(null);
  const table = file?.tables?.[sheet];
  const available = source === "ledger" ? entries : source === "manual" ? manual : table?.entries ?? [];
  const month = available.some(({ date }) => date.startsWith(period)) ? period : "";
  const selected = month ? available.filter(({ date }) => date.startsWith(month)) : available;

  useEffect(() => () => { request.current++; }, []);
  useEffect(() => {
    if (!report || !reportRef.current) return;
    reportRef.current.focus({ preventScroll: true });
    reportRef.current.scrollIntoView({ block: "start" });
  }, [report]);

  function chooseSource(next: Source) {
    if (source === next) return;
    setSource(next);
    setPeriod("");
    setReport(undefined);
  }

  async function importFile(upload: File) {
    const current = ++request.current;
    setFile({ name: upload.name, loading: true });
    setSheet(0);
    setPeriod("");
    setReport(undefined);
    try {
      const tables = await readLedgerFile(upload);
      if (request.current !== current) return;
      const firstWithEntries = tables.findIndex((table) => table.entries.length > 0);
      setSheet(Math.max(firstWithEntries, 0));
      setFile({ name: upload.name, tables });
    } catch (reason) {
      if (request.current !== current) return;
      setFile({ name: upload.name, error: reason instanceof Error ? reason.message : "Не удалось открыть таблицу." });
    }
  }

  function saveEntry(entry: LedgerEntry) {
    setManual((existing) => sortLedger([entry, ...existing.filter(({ id }) => id !== entry.id)]));
    setEditing(undefined);
    setReport(undefined);
    return true;
  }

  function removeEntry(id: string) {
    setManual((existing) => existing.filter((entry) => entry.id !== id));
    setEditing(undefined);
    setReport(undefined);
    return true;
  }

  return (
    <DialogSheet title="Анализ WIND" className="dialog-sheet--finance" onClose={onClose}>
      <div className="finance-analysis">
        <div className="finance-switch finance-source-switch" role="group" aria-label="Источник данных для анализа">
          {(Object.keys(sources) as Source[]).map((key) => (
            <button type="button" key={key} aria-pressed={source === key} onClick={() => chooseSource(key)}>{sources[key]}</button>
          ))}
        </div>
        <p className="finance-privacy"><LockKeyhole size={15} aria-hidden="true" /> Анализ выполняется в браузере.</p>
        {source === "ledger" && (
          <p className="finance-muted">{entries.length
            ? "WIND возьмёт записи из твоего бюджета за выбранный период."
            : "Личных операций в бюджете пока нет. Введи суммы вручную или выбери файл."}</p>
        )}
        {source === "manual" && (
          <div className="finance-source-card">
            <h3>{editing ? "Редактировать строку" : "Ввести операцию для анализа"}</h3>
            <LedgerForm key={editing?.id ?? "new"} entry={editing} submitLabel={editing ? "Сохранить строку" : "Добавить в анализ"}
              onSave={saveEntry} onDelete={editing ? removeEntry : undefined} onCancel={editing ? () => setEditing(undefined) : undefined} />
            {manual.length > 0 && <>
              <p className="finance-muted" role="status">В анализе операций {manual.length}</p>
              <div className="finance-preview"><LedgerList entries={manual} onEdit={setEditing} /></div>
            </>}
          </div>
        )}
        {source === "file" && (
          <div className="finance-source-card">
            <label className="finance-field finance-file">
              <span><FileSpreadsheet size={19} aria-hidden="true" /> Выбрать выписку или таблицу</span>
              <input type="file" accept=".csv,.tsv,.xlsx" onChange={(event) => {
                const upload = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (upload) void importFile(upload);
              }} />
            </label>
            <p className="finance-muted">CSV, TSV или XLSX до 5 МБ. Укажи дату, сумму в рублях и тип «Доход» или «Расход». Если тип пуст, минус обозначает расход, плюс — доход.</p>
            <a className="finance-template" href={"data:text/csv;charset=utf-8," + encodeURIComponent(template)} download="wind-operations.csv">
              Скачать шаблон CSV
            </a>
            {file?.loading && <p className="finance-muted" role="status">Читаю таблицу…</p>}
            {file?.error && <p className="finance-error" role="alert">{file.error}</p>}
            {table && <>
              <p className="finance-file-name"><strong>{file?.name}</strong></p>
              {file?.tables && file.tables.length > 1 && <label className="finance-field">Лист для анализа
                <select value={sheet} onChange={(event) => {
                  setSheet(Number(event.target.value));
                  setPeriod("");
                  setReport(undefined);
                }}>
                  {file.tables.map(({ name }, index) => <option key={index} value={index}>{name}</option>)}
                </select>
              </label>}
              <p className="finance-muted" role="status">Распознано операций {table.entries.length}. Пропущено строк {table.issues.length}.</p>
              {table.entries.length > 0 && <LedgerList entries={table.entries.slice(0, 3)} />}
              {table.issues.length > 0 && <details className="finance-import-issues">
                <summary>Причины пропуска строк</summary>
                <ul>{table.issues.slice(0, 10).map(({ line, message }) => <li key={line}>Строка {line}. {message}</li>)}</ul>
                {table.issues.length > 10 && <p>Ещё строк с замечаниями {table.issues.length - 10}.</p>}
              </details>}
            </>}
          </div>
        )}
        <div className="finance-analysis-actions">
          <LedgerPeriod entries={available} value={month} onChange={(value) => { setPeriod(value); setReport(undefined); }} />
          <button type="button" className="primary-button" disabled={!selected.length || Boolean(source === "manual" && editing)}
            onClick={() => setReport({ entries: selected, revision: ++reportRevision.current })}>
            <ChartNoAxesCombined size={19} aria-hidden="true" /> Получить анализ
          </button>
        </div>
        {report && <FinancialReport key={report.revision} entries={report.entries} focusRef={reportRef} />}
      </div>
    </DialogSheet>
  );
}
