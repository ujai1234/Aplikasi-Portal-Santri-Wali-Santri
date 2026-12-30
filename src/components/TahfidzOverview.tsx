import { revealChart } from "./chart-motion";
import { useEffect, useId, useState } from 'react';
import { BookOpen, ClipboardList, RefreshCw, Trophy } from 'lucide-react';
import { apiJson, PortalApiError } from '../lib/portal-session';

type Evaluation = {
  id?: string;
  date: string;
  session: string;
  status: string;
  juzCompleted?: number | null;
  notes?: string | null;
  teacherName?: string | null;
};

type Week = { weekStart: string; evaluations: number; tasmi: number };
type Progress = {
  juzCompleted?: number | null;
  lastEvaluation?: Evaluation | null;
  lastTasmi?: { score: number | null; predicate: string | null; date?: string; type?: string } | null;
  weeklyTrend?: Week[];
  evaluations?: Evaluation[];
};

const dateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
const fullDateFormat = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
const numberFormat = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const formatDay = (value: string | undefined, short = false) => {
  if (!value || !/^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return (short ? dateFormat : fullDateFormat).format(date);
};
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const count = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

function validatedWeeks(input: unknown): Week[] {
  if (!Array.isArray(input) || input.length !== 4) return [];
  const rows = [...input];
  if (!rows.every(w => w && typeof w.weekStart === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.weekStart)
    && formatDay(w.weekStart) && count(w.evaluations) && count(w.tasmi))) return [];
  rows.sort((a, b) => a.weekStart.localeCompare(b.weekStart));
  return rows.every((row, i) => i === 0
    || Date.parse(row.weekStart) - Date.parse(rows[i - 1].weekStart) === 7 * 86_400_000) ? rows : [];
}

function ActivityTrend({ weeks }: { weeks: Week[] }) {
  const title = useId();
  const [selected, select] = useState(3);
  const max = Math.max(0, ...weeks.flatMap(week => [week.evaluations, week.tasmi]));
  const step = Math.max(1, Math.ceil(max / 3));
  const ceiling = step * 3;
  const series = [
    { key: 'evaluations', label: 'Evaluasi', color: '#08786e' },
    { key: 'tasmi', label: 'Tasmi’', color: '#bc7213', dashed: true },
  ] as const;
  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-5" aria-labelledby={title}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 id={title} className="font-bold text-slate-900">Aktivitas 4 pekan terakhir</h3>
          <p className="mt-1 text-xs text-slate-600">Pekan berjalan dapat belum lengkap.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-700">
          {series.map(s => <span key={s.key} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="block w-5 border-t-2" style={{ borderColor: s.color, borderStyle: 'dashed' in s ? 'dashed' : 'solid' }} />
            {s.label}
          </span>)}
        </div>
      </div>
      {max > 0 ? (
        <>
          <p className="mb-2 mt-4 text-xs font-semibold text-slate-700">Jumlah catatan</p>
          <div className="grid min-w-0 grid-cols-[auto,minmax(0,1fr)] gap-x-2">
            <div className="flex h-36 flex-col items-end justify-between text-[12px] leading-none tabular-nums text-slate-600" aria-hidden="true">
              {[ceiling, step * 2, step, 0].map(tick => <span key={tick}>{tick}</span>)}
            </div>
            <div className="relative mx-1 h-36 min-w-0">
              <div ref={revealChart} data-motion="line" key={JSON.stringify(weeks)} className="pointer-events-none absolute inset-y-1.5 inset-x-2">
                <svg role="img" aria-label="Grafik garis jumlah catatan evaluasi dan Tasmi’ per pekan" className="absolute inset-0 h-full w-full overflow-visible" viewBox="0 0 300 150" preserveAspectRatio="none">
                  {[0, 50, 100, 150].map(y => <path key={y} d={`M0 ${y}H300`} stroke="#e2e8f0" vectorEffect="non-scaling-stroke" />)}
                  {series.map(s => <path
                    key={s.key} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round"
                    strokeLinecap="round" strokeDasharray={'dashed' in s ? '5 5' : undefined} vectorEffect="non-scaling-stroke"
                    d={weeks.map((week, i) => {
                      const y = 150 - week[s.key] / ceiling * 150;
                      if (!i) return `M0 ${y}`;
                      const mid = i * 100 - 50;
                      return `C${mid} ${150 - weeks[i - 1][s.key] / ceiling * 150} ${mid} ${y} ${i * 100} ${y}`;
                    }).join(' ')}
                  />)}
                </svg>
                {series.map(s => weeks.map((week, index) => (
                  <span key={s.key + week.weekStart} aria-hidden="true" className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 bg-white"
                    style={{ left: `${index / 3 * 100}%`, top: `${100 - week[s.key] / ceiling * 100}%`, borderColor: s.color, borderStyle: 'dashed' in s ? 'dotted' : 'solid' }} />
                )))}
              </div>
            </div>
            <div />
            <div className="week-choices">
              {weeks.map((week, i) => <button key={week.weekStart} type="button"
                aria-pressed={selected === i} onClick={() => select(i)}>
                {formatDay(week.weekStart, true)}
              </button>)}
            </div>
          </div>
          <output className="block rounded-lg bg-emerald-50 p-3 text-center text-sm font-semibold text-emerald-950">
            Pekan {formatDay(weeks[selected].weekStart, true)} · {weeks[selected].evaluations} evaluasi · {weeks[selected].tasmi} Tasmi’
          </output>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Belum ada catatan aktivitas dalam periode ini.</p>
      )}
      <details className="mt-3 text-sm text-slate-700">
        <summary className="w-fit cursor-pointer font-semibold text-emerald-800">Lihat angka per pekan</summary>
        <table className="mt-2 w-full table-fixed text-left text-xs">
          <caption className="sr-only">Jumlah catatan evaluasi dan Tasmi’ per pekan</caption>
          <thead><tr className="border-b border-slate-200"><th scope="col" className="w-1/2 p-2">Pekan mulai (WIB)</th><th scope="col" className="p-2">Evaluasi</th><th scope="col" className="p-2">Tasmi’</th></tr></thead>
          <tbody>{weeks.map(week => <tr key={week.weekStart} className="border-b border-slate-100">
            <th scope="row" className="p-2 font-medium">{formatDay(week.weekStart)}</th><td className="p-2">{week.evaluations}</td><td className="p-2">{week.tasmi}</td>
          </tr>)}</tbody>
        </table>
      </details>
    </section>
  );
}

