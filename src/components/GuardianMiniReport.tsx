import { useEffect, useState } from 'react';
import { BookOpen, CalendarDays, GraduationCap } from 'lucide-react';
import { apiJson, PortalApiError } from '../lib/portal-session';

type Assignment = {
  id?: string;
  title: string | null;
  deadline: string | null;
  subject?: string | null;
  className?: string | null;
  unit?: string | null;
};
type Grade = { id: string; score: number; feedback: string | null; assignment: Assignment | null };
type Result = { grades: Grade[]; hasMore?: boolean };
type Load = { key: string; result?: Result; error?: string };
const formatDate = (date: string | null | undefined) => {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Tanggal belum tercatat';
  const parsed = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== date) return 'Tanggal belum tercatat';
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed);
};
const getSubject = (row: Grade) => row.assignment?.subject?.trim() || 'Mata pelajaran belum tercatat';

export function GuardianMiniReport({ studentId }: { studentId: string }) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<Load>();
  const [selection, setSelection] = useState<{ student: string; subject: string }>();
  const key = JSON.stringify([studentId, version]);
  const current = state?.key === key ? state : undefined;
  const result = current?.result;
  const subject = selection?.student === studentId ? selection.subject : '';

  useEffect(() => {
    const controller = new AbortController();
    apiJson<Result>(`/api/students/${encodeURIComponent(studentId)}/academics`, { signal: controller.signal })
      .then(data => {
        if (!data || !Array.isArray(data.grades)) throw new Error('Format Rapor Mini tidak tersedia.');
        if (!controller.signal.aborted) setState({ key, result: {
          ...data, grades: data.grades.filter(row => row && Number.isInteger(row.score) && row.score >= 0 && row.score <= 100),
        } });
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        const status = error instanceof PortalApiError ? error.status : 0;
        setState({ key, error: status === 403 ? 'Akses ke rapor santri ini tidak tersedia.'
          : status === 401 ? 'Sesi berakhir. Silakan masuk kembali.'
          : 'Rapor Mini belum dapat dimuat. Coba lagi.' });
      });
    return () => controller.abort();
  }, [studentId, key]);

  const subjects = [...new Set(result?.grades.map(getSubject) ?? [])].sort((a, b) => a.localeCompare(b, 'id'));
  const activeSubject = subjects.includes(subject) ? subject : '';
  const grades = result?.grades.filter(row => !activeSubject || getSubject(row) === activeSubject) ?? [];

  return (
    <section className="bqa-card space-y-4 p-4 sm:p-6" aria-labelledby="guardian-mini-report">
      <header className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <GraduationCap className="h-5 w-5" aria-hidden />
        </div>
        <div>
          <h3 id="guardian-mini-report" className="font-bold text-slate-900">Rapor Mini</h3>
          <p className="text-sm text-slate-600">Nilai tugas dan evaluasi yang sudah dicatat guru di HRIS.</p>
        </div>
      </header>
      {!current ? <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Memuat Rapor Mini…</p>
        : current.error ? <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <p role="alert">{current.error}</p>
          <button type="button" onClick={() => setVersion(v => v + 1)} className="mt-2 font-semibold underline">Coba lagi</button>
        </div>
        : !result?.grades.length ? <p className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-600">Belum ada nilai yang tercatat. Nilai kosong tidak dihitung sebagai 0.</p>
        : <>
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl bg-slate-50 p-3">
            <p className="text-sm text-slate-700"><strong className="text-slate-900">{grades.length}</strong> penilaian tercatat</p>
            <label className="text-sm font-medium text-slate-700">Mata pelajaran
              <select value={activeSubject} onChange={e => setSelection({ student: studentId, subject: e.target.value })}
                className="ml-2 max-w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm focus:ring-2 focus:ring-emerald-600">
                <option value="">Semua</option>
                {subjects.map(value => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
          </div>
          {result.hasMore && <p className="text-xs text-slate-600">Menampilkan maksimal 200 penilaian terbaru.</p>}
          <ul className="space-y-2" aria-label="Nilai tercatat">
            {grades.map(row => (
              <li key={row.id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 sm:p-4">
                <div className="min-w-0 space-y-1">
                  <p className="flex items-start gap-1.5 text-xs font-semibold text-emerald-800">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span className="break-words">{[getSubject(row), row.assignment?.unit, row.assignment?.className].filter(Boolean).join(' · ')}</span>
                  </p>
                  <p className="break-words font-semibold text-slate-900">{row.assignment?.title || 'Penilaian sebelumnya'}</p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden /> {formatDate(row.assignment?.deadline)}
                  </p>
                  {row.feedback && <p className="whitespace-pre-wrap break-words text-sm text-slate-700">{row.feedback}</p>}
                </div>
                <div className="shrink-0 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-right text-emerald-900">
                  <span className="text-lg font-bold tabular-nums">{row.score}</span><span className="text-xs">/100</span>
                </div>
              </li>
            ))}
          </ul>
        </>}
    </section>
  );
}
