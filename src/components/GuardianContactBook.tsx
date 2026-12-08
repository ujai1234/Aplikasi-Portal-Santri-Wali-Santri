import { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { apiJson, PortalApiError } from '../lib/portal-session';

const labels = { KEDISIPLINAN: 'Kedisiplinan', PRESTASI: 'Prestasi', AKADEMIK: 'Akademik' } as const;
const badge = { KEDISIPLINAN: 'bg-amber-50 text-amber-800', PRESTASI: 'bg-emerald-50 text-emerald-800', AKADEMIK: 'bg-sky-50 text-sky-800' } as const;
type Category = keyof typeof labels;
type Note = { id: string; type: string; note: string; createdAt: string | null };
type Result = { key: string; data?: Note[]; hasMore?: boolean; error?: string };

const timeLabel = (value: string | null) => {
  const date = value ? new Date(value) : null;
  return date && Number.isFinite(date.valueOf())
    ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'Asia/Jakarta' }).format(date)
    : 'Tanggal tidak tercatat';
};

export function GuardianContactBook({ studentId }: { studentId: string }) {
  // A new selection starts a fresh view; do not reuse a sibling’s page or notes.
  return <ContactBook key={studentId} studentId={studentId} />;
}

function ContactBook({ studentId }: { studentId: string }) {
  const [category, setCategory] = useState<Category | ''>('');
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = `${studentId}:${category}:${page}:${refresh}`;
  const current = result?.key === key ? result : undefined;
  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page) });
    if (category) query.set('type', category);
    apiJson<{ data: Note[]; hasMore?: boolean }>(`/api/students/${encodeURIComponent(studentId)}/notes?${query}`, { signal: controller.signal })
      .then(response => {
        if (!Array.isArray(response?.data)) throw new Error('Invalid response');
        if (!controller.signal.aborted) setResult({ key, data: response.data, hasMore: response.hasMore });
      })
      .catch(error => {
        if (controller.signal.aborted) return;
        const denied = error instanceof PortalApiError && [401, 403].includes(error.status);
        setResult({ key, error: denied
          ? 'Akses ke Buku Penghubung tidak tersedia. Periksa kembali akun atau hubungan santri.'
          : 'Buku Penghubung belum dapat dimuat. Silakan coba lagi.' });
      });
    return () => controller.abort();
  }, [category, key, page, studentId]);

  return <section aria-label="Buku Penghubung" className="bqa-card min-w-0 p-4 sm:p-6">
    <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-emerald-50 p-2 text-emerald-700"><BookOpen aria-hidden className="h-5 w-5" /></span>
        <div>
          <h3 className="font-bold text-slate-900">Buku Penghubung</h3>
          <p className="mt-0.5 text-xs text-slate-600">Catatan guru yang diterbitkan untuk wali.</p>
        </div>
      </div>
      <button type="button" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50" onClick={() => setRefresh(v => v + 1)} disabled={!current}>
        <RefreshCw aria-hidden className="h-3.5 w-3.5" /> Perbarui
      </button>
    </header>
    <label className="mb-4 flex max-w-xs flex-col gap-1 text-xs font-semibold text-slate-700">
      Kategori
      <select value={category} onChange={event => { setCategory(event.target.value as Category | ''); setPage(1); }}
        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800">
        <option value="">Semua kategori</option>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {!current ? <p role="status" className="rounded-xl bg-slate-50 p-4 text-sm text-slate-600">Memuat catatan guru…</p> :
      current.error ? <p role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{current.error}</p> :
      !current.data?.length ? <p className="rounded-xl border border-dashed border-slate-200 p-4 text-sm text-slate-600">
        {category ? 'Belum ada catatan pada kategori ini.' : 'Belum ada catatan yang diterbitkan untuk wali.'}
      </p> :
      <ul className="space-y-3">
        {current.data.map(item => {
          const type = item.type as Category;
          return <li key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${badge[type] || 'bg-white text-slate-700'}`}>
                {labels[type] || 'Catatan'}
              </span>
              <time dateTime={item.createdAt ?? undefined} className="text-xs text-slate-600">{timeLabel(item.createdAt)}</time>
            </div>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">{item.note}</p>
          </li>;
        })}
      </ul>}
    {current && !current.error && (page > 1 || current.hasMore) &&
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 font-semibold disabled:opacity-40"><ChevronLeft aria-hidden className="h-4 w-4" /> Sebelumnya</button>
        <span>Halaman {page}</span>
        <button type="button" disabled={!current.hasMore} onClick={() => setPage(value => value + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 font-semibold disabled:opacity-40">Berikutnya <ChevronRight aria-hidden className="h-4 w-4" /></button>
      </div>}
  </section>;
}