function EvaluationDetail({ evaluation }: { evaluation: Evaluation }) {
  return <article className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
    <header className="flex flex-wrap items-center justify-between gap-2 text-sm">
      <div className="font-semibold text-slate-800">{[formatDay(evaluation.date), evaluation.session && `Sesi ${evaluation.session}`].filter(Boolean).join(' · ') || 'Evaluasi'}</div>
      {evaluation.status && <span className="max-w-full break-words rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">{evaluation.status}</span>}
    </header>
    {evaluation.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{evaluation.notes}</p>}
    {evaluation.teacherName && <p className="mt-2 break-words text-xs text-slate-600">Disimak oleh {evaluation.teacherName}</p>}
  </article>;
}

type OverviewState = { key: string; progress?: Progress; history?: Evaluation[]; progressError?: unknown; historyError?: unknown };

function errorMessage(error: unknown) {
  const status = error instanceof PortalApiError ? error.status : 0;
  if (status === 409 || status === 404) return 'NIS santri belum cocok atau belum terdaftar di aplikasi Tahfidz. Hubungi TU untuk memeriksa data.';
  if (status === 401) return 'Sesi berakhir. Masuk kembali untuk melihat data Tahfidz.';
  if (status === 403) return 'Akun ini tidak memiliki akses ke data Tahfidz santri ini.';
  return 'Data dari aplikasi Tahfidz belum bisa dimuat. Coba lagi.';
}

