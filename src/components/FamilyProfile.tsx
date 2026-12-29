import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { FileCheck, FileText, LockKeyhole, ShieldCheck, Users } from 'lucide-react';
import { apiJson, PortalApiError } from '../lib/portal-session';
import { compressImage } from '../utils/imageUtils';

const path = '/api/portal/family-profile';
const input = 'block min-h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-emerald-700 disabled:bg-slate-50 sm:text-sm';
const primary = 'inline-flex min-h-10 items-center justify-center rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:opacity-50';
const secondary = 'inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:opacity-50';
const tile = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6';

type Contact = { phone: string; address: string };
type Details = {
  nik: string; kkNumber: string; job: string; income: string; vehicle: string;
  homeOwnership: string; scholarshipType: string;
};
const docLabels = { ktp: 'Foto KTP wali', kk: 'Foto Kartu Keluarga', beasiswa: 'Bukti beasiswa' } as const;
type DocKind = keyof typeof docLabels;

type DocPatch = Partial<Record<DocKind, string | null>>;
type PrivateData = Details & { documents: Record<DocKind, boolean> };
type Alert = { error?: boolean; text: string };
const detailLabels = {
  nik: 'NIK wali', kkNumber: 'Nomor Kartu Keluarga', job: 'Pekerjaan utama',
  income: 'Penghasilan bulanan', vehicle: 'Kendaraan', homeOwnership: 'Status tempat tinggal',
  scholarshipType: 'Jalur masuk / beasiswa',
} as const;
const detailChoices: Partial<Record<keyof Details, string[]>> = {
  income: ['< 2 Juta', '2 - 5 Juta', '5 - 10 Juta', '> 10 Juta'],
  vehicle: ['Tidak Ada', 'Motor', 'Mobil', 'Motor & Mobil'],
  homeOwnership: ['Milik Sendiri', 'Sewa / Kontrak', 'Menumpang', 'Rumah Dinas'],
  scholarshipType: ['Tidak Ada', 'KIP', 'KJP', 'BSM', 'Yatim/Piatu', 'Dhuafa', 'Prestasi'],
};

function profileError(error: unknown, fallback: string) {
  if (error instanceof PortalApiError) {
    if (error.status === 429) return 'Tunggu satu menit sebelum menyimpan lagi.';
    if (error.status === 428) return 'Silakan keluar lalu masuk kembali untuk mengakses data keluarga.';
    if (error.status === 503) return 'Penyimpanan privat belum siap. Hubungi TU tanpa mengirim dokumen melalui chat.';
    if (error.status === 409) return 'Profil berubah. Buka kembali sebelum menyimpan.';
    if (error.status === 401) return 'Sesi berakhir. Masuk kembali ke Portal Wali.';
    if (error.status === 403) return 'Profil belum bisa diakses. Hubungi TU untuk memeriksa relasi santri.';
    if (error.status === 400 || error.status === 413) return 'Periksa format isian dan ukuran lampiran.';
  }
  return fallback;
}
const normalize = <T extends Record<string, string | null>>(data: T) =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, value || ''])) as unknown as { [K in keyof T]: string };
const changed = <T extends Record<string, string>>(draft: T, original: T) =>
  Object.fromEntries(Object.keys(draft).filter(key => draft[key].trim() !== original[key]).map(key => [key, draft[key].trim()])) as Partial<T>;
const normalizeDraft = <T extends Record<string, string>>(draft: T) =>
  Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as T;
const write = (target: string, values: object, signal: AbortSignal) =>
  apiJson<{ success: boolean }>(target, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values), signal,
  });

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return <div className="min-w-0">
    <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-slate-800">{label}</label>
    {children}
    {hint && <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">{hint}</p>}
  </div>;
}

