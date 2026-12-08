import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ClipboardCheck, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { apiJson } from '../lib/portal-session';

const statuses = [
  { key: 'HADIR', label: 'Hadir', style: 'bg-emerald-50 text-emerald-800' },
  { key: 'SAKIT', label: 'Sakit', style: 'bg-amber-50 text-amber-900' },
  { key: 'IZIN', label: 'Izin', style: 'bg-sky-50 text-sky-800' },
  { key: 'ALPA', label: 'Alpa', style: 'bg-rose-50 text-rose-800' },
] as const;
const statusStyle = Object.fromEntries([
  ...statuses.map(({ key, label, style }) => [key, { label, style }]),
  ['PERLU_KONFIRMASI', { label: 'Perlu cek', style: 'bg-slate-100 text-slate-700' }],
]);
const unitNames = { SMP: 'SMP', MA: 'MA', PESANTREN: 'Pesantren' } as const;
type Unit = keyof typeof unitNames;
type Row = {
  id: string;
  status: string;
  journal: { date: string };
  subject?: string | null;
  unit?: Unit | null;
  startTime?: string | null;
};
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const monthName = new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'Asia/Jakarta' });
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
const atMidnight = (date: string) => new Date(`${date}T00:00:00+07:00`);
const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;
const selectStyle = 'min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700';
const buttonStyle = 'inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-700 disabled:opacity-40';
const PAGE_SIZE = 4;

function toMonth() {
  const parts = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Jakarta' }).formatToParts();
  return parts.find(part => part.type === 'year')!.value + '-' + parts.find(part => part.type === 'month')!.value;
}

