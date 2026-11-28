import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';
import { useI18n } from '../../i18n/I18nContext';
import type { City } from '../../types/forssati';
import { LoadingRows, StatusLabel } from '../../components/UIPrimitives';

export const ProviderDashboard: React.FC<{
  cities: City[];
  onNotify: (msg: string) => void;
}> = ({ cities, onNotify }) => {
  const { pickLocalized } = useI18n();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, unknown> | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Tech & Digital');
  const [cityId, setCityId] = useState(cities[0]?.id || 'city-rabat');
  const [deliveryMode, setDeliveryMode] = useState<'online' | 'in_person' | 'hybrid'>('online');
  const [isFree, setIsFree] = useState(true);
  const [priceMad, setPriceMad] = useState('0');
  const [durationWeeks, setDurationWeeks] = useState('4');

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<Record<string, unknown>>('/api/provider/dashboard');
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/provider/courses', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          category,
          cityId,
          deliveryMode,
          isFree,
          priceMad: Number(priceMad || 0),
          durationWeeks: Number(durationWeeks || 4),
        }),
      });
      setTitle('');
      setDescription('');
      onNotify('Course published.');
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleIssueCert = async (enrollmentId: string) => {
    try {
      const res = await apiFetch<{ certificateCode: string }>(`/api/provider/enrollments/${enrollmentId}/certificate`, {
        method: 'POST',
      });
      onNotify(`Issued verified certificate: ${res.certificateCode}`);
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cannot issue certificate');
    }
  };

  if (loading || !data) return <div className="max-w-5xl mx-auto px-4 py-8"><LoadingRows count={3} /></div>;

  const provider = data.provider as Record<string, unknown>;
  const courses = (data.courses as Array<Record<string, unknown>>) || [];
  const enrollments = (data.enrollments as Array<Record<string, unknown>>) || [];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#101D33]">{String(provider.name)}</h1>
          <p className="text-xs text-slate-600 mt-1">{String(provider.description)}</p>
        </div>
        <StatusLabel
          tone={provider.verified ? 'success' : 'warning'}
          label={provider.verified ? 'Verified Training Provider' : 'Pending Admin Verification'}
        />
      </div>

      <form onSubmit={handleCreateCourse} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
        <h2 className="text-base font-bold text-[#101D33]">Publish Training Course</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Course title" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <input type="text" required value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={cityId} onChange={(e) => setCityId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            {cities.map((c) => <option key={c.id} value={c.id}>{pickLocalized({ ar: c.nameAr, fr: c.nameFr, en: c.nameEn })}</option>)}
          </select>
          <select value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as 'online' | 'in_person' | 'hybrid')} className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
            <option value="online">Online</option>
            <option value="in_person">In-person</option>
            <option value="hybrid">Hybrid</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-semibold">
            <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} />
            <span>Free Course</span>
          </label>
          {!isFree && (
            <input type="number" value={priceMad} onChange={(e) => setPriceMad(e.target.value)} placeholder="Price MAD" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums" />
          )}
          <input type="number" min={1} value={durationWeeks} onChange={(e) => setDurationWeeks(e.target.value)} placeholder="Weeks" className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono tabular-nums" />
        </div>
        <textarea rows={3} required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Course curriculum and outcomes..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="px-5 py-2 rounded-lg bg-[#101D33] text-white text-xs font-semibold">
          Publish Course
        </button>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#101D33]">Your Courses ({courses.length})</h2>
          {courses.map((c) => (
            <div key={String(c.id)} className="border-b border-slate-100 pb-2 text-xs">
              <p className="font-bold text-[#101D33]">{String(c.title_fr)}</p>
              <p className="text-slate-500">{String(c.delivery_mode)} · {c.is_free ? 'Free' : `${c.price_mad} MAD`}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <h2 className="text-base font-bold text-[#101D33]">Enrollments ({enrollments.length})</h2>
          {enrollments.map((enr) => (
            <div key={String(enr.id)} className="border-b border-slate-100 pb-2 flex items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#101D33]">{String(enr.studentName)}</p>
                <p className="text-slate-500">{String(enr.courseTitleFr)}</p>
              </div>
              {enr.certificate_code ? (
                <span className="font-mono text-emerald-700 font-semibold">{String(enr.certificate_code)}</span>
              ) : (
                <button
                  type="button"
                  disabled={!provider.verified}
                  onClick={() => handleIssueCert(String(enr.id))}
                  className="px-3 py-1 rounded bg-[#12B8A6] text-[#101D33] font-bold disabled:opacity-40"
                >
                  Issue Certificate
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