function Feedback({ alert }: { alert: Alert | null }) {
  if (!alert) return null;
  return <p role={alert.error ? 'alert' : 'status'} className={`rounded-lg border px-3 py-2 text-sm ${alert.error ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}>{alert.text}</p>;
}

function usePendingRequests() {
  const pending = useRef(new Set<AbortController>());
  useEffect(() => () => {
    for (const request of pending.current) request.abort();
    pending.current.clear();
  }, []);
  return pending;
}

function ContactSection({ onAccessChanged }: { onAccessChanged: (verified: boolean) => void }) {
  const [version, setVersion] = useState(0);
  const [draft, setDraft] = useState<Contact>();
  const [original, setOriginal] = useState<Contact>();
  const [loadError, setLoadError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<Alert | null>(null);
  const pending = usePendingRequests();

  useEffect(() => {
    const controller = new AbortController();
    apiJson<{ data: Contact }>(path, { signal: controller.signal }).then(({ data }) => {
      if (controller.signal.aborted) return;
      const fetched = normalize({ phone: data.phone, address: data.address });
      setDraft(fetched);
      setOriginal(fetched);
      onAccessChanged(true);
    }).catch((error) => {
      if (controller.signal.aborted) return;
      if (error instanceof PortalApiError && [401, 403].includes(error.status)) onAccessChanged(false);
      setLoadError(profileError(error, 'Kontak keluarga tidak dapat dimuat.'));
    });
    return () => controller.abort();
  }, [version, onAccessChanged]);

  const patch = draft && original ? changed(draft, original) : {};
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || saving || !Object.keys(patch).length) return;
    const request = new AbortController();
    pending.current.add(request);
    setSaving(true);
    setAlert(null);
    try {
      await write(path, patch, request.signal);
      if (request.signal.aborted) return;
      const saved = normalizeDraft(draft);
      setOriginal(saved);
      setDraft(saved);
      setAlert({ text: 'Kontak keluarga diperbarui.' });
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof PortalApiError && [401, 403].includes(error.status)) {
        setDraft(undefined);
        setOriginal(undefined);
        setLoadError(profileError(error, 'Profil tidak dapat diakses.'));
        onAccessChanged(false);
      } else setAlert({ error: true, text: profileError(error, 'Kontak tidak tersimpan. Silakan coba lagi.') });
    } finally {
      pending.current.delete(request);
      if (!request.signal.aborted) setSaving(false);
    }
  }

  return <section aria-labelledby="profile-contact-title" className={tile}>
    <h2 id="profile-contact-title" className="text-base font-bold text-slate-900">Kontak keluarga</h2>
    <p className="mt-1 text-sm text-slate-600">Nomor dan alamat yang dapat digunakan TU untuk menghubungi keluarga.</p>
    {loadError ? <div className="mt-4 space-y-2">
      <Feedback alert={{ error: true, text: loadError }} />
      <button type="button" className={secondary} onClick={() => { setLoadError(undefined); setVersion(current => current + 1); }}>Coba lagi</button>
    </div> : draft ? <form onSubmit={save} autoComplete="off" className="mt-4 space-y-4">
      <Field id="family-phone" label="Nomor telepon / WhatsApp">
        <input id="family-phone" type="tel" value={draft.phone} maxLength={50} autoComplete="off"
          disabled={saving} onChange={event => setDraft({ ...draft, phone: event.target.value })} className={input} />
      </Field>
      <Field id="family-address" label="Alamat rumah">
        <textarea id="family-address" rows={3} value={draft.address} maxLength={1000}
          disabled={saving} onChange={event => setDraft({ ...draft, address: event.target.value })} className={input} />
      </Field>
      <Feedback alert={alert} />
      <button type="submit" className={primary} disabled={saving || !Object.keys(patch).length}>{saving ? 'Menyimpan…' : 'Simpan kontak'}</button>
    </form> : <p role="status" className="mt-4 text-sm text-slate-600">Memuat kontak…</p>}
  </section>;
}

function PrivateSection({ onClose }: { onClose: () => void }) {
  const [draft, setDraft] = useState<Details>();
  const [original, setOriginal] = useState<Details>();
  const [uploadEnabled, setUploadEnabled] = useState(false);
  const [storedDocs, setStoredDocs] = useState<PrivateData['documents']>({ ktp: false, kk: false, beasiswa: false });
  const [docPatch, setDocPatch] = useState<DocPatch>({});
  const [preview, setPreview] = useState<{ kind: DocKind; src: string }>();
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string>();
  const [alert, setAlert] = useState<Alert | null>(null);
  const pending = usePendingRequests();
  const inView = useRef(true);
  const previewRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    const hidePreview = () => {
      if (!document.hidden) return;
      previewRequest.current?.abort();
      previewRequest.current = null;
      setLoadingPreview(false);
      setPreview(undefined);
    };
    document.addEventListener('visibilitychange', hidePreview);
    return () => document.removeEventListener('visibilitychange', hidePreview);
  }, []);
  useEffect(() => {
    inView.current = true;
    const request = new AbortController();
    apiJson<{ data: PrivateData; uploadEnabled?: boolean }>(path + '/private', { signal: request.signal }).then(({ data, uploadEnabled }) => {
      if (request.signal.aborted) return;
      setUploadEnabled(uploadEnabled === true);
      const { documents, ...details } = data;
      const fetched = normalize(details);
      setDraft(fetched);
      setOriginal(fetched);
      setStoredDocs(documents);
    }).catch((error) => {
      if (!request.signal.aborted) setLoadError(profileError(error, 'Data sensitif tidak dapat dimuat. Tutup lalu coba lagi.'));
    });
    return () => { inView.current = false; request.abort(); };
  }, []);
  const blocked = processing || loadingPreview || saving;
  const patch = draft && original ? changed(draft, original) : {};
  const dirty = Boolean(Object.keys(patch).length || Object.keys(docPatch).length);
  const resetDocPatch = (kind: DocKind) => setDocPatch(previous => {
    const next = { ...previous };
    delete next[kind];
    return next;
  });

  async function selectFile(kind: DocKind, file?: File) {
    if (!file || blocked || !uploadEnabled) return;
    setPreview(undefined);
    setAlert(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setAlert({ error: true, text: 'Pilih JPG, PNG, atau WebP dengan ukuran maksimal 5 MB.' });
      return;
    }
    setProcessing(true);
    try {
      const src = await compressImage(file, 1600, 1600, 0.82);
      if (src.length > 1_800_000 || !src.startsWith('data:image/jpeg;base64,')) throw new Error();
      if (inView.current) setDocPatch(previous => ({ ...previous, [kind]: src }));
    } catch {
      if (inView.current) setAlert({ error: true, text: 'Gambar tidak dapat diproses. Coba gunakan gambar lain.' });
    } finally {
      if (inView.current) setProcessing(false);
    }
  }

  async function openPreview(kind: DocKind) {
    if (document.hidden) return;
    previewRequest.current?.abort();
    previewRequest.current = null;
    setPreview(undefined);
    setAlert(null);
    const local = docPatch[kind];
    if (local) {
      setLoadingPreview(false);
      return setPreview({ kind, src: local });
    }
    setLoadingPreview(true);
    const request = new AbortController();
    previewRequest.current = request;
    pending.current.add(request);
    try {
      const { data } = await apiJson<{ data: string }>(path + '/documents/' + kind, { signal: request.signal });
      if (request.signal.aborted) return;
      // Never load a URL or active (SVG/HTML) payload in place of a private photo.
      if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new Error();
      if (!document.hidden) setPreview({ kind, src: data });
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof PortalApiError && [401, 403].includes(error.status)) {
        setDraft(undefined);
        setOriginal(undefined);
        setDocPatch({});
        setStoredDocs({ ktp: false, kk: false, beasiswa: false });
        setLoadError(profileError(error, 'Profil tidak dapat diakses.'));
      } else setAlert({ error: true, text: profileError(error, 'Pratinjau tidak tersedia. Hubungi TU bila perlu.') });
    } finally {
      pending.current.delete(request);
      if (previewRequest.current === request) {
        previewRequest.current = null;
        if (!request.signal.aborted) setLoadingPreview(false);
      }
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || blocked || !dirty) return;
    const request = new AbortController();
    pending.current.add(request);
    setPreview(undefined);
    setSaving(true);
    setAlert(null);
    try {
      await write(path + '/private', { ...patch, ...(Object.keys(docPatch).length ? { documents: docPatch } : {}) }, request.signal);
      if (request.signal.aborted) return;
      const saved = normalizeDraft(draft);
      setDraft(saved);
      setOriginal(saved);
      setStoredDocs(previous => {
        const next = { ...previous };
        for (const [kind, value] of Object.entries(docPatch)) next[kind as DocKind] = value !== null;
        return next;
      });
      setDocPatch({});
      setAlert({ text: 'Data identitas dan dokumen diperbarui.' });
    } catch (error) {
      if (request.signal.aborted) return;
      if (error instanceof PortalApiError && [401, 403].includes(error.status)) {
        setDraft(undefined);
        setOriginal(undefined);
        setDocPatch({});
        setStoredDocs({ ktp: false, kk: false, beasiswa: false });
        setLoadError(profileError(error, 'Profil tidak dapat diakses.'));
      } else setAlert({ error: true, text: profileError(error, 'Perubahan tidak tersimpan. Silakan coba lagi.') });
    } finally {
      pending.current.delete(request);
      if (!request.signal.aborted) setSaving(false);
    }
  }

  return <div aria-label="Data identitas dan dokumen" className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-slate-600" role="status">{loadError ? 'Data tidak dapat ditampilkan.' : draft ? 'Data sensitif sedang ditampilkan.' : 'Memuat data sensitif…'}</p>
      <button type="button" disabled={saving} className={secondary} onClick={() => {
        if (!dirty || window.confirm('Tutup dan buang perubahan data sensitif yang belum disimpan?')) onClose();
      }}>Sembunyikan</button>
    </div>
    {loadError && <Feedback alert={{ error: true, text: loadError }} />}
    {draft && <form onSubmit={save} autoComplete="off" className="space-y-5">
      <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-bold text-slate-900">Identitas dan keterangan</legend>
        {(Object.keys(detailLabels) as Array<keyof Details>).map(key => {
          const id = 'family-' + key;
          const choices = detailChoices[key];
          const digits = key === 'nik' || key === 'kkNumber';
          const value = draft[key];
          return <Field key={key} id={id} label={detailLabels[key]} hint={digits ? '16 digit, jika diperlukan TU.' : undefined}>
            {choices ? <select id={id} value={value} onChange={event => setDraft({ ...draft, [key]: event.target.value })} className={input}>
              <option value="">Belum diisi</option>
              {value && !choices.includes(value) && <option value={value}>{value}</option>}
              {choices.map(choice => <option key={choice} value={choice}>{choice}</option>)}
            </select> : <input id={id} value={value} autoComplete="off" spellCheck={false}
              aria-describedby={digits ? id + '-hint' : undefined} inputMode={digits ? 'numeric' : undefined}
              maxLength={digits ? 16 : 120} onChange={event => setDraft({ ...draft, [key]: digits ? event.target.value.replace(/[^0-9]/g, '') : event.target.value })} className={input} />}
          </Field>;
        })}
      </fieldset>
      <fieldset disabled={blocked} className="min-w-0 border-t border-slate-200 pt-4">
        <legend className="sr-only">Dokumen pendukung</legend>
        <h3 className="text-sm font-bold text-slate-900">Dokumen pendukung</h3>
        <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
          {uploadEnabled ? 'Unggah hanya dokumen yang diminta TU untuk verifikasi keluarga.' : 'Unggahan dokumen belum tersedia. Hubungi TU jika kendala berlanjut.'} Jangan kirim dokumen lewat chat atau email.
        </p>
        <p className="mt-2 text-xs text-slate-600">Gunakan JPG, PNG atau WebP, maksimal 5 MB per foto. Periksa keterbacaan sebelum menyimpan.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {(Object.keys(docLabels) as DocKind[]).map(kind => {
            const value = docPatch[kind];
            const exists = value === undefined ? storedDocs[kind] : value !== null;
            const Icon = exists ? FileCheck : FileText;
            return <div key={kind} className="min-w-0 rounded-xl border border-slate-200 p-3">
              <div className="flex items-start gap-2"><Icon className="mt-0.5 size-4 shrink-0 text-emerald-800" aria-hidden="true" />
                <div className="min-w-0"><p className="break-words text-sm font-semibold text-slate-900">{docLabels[kind]}</p>
                  <p className="text-xs text-slate-600">{value === null ? 'Akan dihapus saat disimpan' : value ? 'Siap disimpan' : exists ? 'Tersimpan' : 'Belum diunggah'}</p></div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {uploadEnabled && <label className={`${secondary} relative cursor-pointer focus-within:outline focus-within:outline-2 focus-within:outline-emerald-700`}>
                  <span>{exists ? 'Ganti' : 'Unggah'}</span>
                  <input type="file" aria-label={`${exists ? 'Ganti' : 'Unggah'} ${docLabels[kind]}`} className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    accept="image/jpeg,image/png,image/webp" onChange={event => {
                      const file = event.target.files?.[0];
                      event.target.value = '';
                      void selectFile(kind, file);
                    }} />
                </label>}
                {exists && <button type="button" aria-label={`Lihat ${docLabels[kind]}`} className={secondary} onClick={() => void openPreview(kind)}>Lihat</button>}
                {exists && <button type="button" aria-label={`Hapus ${docLabels[kind]}`} className={secondary} onClick={() => {
                  setPreview(undefined);
                  if (storedDocs[kind] && !window.confirm('Hapus dokumen ini saat menyimpan perubahan?')) return;
                  if (storedDocs[kind]) setDocPatch(previous => ({ ...previous, [kind]: null }));
                  else resetDocPatch(kind);
                }}>Hapus</button>}
                {value !== undefined && <button type="button" aria-label={`Batalkan perubahan ${docLabels[kind]}`} className={secondary} onClick={() => {
                  setPreview(undefined); resetDocPatch(kind);
                }}>Batal</button>}
              </div>
            </div>;
          })}
        </div>
      </fieldset>
      {preview && <div role="region" aria-label={`Pratinjau ${docLabels[preview.kind]}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5">
          <h3 className="text-sm font-bold">{docLabels[preview.kind]}</h3>
          <button type="button" className={secondary} onClick={() => setPreview(undefined)}>Tutup pratinjau</button>
        </div>
        <img alt={`Pratinjau ${docLabels[preview.kind]}`} src={preview.src} className="mx-auto max-h-96 max-w-full rounded-lg object-contain" referrerPolicy="no-referrer" />
      </div>}
      {(loadingPreview || processing) && <p role="status" className="text-sm text-slate-600">{processing ? 'Memproses gambar…' : 'Memuat pratinjau…'}</p>}
      <Feedback alert={alert} />
      {Object.values(docPatch).some(Boolean) && <label className="flex gap-2 text-sm">
        <input type="checkbox" required key={Object.keys(docPatch).join(',')} />
        Saya memahami bahwa TU berwenang dapat memeriksa dokumen ini untuk verifikasi data keluarga atau beasiswa.
      </label>}
      <button type="submit" className={primary} disabled={blocked || !dirty}>{saving ? 'Menyimpan…' : 'Simpan identitas dan dokumen'}</button>
    </form>}
  </div>;
}

