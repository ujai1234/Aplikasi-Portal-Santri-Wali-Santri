import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, UploadCloud } from 'lucide-react';
import { apiJson, PortalApiError } from '../lib/portal-session';
import { compressImage } from '../utils/imageUtils';

const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxFileBytes = 5 * 1024 * 1024;
const maxReceiptLength = 1_800_000;

type Bill = { id: string; studentId: string; amount: number; billingMonth: string; status: string };
type BillState =
  | { kind: 'loading' }
  | { kind: 'ready'; bills: Bill[] }
  | { kind: 'error'; sessionExpired: boolean };

async function prepareReceipt(file: File) {
  const result = await compressImage(file, 1600, 1600, 0.82);
  if (result.length > maxReceiptLength || !result.startsWith('data:image/jpeg;base64,')) {
    throw new Error('Receipt could not be converted within the upload limit');
  }
  return result;
}

function canSubmitPayment(status: string) {
  return status === 'BELUM_LUNAS' || status === 'BELUM_BAYAR';
}

function statusLabel(status: string) {
  if (status === 'LUNAS') return 'Lunas';
  if (status === 'MENUNGGU_VERIFIKASI') return 'Menunggu verifikasi';
  if (canSubmitPayment(status)) return 'Belum bayar';
  return 'Status belum dikenal';
}

export function FinanceWidget({ studentId }: { studentId: string }) {
  const [loadVersion, setLoadVersion] = useState(0);
  const [state, setState] = useState<BillState>({ kind: 'loading' });
  const [feedback, setFeedback] = useState<{ success: boolean; text: string }>();
  const [submitting, setSubmitting] = useState(false);
  const uploadInput = useRef<HTMLInputElement>(null);
  const selectedBill = useRef<Bill | null>(null);
  const mutation = useRef<AbortController | null>(null);

  useEffect(() => () => mutation.current?.abort(), []);
  useEffect(() => {
    const request = new AbortController();
    apiJson<{ data: Bill[] }>('/api/payments', { signal: request.signal })
      .then(({ data }) => {
        if (!Array.isArray(data)) throw new PortalApiError(502);
        if (request.signal.aborted) return;
        const bills = data.filter(bill => bill?.studentId === studentId);
        if (bills.some(bill => typeof bill.id !== 'string' || !Number.isFinite(bill.amount)
          || typeof bill.billingMonth !== 'string' || typeof bill.status !== 'string')) throw new PortalApiError(502);
        setState({ kind: 'ready', bills });
      })
      .catch(error => {
        if (!request.signal.aborted) setState({
          kind: 'error',
          sessionExpired: error instanceof PortalApiError && error.status === 401,
        });
      });
    return () => request.abort();
  }, [studentId, loadVersion]);

  function reloadBills() {
    setState({ kind: 'loading' });
    setLoadVersion(version => version + 1);
  }

  async function submitPayment(bill: Bill, file?: File) {
    if (mutation.current || bill.studentId !== studentId || !canSubmitPayment(bill.status)) return;
    if (file && (!allowedTypes.includes(file.type) || file.size === 0 || file.size > maxFileBytes)) {
      setFeedback({ success: false, text: 'Pilih gambar JPG, PNG, atau WebP maksimal 5 MB.' });
      return;
    }
    const request = new AbortController();
    mutation.current = request;
    setSubmitting(true);
    setFeedback(undefined);
    let sent = false;
    try {
      const receiptUrl = file ? await prepareReceipt(file) : 'BAYAR_CASH';
      if (request.signal.aborted) return;
      sent = true;
      await apiJson<unknown>(`/api/students/${encodeURIComponent(studentId)}/payments/${encodeURIComponent(bill.id)}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiptUrl }),
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      setFeedback({ success: true, text: file
        ? 'Bukti transfer diterima. TU masih harus memverifikasi.'
        : 'Pengajuan pembayaran tunai diterima. TU masih harus memverifikasi.' });
      reloadBills();
    } catch (error) {
      if (request.signal.aborted) return;
      const expired = error instanceof PortalApiError && error.status === 401;
      setFeedback({ success: false, text: expired
        ? 'Sesi berakhir. Masuk kembali untuk melihat status tagihan.'
        : sent ? 'Pengajuan belum terkonfirmasi. Periksa status tagihan sebelum mengirim lagi.'
          : 'Gambar tidak dapat diproses. Coba gunakan gambar yang lebih kecil.' });
      if (sent) reloadBills();
    } finally {
      if (mutation.current === request) mutation.current = null;
      if (!request.signal.aborted) setSubmitting(false);
    }
  }

  function chooseReceipt(bill: Bill) {
    if (mutation.current) return;
    selectedBill.current = bill;
    uploadInput.current?.click();
  }

  return <section className="bqa-card p-6" aria-labelledby="finance-title">
    <div className="mb-5 border-b border-slate-100 pb-3">
      <h3 id="finance-title" className="text-base font-bold tracking-tight text-slate-900">Informasi Keuangan</h3>
      <p className="mt-0.5 text-xs font-medium text-slate-500">Tagihan SPP &amp; Syahriah Bulanan</p>
    </div>
    <input ref={uploadInput} hidden type="file" accept={allowedTypes.join(',')} aria-label="Bukti transfer"
      onChange={event => {
        const file = event.currentTarget.files?.[0];
        const bill = selectedBill.current;
        selectedBill.current = null;
        event.currentTarget.value = '';
        if (file && bill) void submitPayment(bill, file);
      }} />
    {feedback && <p role={feedback.success ? 'status' : 'alert'} className={feedback.success ? 'mb-3 text-sm text-emerald-800' : 'mb-3 text-sm text-red-800'}>{feedback.text}</p>}
    {state.kind === 'loading' ? <p role="status" className="text-sm text-slate-600">Memuat data keuangan…</p>
      : state.kind === 'error' ? <div role="alert" className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
        {state.sessionExpired ? <>Sesi berakhir. <a href="/login" className="underline">Masuk kembali</a>.</>
          : <>Tagihan gagal dimuat. <button type="button" onClick={reloadBills} className="underline">Muat ulang</button></>}
      </div>
      : state.bills.length === 0 ? <p className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-sm text-slate-600">Belum ada tagihan tercatat.</p>
        : <ul className="divide-y divide-slate-100">
          {state.bills.map(bill => <li key={bill.id} className="space-y-2 py-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-800">SPP Periode {bill.billingMonth}</p>
                <p className="mt-0.5 text-xs text-slate-600">Rp {bill.amount.toLocaleString('id-ID')}</p>
              </div>
              <span className="text-xs font-semibold text-slate-700">{statusLabel(bill.status)}</span>
            </div>
            {canSubmitPayment(bill.status) && <div className="flex flex-wrap gap-4">
              <button type="button" disabled={submitting} onClick={() => chooseReceipt(bill)}
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline disabled:opacity-50">
                <UploadCloud className="size-3.5" aria-hidden="true" /> Transfer Bank
              </button>
              <button type="button" disabled={submitting} onClick={() => void submitPayment(bill)}
                className="inline-flex items-center gap-1 text-xs font-bold text-amber-800 hover:underline disabled:opacity-50">
                <CheckCircle2 className="size-3.5" aria-hidden="true" /> Tunai di TU
              </button>
            </div>}
          </li>)}
        </ul>}
  </section>;
}