export function GuardianAttendance({ studentId }: { studentId: string }) {
  const [month, setMonth] = useState(toMonth);
  const [unit, setUnit] = useState<Unit | ''>('');
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; rows?: Row[] }>();
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState(false);
  const filterButton = useRef<HTMLButtonElement>(null);
  const [showReview, setShowReview] = useState(false);
  const [year, monthNum] = month.split('-').map(Number);
  const [currentYear, currentMonth] = toMonth().split('-').map(Number);
  const key = JSON.stringify([studentId, month, retry]);

  useEffect(() => {
    const controller = new AbortController();
    apiJson<{ month: string; rows: Row[] }>(`/api/students/${encodeURIComponent(studentId)}/attendances?month=${encodeURIComponent(month)}&format=reviewed`, { signal: controller.signal })
      .then(data => {
        if (data?.month !== month || !Array.isArray(data.rows)) throw new Error('Format kehadiran tidak valid');
        if (controller.signal.aborted) return;
        const rows = data.rows
          .filter(row => row && typeof row.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.journal?.date) && row.journal.date.startsWith(month))
          .map(row => ({ ...row, status: Object.hasOwn(statusStyle, row.status) ? row.status : 'PERLU_KONFIRMASI' }))
          .sort((a, b) => b.journal.date.localeCompare(a.journal.date) || (b.startTime || '').localeCompare(a.startTime || '') || a.id.localeCompare(b.id));
        setResult({ key, rows });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ key }); });
    return () => controller.abort();
  }, [studentId, month, key]);

  const current = result?.key === key ? result : undefined;
  const rows = (current?.rows ?? []).filter(row => !unit || row.unit === unit);
  const review = rows.filter(row => row.status === 'PERLU_KONFIRMASI').length;
  const confirmed = rows.length - review;
  const history = rows.filter(row => (row.status === 'PERLU_KONFIRMASI') === showReview);
  const pages = Math.ceil(history.length / PAGE_SIZE);
  const period = monthFormat.format(atMidnight(`${month}-01`));
  function changeMonth(value: string) {
    setMonth(value);
    setShowReview(false);
    setPage(0);
  }

  return (
    <section className="bqa-card relative min-w-0 px-4 py-5 sm:p-6" aria-labelledby="guardian-attendance-title"
      onKeyDown={event => {
        if (filter && event.key === 'Escape') { setFilter(false); filterButton.current?.focus(); }
      }}>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id="guardian-attendance-title" className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" /> Kehadiran Santri
          </h3>
          <p className="mt-1 text-xs text-slate-600">Per sesi pelajaran, bukan per hari.</p>
        </div>
        <button type="button" ref={filterButton} className={`${buttonStyle} shrink-0`} aria-expanded={filter} aria-controls="attendance-filter" onClick={() => setFilter(value => !value)}>
          <SlidersHorizontal className="size-3.5" aria-hidden="true" /> Filter
        </button>
      </header>

      <div id="attendance-filter" role="group" aria-label="Filter periode kehadiran" className={`absolute inset-x-4 top-16 z-20 min-w-0 grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-lg sm:left-auto sm:right-6 sm:w-[17rem] ${filter ? 'grid' : 'hidden'}`}>
        <label className="min-w-0 text-xs font-semibold text-slate-700">Bulan
          <select aria-label="Bulan kehadiran" className={`mt-1 ${selectStyle}`} value={monthNum} onChange={event => changeMonth(monthKey(year, Number(event.target.value)))}>
            {Array.from({ length: year === currentYear ? currentMonth : 12 }, (_, i) => i + 1).map(value =>
              <option key={value} value={value}>{monthName.format(atMidnight(`${monthKey(year, value)}-01`))}</option>)}
          </select>
        </label>
        <label className="min-w-0 text-xs font-semibold text-slate-700">Tahun
          <select aria-label="Tahun kehadiran" className={`mt-1 ${selectStyle}`} value={year} onChange={event => {
            const selected = Number(event.target.value);
            changeMonth(monthKey(selected, selected === currentYear ? Math.min(monthNum, currentMonth) : monthNum));
          }}>
            {Array.from({ length: currentYear - 1999 }, (_, index) => currentYear - index).map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="col-span-2 min-w-0 text-xs font-semibold text-slate-700">Unit
          <select aria-label="Unit kehadiran" className={`mt-1 ${selectStyle}`} value={unit} onChange={event => {
            setUnit(event.target.value as Unit | ''); setPage(0); setShowReview(false);
          }}>
            <option value="">Semua unit</option>
            {Object.entries(unitNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <button type="button" className={`${buttonStyle} col-span-2 justify-self-end`} onClick={() => {
          setFilter(false); filterButton.current?.focus();
        }}>Selesai</button>
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
        <CalendarDays className="size-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
        <strong>{period}</strong> <span>· {unit ? unitNames[unit] : 'Semua unit'}</span>
      </p>

      {!current ? <p className="py-5 text-sm text-slate-600" role="status">Memuat kehadiran…</p>
        : !current.rows ? <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Kehadiran tidak dapat dimuat.
          <button type="button" className="mt-2 flex items-center gap-1.5 font-semibold underline" onClick={() => setRetry(value => value + 1)}>
            <RefreshCw className="size-3.5" aria-hidden="true" /> Coba lagi
          </button>
        </div> : <>
          {confirmed > 0 ? <>
            <p className="mb-2 mt-4 text-xs text-slate-600" aria-live="polite"><strong className="text-slate-800">{confirmed} sesi tercatat</strong> · Jurnal KBM HRIS</p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {statuses.map(({ key: code, label, style }) => <div key={code} className={`min-w-0 rounded-lg px-2.5 py-2 ${style}`}>
                <dt className="text-xs font-semibold">{label}</dt>
                <dd className="text-xl font-bold tabular-nums">{rows.filter(row => row.status === code).length}</dd>
              </div>)}
            </dl>
          </> : <p className="mt-3 text-sm text-slate-600">Belum ada status yang bisa dihitung untuk pilihan ini.</p>}
          <p className="mt-3 text-xs text-slate-600">Sesi tanpa catatan per santri tidak dihitung dan bukan berarti alpa.</p>
          {!!review && (
            <button type="button" aria-pressed={showReview} className="mt-3 text-left text-xs font-semibold text-slate-800 underline" onClick={() => {
              setShowReview(value => !value); setPage(0);
            }}>{showReview ? 'Kembali ke sesi tercatat' : `${review} entri perlu diperiksa · Lihat`}</button>
          )}
          {showReview && <p className="mt-2 text-xs text-slate-600">Catatan lama yang belum diverifikasi atau sesi yang datanya tidak konsisten tidak masuk ringkasan.</p>}
          {!!history.length && <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-bold text-slate-700">{showReview ? 'Entri perlu diperiksa' : 'Riwayat sesi'}</p>
            <ul className="divide-y divide-slate-100">
              {history.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map(row => {
                const style = statusStyle[row.status];
                return <li key={row.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-900">{row.subject || 'Pelajaran KBM'}</p>
                    <p className="text-xs text-slate-600">{dateFormat.format(atMidnight(row.journal.date))}{row.startTime ? ` · ${row.startTime} WIB` : ''}{row.unit && unitNames[row.unit] ? ` · ${unitNames[row.unit]}` : ''}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold ${style.style}`}>{style.label}</span>
                </li>;
              })}
            </ul>
            {pages > 1 && <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <button type="button" className={buttonStyle} aria-label="Halaman riwayat sebelumnya" disabled={page === 0} onClick={() => setPage(value => value - 1)}><ChevronLeft className="size-4" aria-hidden="true" /></button>
              <span className="text-xs text-slate-600" aria-live="polite">Halaman {page + 1} dari {pages}</span>
              <button type="button" className={buttonStyle} aria-label="Halaman riwayat berikutnya" disabled={page + 1 >= pages} onClick={() => setPage(value => value + 1)}><ChevronRight className="size-4" aria-hidden="true" /></button>
            </div>}
          </div>}
        </>}
    </section>
  );
}