function ProfileScreen() {
  const [privateOpen, setPrivateOpen] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [contactVersion, setContactVersion] = useState(0);
  useEffect(() => {
    // Do not trust a DOM restored by the browser's back/forward cache.
    const checkRestoredProfile = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setAllowed(false);
      setPrivateOpen(false);
      setContactVersion(version => version + 1);
    };
    window.addEventListener('pageshow', checkRestoredProfile);
    return () => window.removeEventListener('pageshow', checkRestoredProfile);
  }, []);
  const onAccessChanged = useCallback((verified: boolean) => {
    setAllowed(verified);
    if (!verified) setPrivateOpen(false);
  }, []);
  return <div className="mx-auto max-w-5xl min-w-0 space-y-4 sm:space-y-5">
    <header className={tile}>
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Users className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">Profil Keluarga</h1>
          <p className="mt-1 text-sm text-slate-600">Kelola kontak dan dokumen keluarga untuk akun wali ini.</p>
        </div>
      </div>
    </header>
    <div className="grid gap-4 sm:gap-5">
      <ContactSection key={contactVersion} onAccessChanged={onAccessChanged} />
      <section aria-labelledby="family-private-title" className={tile}>
        <div className="mb-4 flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700"><LockKeyhole className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 id="family-private-title" className="text-base font-bold text-slate-900">Identitas dan dokumen</h2>
            <p className="mt-1 text-sm text-slate-600">NIK, nomor KK, penghasilan, dan foto dokumen tidak langsung ditampilkan.</p>
          </div>
        </div>
        {privateOpen ? <PrivateSection onClose={() => setPrivateOpen(false)} /> : <button type="button" className={secondary} disabled={!allowed}
          onClick={() => setPrivateOpen(true)}>Buka data sensitif</button>}
      </section>
    </div>
    <aside className="flex items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-800" aria-hidden="true" />
      <p>Profil hanya untuk wali terkait dan admin berwenang. Keluar dari Portal setelah menggunakan perangkat bersama.</p>
    </aside>
  </div>;
}