export function TahfidzOverview({ studentId }: { studentId: string }) {
  const title = useId();
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<OverviewState>();
  const key = JSON.stringify([studentId, version]);

  useEffect(() => {
    const controller = new AbortController();
    const id = encodeURIComponent(studentId);
    const options = { signal: controller.signal };
    const load = async () => {
      let progress: Progress;
      try {
        const result = await apiJson<{ data: Progress }>(`/api/tahfidz/student-progress/${id}`, options);
        if (!result?.data || typeof result.data !== 'object' || Array.isArray(result.data)) throw new Error('Invalid progress response');
        progress = result.data;
      } catch (progressError) {
        if (!controller.signal.aborted) setState({ key, progressError });
        return;
      }
      if (controller.signal.aborted) return;
      if (Array.isArray(progress.evaluations)) {
        setState({ key, progress, history: progress.evaluations });
        return;
      }
      try {
        const result = await apiJson<{ data: Evaluation[] }>(`/api/tahfidz/evaluations/${id}`, options);
        if (!Array.isArray(result?.data)) throw new Error('Invalid history response');
        if (!controller.signal.aborted) setState({ key, progress, history: result.data });
      } catch (historyError) {
        if (!controller.signal.aborted) setState({ key, progress, historyError });
      }
    };
    void load();
    return () => controller.abort();
  }, [key, studentId]);

  const current = state?.key === key ? state : undefined;
  const progress = current?.progress;
  const weeks = validatedWeeks(progress?.weeklyTrend);
  const juz = isNumber(progress?.juzCompleted) && progress.juzCompleted >= 0 && progress.juzCompleted <= 30 ? progress.juzCompleted : null;
  const score = isNumber(progress?.lastTasmi?.score) ? numberFormat.format(progress.lastTasmi.score) : null;
  const selected = current?.history ?? [];
  const latest = progress?.lastEvaluation;
  const retry = () => setVersion(value => value + 1);

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6" aria-labelledby={title}>
      <header className="mb-4">
        <h2 id={title} className="text-lg font-bold tracking-tight text-slate-900">Perkembangan Tahfidz</h2>
        <p className="mt-1 text-sm text-slate-600">Hafalan, evaluasi, dan hasil Tasmi’ santri.</p>
      </header>
      {!current ? <p role="status" className="flex items-center gap-2 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">
        <RefreshCw aria-hidden="true" className="size-4 motion-safe:animate-spin" /> Memuat data Tahfidz…
      </p> : (
        <div className="space-y-4">
          {Boolean(current.progressError) && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p>{errorMessage(current.progressError)}</p>
            <button className="mt-2 font-bold underline underline-offset-2" type="button" onClick={retry}>Muat ulang Tahfidz</button>
          </div>}
          {progress && (
            <>
              <dl className="grid min-w-0 gap-3 sm:grid-cols-3">
                <div className="min-w-0 rounded-xl border border-slate-200 border-l-4 border-l-emerald-600 p-3.5">
                  <dt className="flex items-center gap-2 text-sm font-semibold text-slate-700"><BookOpen className="size-4 text-emerald-700" aria-hidden="true" /> Capaian hafalan</dt>
                  <dd className="mt-2 break-words text-lg font-bold text-slate-900">{juz === null ? 'Belum tercatat' : `${numberFormat.format(juz)} / 30 juz`}
                    {juz !== null && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Capaian hafalan dari 30 juz" aria-valuenow={juz} aria-valuemin={0} aria-valuemax={30}>
                      <div ref={revealChart} data-motion="bar" key={juz} className="h-full rounded-full bg-emerald-600" style={{ width: `${juz / 30 * 100}%` }} />
                    </div>}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-200 border-l-4 border-l-blue-600 p-3.5">
                  <dt className="flex items-center gap-2 text-sm font-semibold text-slate-700"><ClipboardList className="size-4 text-emerald-700" aria-hidden="true" /> Evaluasi terakhir</dt>
                  <dd className="mt-2 break-words text-lg font-bold text-slate-900">{latest?.status || 'Belum tercatat'}
                    {latest && <p className="mt-1 break-words text-xs font-normal text-slate-600">{[formatDay(latest.date), latest.session].filter(Boolean).join(' · ')}</p>}
                  </dd>
                </div>
                <div className="min-w-0 rounded-xl border border-slate-200 border-l-4 border-l-amber-600 p-3.5">
                  <dt className="flex items-center gap-2 text-sm font-semibold text-slate-700"><Trophy className="size-4 text-amber-700" aria-hidden="true" /> Tasmi’ terakhir</dt>
                  <dd className="mt-2 break-words text-lg font-bold text-slate-900">{[score, progress.lastTasmi?.predicate].filter(Boolean).join(' · ') || 'Belum tercatat'}
                    {progress.lastTasmi && <p className="mt-1 break-words text-xs font-normal text-slate-600">{[formatDay(progress.lastTasmi.date), progress.lastTasmi.type].filter(Boolean).join(' · ')}</p>}
                  </dd>
                </div>
              </dl>
              {weeks.length > 0 ? <ActivityTrend weeks={weeks} /> : <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">Rekap aktivitas 4 pekan belum tersedia.</p>}
              {latest && (latest.notes || latest.teacherName) && <div>
                <h3 className="mb-2 text-sm font-bold text-slate-800">Catatan evaluasi terakhir</h3>
                <EvaluationDetail evaluation={latest} />
              </div>}
            </>
          )}
          {Boolean(current.historyError) && !current.progressError && <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Riwayat evaluasi gagal dimuat. <button type="button" onClick={retry} className="font-bold underline">Coba lagi</button>
          </div>}
          {current.history && (selected.length > 0 ? <details className="rounded-xl border border-slate-200 p-3.5">
            <summary className="w-fit cursor-pointer text-sm font-semibold text-emerald-800">Riwayat evaluasi ({selected.length})</summary>
            <div className="mt-3 space-y-2">{selected.map((item, index) => <EvaluationDetail key={item.id || index} evaluation={item} />)}</div>
          </details> : !current.progressError && <p className="text-sm text-slate-600">Belum ada riwayat evaluasi.</p>)}
        </div>
      )}
    </section>
  );
}
