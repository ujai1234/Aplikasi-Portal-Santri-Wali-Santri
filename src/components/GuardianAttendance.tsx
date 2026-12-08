import { useEffect, useState } from 'react';
import { CalendarDays, ClipboardCheck, RefreshCw } from 'lucide-react';
import { apiJson } from '../lib/portal-session';

const statusStyle = {
  HADIR: { label: 'Hadir', tint: 'bg-emerald-50 text-emerald-800 border-emerald-200', fill: 'bg-emerald-500' },
  SAKIT: { label: 'Sakit', tint: 'bg-amber-50 text-amber-900 border-amber-200', fill: 'bg-amber-400' },
  IZIN: { label: 'Izin', tint: 'bg-sky-50 text-sky-800 border-sky-200', fill: 'bg-sky-500' },
  ALPA: { label: 'Alpa', tint: 'bg-rose-50 text-rose-800 border-rose-200', fill: 'bg-rose-500' },
  PERLU_KONFIRMASI: { label: 'Perlu konfirmasi', tint: 'bg-slate-100 text-slate-800 border-slate-200', fill: 'bg-slate-500' },
};
type Status = keyof typeof statusStyle;
type Record = {
  id: string;
  status: Status;
  journal: { date: string; topic: string };
  subject?: string | null;
  unit?: string | null;
  startTime?: string | null;
};
const statuses = ['HADIR', 'SAKIT', 'IZIN', 'ALPA'] as const;
const monthFormat = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
function toMonth() {
  const parts = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: '2-digit', timeZone: 'Asia/Jakarta' }).formatToParts();
  return parts.find(part => part.type === 'year')?.value + '-' + parts.find(part => part.type === 'month')?.value;
}
const monthPattern = /^20\d{2}-(0[1-9]|1[0-2])$/;
const atMidnight = (date: string) => new Date(`${date}T00:00:00+07:00`);

export function GuardianAttendance({ studentId }: { studentId: string }) {
  const [month, setMonth] = useState(toMonth);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; rows?: Record[] }>();
  const [expanded, setExpanded] = useState(false);
  const currentMonth = toMonth();
  const key = JSON.stringify([studentId, month, retry]);
  useEffect(() => {
    const controller = new AbortController();
    apiJson<Record[]>(`/api/students/${encodeURIComponent(studentId)}/attendances?month=${encodeURIComponent(month)}`,
      { signal: controller.signal })
      .then(data => {
        if (!Array.isArray(data)) throw new Error('Format kehadiran tidak valid');
        if (controller.signal.aborted) return;
        const rows = data
          .filter(row => row && row.journal?.date?.slice(0, 7) === month && /^\d{4}-\d{2}-\d{2}$/.test(row.journal.date)
            && Number.isFinite(atMidnight(row.journal.date).getTime()))
          .map(row => ({ ...row, status: Object.prototype.hasOwnProperty.call(statusStyle, row.status) ? row.status : 'PERLU_KONFIRMASI' as const }))
          .sort((a, b) => b.journal.date.localeCompare(a.journal.date) || (b.startTime || '').localeCompare(a.startTime || '') || a.id.localeCompare(b.id));
        setResult({ key, rows });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ key }); });
    return () => controller.abort();
  }, [studentId, month, key]);

  const current = result?.key === key ? result : undefined;
  const rows = current?.rows ?? [];
  const counts = statuses.map(status => rows.filter(row => row.status === status).length);
  const recorded = counts.reduce((total, count) => total + count, 0);
  const awaiting = rows.length - recorded;

  return (
    <section className="bqa-card overflow-hidden px-4 py-5 sm:p-6" aria-labelledby="guardian-attendance-title">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 id="guardian-attendance-title" className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ClipboardCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" /> Kehadiran Santri
          </h3>
          <p className="mt-1 text-xs text-slate-600">Berdasarkan status per sesi pelajaran dari Jurnal KBM HRIS.</p>
        </div>
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-semibold text-slate-700">
          <CalendarDays className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          <span>Pilih bulan</span>
          <input type="month" aria-label="Bulan kehadiran" className="max-w-[9rem] bg-transparent text-slate-900"
            min="2000-01" max={currentMonth} value={month}
            onChange={event => {
              const value = event.target.value;
              if (monthPattern.test(value) && value <= currentMonth) { setMonth(value); setExpanded(false); }
            }} />
        </label>
      </div>

      {!current ? <p className="py-5 text-sm text-slate-600" role="status">Memuat kehadiran…</p>
        : !current.rows ? <div role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Kehadiran tidak dapat dimuat.
          <button type="button" className="mt-2 flex items-center gap-1.5 font-semibold underline" onClick={() => setRetry(value => value + 1)}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Coba lagi
          </button>
        </div> : <>
          <div className="my-4 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-slate-900">{monthFormat.format(atMidnight(`${month}-01`))}</p>
            <p className="text-xs text-slate-600">{recorded ? <><strong className="text-emerald-800">{counts[0]} dari {recorded} sesi hadir ({Math.round(100 * counts[0] / recorded)}%)</strong> berdasarkan jurnal yang tercatat.</> : 'Belum ada status kehadiran yang dapat dihitung.'}</p>
          </div>
          {recorded > 0 && <>
            <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
              {statuses.map((status, index) => <div key={status} className={statusStyle[status].fill} style={{ width: `${counts[index] / recorded * 100}%` }} />)}
            </div>
            <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {statuses.map((status, index) => <div key={status} className={`rounded-xl border px-3 py-2 ${statusStyle[status].tint}`}>
                <dt className="text-xs font-semibold">{statusStyle[status].label}</dt>
                <dd className="text-lg font-bold">{counts[index]}</dd>
              </div>)}
            </dl>
          </>}
          {!!awaiting && <p className="mb-3 text-xs text-slate-600">{awaiting} sesi punya status yang perlu dikonfirmasi dan tidak masuk perhitungan.</p>}
          {rows.length === 0 ? <p className="rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-600">Belum ada presensi per santri yang tercatat pada bulan ini. Ini bukan berarti alpa.</p>
            : <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700">Riwayat sesi</p>
              <ul className="divide-y divide-slate-100">
                {rows.slice(0, expanded ? rows.length : 5).map(row => <li key={row.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-900">{row.subject || row.journal.topic || 'Pelajaran KBM'}</p>
                    <p className="text-xs text-slate-600">{dateFormat.format(atMidnight(row.journal.date))}{row.startTime ? ` · ${row.startTime} WIB` : ''}{row.unit ? ` · ${row.unit}` : ''}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2 py-1 text-[11px] font-semibold ${statusStyle[row.status].tint}`}>{statusStyle[row.status].label}</span>
                </li>)}
              </ul>
              {rows.length > 5 && <button type="button" className="text-xs font-semibold text-emerald-800 underline" aria-expanded={expanded}
                onClick={() => setExpanded(value => !value)}>{expanded ? 'Tampilkan lebih sedikit' : `Lihat semua ${rows.length} sesi`}</button>}
            </div>}
        </>}
    </section>
  );
}