function ProfileGate({onLogin}: {onLogin: () => void}) {
  const [access,setAccess] = useState<{suffix:string|null;expiresIn:number}>();
  const [error,setError] = useState('');
  const [open,setOpen] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer:number | undefined;
    const lock = () => setOpen(false);
    const hide = () => {
      if (document.hidden && !(document.activeElement instanceof HTMLInputElement &&
        document.activeElement.type === 'file')) lock();
    };
    const started = performance.now();
    apiJson<{suffix:string|null;expiresIn:number}>(path+'/state',{signal:controller.signal})
      .then(state => {
        if(controller.signal.aborted) return;
        const remaining = state.expiresIn - (performance.now() - started);
        const expiresIn = remaining > 0 && remaining <= 300000 ? remaining : 0;
        setAccess({...state, expiresIn});
        if (!expiresIn) return;
        timer=window.setTimeout(() => {
          lock();
          setAccess({...state,expiresIn:0});
        },expiresIn);
      }).catch(reason => {
        if(!controller.signal.aborted) setError(profileError(reason,'Profil belum tersedia. Periksa layanan HRIS.'));
      });
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',lock);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',lock);
    };
  },[]);
  if(open) return <><button className={secondary} onClick={()=>setOpen(false)}>Kunci profil</button><ProfileScreen /></>;
  return <section className={tile}>
    <h1 className="font-bold text-xl">Profil Keluarga</h1>
    {error ? <p role="alert">{error}</p> : !access ? <p>Memeriksa akses…</p> : <>
      <p className="my-3 text-sm">Kontak {access.suffix ? '•••• '+access.suffix : 'tersembunyi'} · Identitas dan dokumen terkunci</p>
      <p className="mb-4 text-sm">Profil hanya bisa dibuka dalam lima menit pertama setelah masuk. Simpan perubahan sebelum berpindah tab.</p>
      {access.expiresIn>0 ? <button className={primary} onClick={()=>setOpen(true)}>Buka profil keluarga</button>
        : <button className={primary} onClick={onLogin}>Keluar dan masuk kembali</button>}
    </>}
  </section>;
}
export function FamilyProfile({ userId,onLogin }: { userId:string; onLogin:()=>void }) {
  return <ProfileGate key={userId} onLogin={onLogin} />;
}
