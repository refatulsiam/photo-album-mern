import React, { useCallback, useEffect, useRef, useState } from 'react';
import api, { authHeaders } from './api.js';
import seedPhotos from './seedPhotos.js';
import { YEARS, bnDate, bnNum, fetchPhotos, fetchYears, adminToken, setAdminToken } from './helpers.js';
import { extractZip } from './zipUpload.js';

const SITE_NAME_EN = 'Our Story';
const SITE_NAME_BN = 'আমাদের গল্প';

// ---------- লাইটবক্স ----------
function Lightbox({ photos, idx, onClose, onNav }) {
  const p = photos[idx];
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onNav(-1);
      if (e.key === 'ArrowRight') onNav(1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, onNav]);
  if (!p) return null;
  return (
    <div className="lightbox" onClick={onClose}>
      <button className="lb-close" aria-label="বন্ধ করুন" onClick={onClose}>×</button>
      <button className="lb-nav prev" aria-label="আগের ছবি" onClick={(e) => { e.stopPropagation(); onNav(-1); }}>‹</button>
      <div className="lb-body" onClick={(e) => e.stopPropagation()}>
        {p.type === 'video' ? (
          <video src={p.url} controls autoPlay playsInline />
        ) : (
          <img src={p.url} alt={p.caption || p.title || 'ছবি'} />
        )}
        <div className="lb-meta">
          <b>{p.title || 'ছবি'}</b>
          {p.caption ? <p>{p.caption}</p> : null}
          <span className="muted">{bnDate(p.takenAt)} {p.type === 'video' ? '· ভিডিও' : ''} {p.isSeed ? '· নমুনা ছবি' : ''}</span>
          <span className="muted">{bnNum(idx + 1)} / {bnNum(photos.length)}</span>
        </div>
      </div>
      <button className="lb-nav next" aria-label="পরের ছবি" onClick={(e) => { e.stopPropagation(); onNav(1); }}>›</button>
    </div>
  );
}

// ---------- অ্যাডমিন ----------
const FLAG_BN = { '': '—', blurry: 'অস্পষ্ট', unwanted: 'অযাচিত', duplicate: 'ডুপ্লিকেট', other: 'অন্যান্য' };

function AdminPanel({ onBack }) {
  const [token, setToken] = useState(adminToken());
  const [me, setMe] = useState(null);
  const [setupExists, setSetupExists] = useState(null);
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('photos');
  const [all, setAll] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [add, setAdd] = useState({ url: '', title: '', caption: '', takenAt: '', type: 'photo' });
  const [bulk, setBulk] = useState('');
  const [file, setFile] = useState(null);
  const [fileMeta, setFileMeta] = useState({ title: '', caption: '', takenAt: '' });
  const [zipFile, setZipFile] = useState(null);
  const [zipItems, setZipItems] = useState([]);
  const [zipBusy, setZipBusy] = useState('');
  const [zipProgress, setZipProgress] = useState(null);
  const [editId, setEditId] = useState(null);
  const [edit, setEdit] = useState({ title: '', caption: '', takenAt: '', status: 'visible', flagReason: '', flagNote: '' });
  const [newPass, setNewPass] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const { data } = await api.get('/photos/admin/all' + (statusFilter ? '?status=' + statusFilter : ''), { headers: authHeaders(adminToken()) });
      setAll(data.photos || []);
    } catch (e) { setMsg(e.message); }
  }, [statusFilter]);

  useEffect(() => {
    api.get('/auth/admin/setup-status').then((r) => setSetupExists(r.data.exists)).catch(() => setSetupExists(false));
    if (token) api.get('/auth/admin/me', { headers: authHeaders(token) }).then((r) => setMe(r.data)).catch(() => { setToken(''); setAdminToken(''); });
  }, [token]);

  useEffect(() => { if (token) loadAll(); }, [token, loadAll]);

  async function login(e) {
    e.preventDefault();
    setMsg('');
    try {
      const { data } = await api.post('/auth/admin/login', { phone: form.phone, password: form.password });
      setAdminToken(data.token); setToken(data.token); setMe(data.admin); setMsg('লগইন হয়েছে');
    } catch (err) { setMsg(err.message); }
  }
  async function setup(e) {
    e.preventDefault();
    setMsg('');
    try {
      const { data } = await api.post('/auth/admin/setup-super', { name: form.name, phone: form.phone, password: form.password });
      setAdminToken(data.token); setToken(data.token); setMe(data.admin); setMsg('সুপার অ্যাডমিন বানানো হয়েছে');
    } catch (err) { setMsg(err.message); }
  }
  async function addByUrl(e) {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/photos', add, { headers: authHeaders(token) });
      setMsg('ছবি যোগ হয়েছে'); setAdd({ url: '', title: '', caption: '', takenAt: '', type: 'photo' }); loadAll();
    } catch (err) { setMsg(err.message); }
  }
  async function uploadFile(e) {
    e.preventDefault();
    if (!file) { setMsg('আগে একটি ফাইল বেছে নিন'); return; }
    setMsg('আপলোড হচ্ছে…');
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', fileMeta.title); fd.append('caption', fileMeta.caption); fd.append('takenAt', fileMeta.takenAt);
      await api.post('/photos/upload', fd, { headers: { ...authHeaders(token), 'Content-Type': 'multipart/form-data' } });
      setMsg('আপলোড হয়েছে'); setFile(null); setFileMeta({ title: '', caption: '', takenAt: '' }); loadAll();
    } catch (err) { setMsg(err.message); }
  }
  async function bulkAdd(e) {
    e.preventDefault();
    setMsg('');
    const items = bulk.split('\n').map((l) => l.trim()).filter(Boolean).map((url) => ({ url }));
    if (!items.length) { setMsg('লিংক লিখুন (প্রতি লাইনে একটি)'); return; }
    try {
      const { data } = await api.post('/photos/bulk-url', { items }, { headers: authHeaders(token) });
      setMsg(`যোগ হয়েছে ${bnNum(data.addedCount)}টি, ডুপ্লিকেট বাদ ${bnNum(data.duplicateCount)}টি`);
      setBulk(''); loadAll();
    } catch (err) { setMsg(err.message); }
  }
  // ---------- Zip আপলোড ----------
  // zip সার্ভারে পাঠানো হয় না — ব্রাউজারেই খোলা হয়, তারপর ছবিগুলো একটা
  // একটা করে আগের /photos/upload দিয়ে আপলোড হয়। Vercel serverless-এ
  // একবারের রিকোয়েস্ট ৪.৫ MB-র বেশি নেয় না, তাই ২ GB zip একবারে হবে না —
  // zip ১০০–২০০ MB করে ভাগ করে নিন (ফোনে ১০০ MB-র কম রাখুন)।
  async function openZip() {
    if (!zipFile) { setMsg('আগে একটি zip ফাইল বেছে নিন'); return; }
    setZipBusy('zip খোলা হচ্ছে…'); setZipItems([]); setZipProgress(null);
    try {
      const items = await extractZip(zipFile, (done, total) => setZipBusy(`zip খোলা হচ্ছে… ${bnNum(done)}/${bnNum(total)}`));
      if (!items.length) { setMsg('এই zip-এ কোনো ছবি/ভিডিও পাওয়া যায়নি'); setZipBusy(''); return; }
      // ডুপ্লিকেট আগেই যাচাই — আপলোড না করে রিভিউয়েই বাদ যাবে।
      try {
        const { data } = await api.post('/photos/check-hashes', { hashes: items.map((it) => it.hash) }, { headers: authHeaders(token) });
        const existing = new Set(data.existing || []);
        items.forEach((it) => { if (existing.has(it.hash)) { it.duplicate = true; it.publish = false; } });
      } catch (e) { /* DB না থাকলে ডুপ্লিকেট চেক ছাড়াই এগোবে; আপলোডের সময় 409 ধরা হবে */ }
      setZipItems(items);
      setMsg(`zip-এ ${bnNum(items.length)}টি ছবি/ভিডিও পাওয়া গেছে — দেখে বেছে নিয়ে আপলোড করুন`);
    } catch (err) { setMsg('zip খোলা যায়নি: ' + err.message); }
    setZipBusy('');
  }
  function setZipItem(i, patch) {
    setZipItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
  }
  async function publishZip() {
    const todo = zipItems.map((it, i) => ({ ...it, i })).filter((it) => it.publish && !it.duplicate && !it.done);
    if (!todo.length) { setMsg('আপলোড করার মতো কোনো ছবি বাছাই করা হয়নি'); return; }
    setZipBusy('আপলোড হচ্ছে…');
    let uploaded = 0, duplicates = 0, failed = 0;
    // একসাথে ৩টি করে — সার্ভার ও ফোন দুটোতেই চাপ কম থাকে, স্ক্রলও স্মুথ থাকে।
    for (let s = 0; s < todo.length; s += 3) {
      const batch = todo.slice(s, s + 3);
      await Promise.all(batch.map(async (it) => {
        try {
          const fd = new FormData();
          fd.append('file', it.blob, it.fileName);
          fd.append('title', it.title); fd.append('caption', it.caption);
          fd.append('takenAt', it.takenAt ? new Date(it.takenAt).toISOString().slice(0, 10) : '');
          await api.post('/photos/upload', fd, { headers: { ...authHeaders(token), 'Content-Type': 'multipart/form-data' } });
          uploaded++;
          setZipItem(it.i, { done: true, publish: false });
        } catch (err) {
          if (err.status === 409) { duplicates++; setZipItem(it.i, { duplicate: true, publish: false }); }
          else { failed++; setZipItem(it.i, { error: err.message }); }
        }
        setZipProgress({ done: uploaded + duplicates + failed, total: todo.length, uploaded, duplicates, failed });
      }));
    }
    setMsg(`আপলোড হয়েছে ${bnNum(uploaded)}টি, ডুপ্লিকেট বাদ ${bnNum(duplicates)}টি${failed ? `, ব্যর্থ ${bnNum(failed)}টি` : ''}`);
    setZipBusy(''); loadAll();
  }
  function startEdit(p) {
    setEditId(p._id);
    setEdit({ title: p.title || '', caption: p.caption || '', takenAt: p.takenAt ? String(p.takenAt).slice(0, 10) : '', status: p.status || 'visible', flagReason: p.flagReason || '', flagNote: p.flagNote || '' });
  }
  async function saveEdit(p) {
    setMsg('');
    try {
      await api.patch('/photos/' + p._id, { ...edit, takenAt: edit.takenAt || null }, { headers: authHeaders(token) });
      setMsg('সেভ হয়েছে'); setEditId(null); loadAll();
    } catch (err) { setMsg(err.message); }
  }
  async function flagPhoto(p, reason) {
    // এক ক্লিকে চিহ্নিত করা: অস্পষ্ট / অযাচিত → flagged, গ্যালারি থেকে লুকানো থাকবে যতক্ষণ না ফেরত আনা হয়।
    try {
      await api.patch('/photos/' + p._id, { status: 'flagged', flagReason: reason }, { headers: authHeaders(token) });
      loadAll();
    } catch (err) { setMsg(err.message); }
  }
  async function setStatus(p, status) {
    try {
      await api.patch('/photos/' + p._id, { status, flagReason: status === 'visible' ? '' : p.flagReason }, { headers: authHeaders(token) });
      loadAll();
    } catch (err) { setMsg(err.message); }
  }
  async function removePhoto(p) {
    if (!window.confirm('এই ছবিটি মুছে ফেলবেন?')) return;
    try { await api.delete('/photos/' + p._id, { headers: authHeaders(token) }); loadAll(); }
    catch (err) { setMsg(err.message); }
  }
  async function changePass(e) {
    e.preventDefault();
    try { await api.post('/auth/admin/change-password', { password: newPass }, { headers: authHeaders(token) }); setMsg('পাসওয়ার্ড বদলানো হয়েছে'); setNewPass(''); }
    catch (err) { setMsg(err.message); }
  }

  if (!token) {
    return (
      <div className="page">
        <button className="ghost" onClick={onBack}>← গ্যালারিতে ফিরুন</button>
        <h1>অ্যাডমিন</h1>
        <p className="muted">ছবি যোগ/এডিট/মুছতে অ্যাডমিন লগইন লাগবে। প্রথমবার এলে সুপার অ্যাডমিন বানিয়ে নিন।</p>
        {setupExists === false ? (
          <form className="card" onSubmit={setup}>
            <h3>প্রথম সুপার অ্যাডমিন বানান</h3>
            <input placeholder="নাম" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="মোবাইল (01XXXXXXXXX)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            <input type="password" placeholder="পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <button type="submit">সুপার অ্যাডমিন বানান</button>
          </form>
        ) : (
          <form className="card" onSubmit={login}>
            <h3>অ্যাডমিন লগইন</h3>
            <input placeholder="মোবাইল (01XXXXXXXXX)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            <input type="password" placeholder="পাসওয়ার্ড" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
            <button type="submit">লগইন</button>
          </form>
        )}
        {msg ? <p className="msg">{msg}</p> : null}
      </div>
    );
  }

  const flagged = all.filter((p) => p.status === 'flagged');
  return (
    <div className="page">
      <button className="ghost" onClick={onBack}>← গ্যালারিতে ফিরুন</button>
      <h1>অ্যাডমিন প্যানেল</h1>
      <p className="muted">লগইন: {me?.name} ({me?.phone}) · মোট {bnNum(all.length)}টি ছবি · ফ্ল্যাগ করা {bnNum(flagged.length)}টি</p>
      <p className="note">কিউরেশন নিয়ম: ডুপ্লিকেট ছবি আপলোডের সময় স্বয়ংক্রিয়ভাবে বাদ যায়। অস্পষ্ট / অযাচিত ছবি সাইট নিজে নির্ভরযোগ্যভাবে শনাক্ত করে না — আপনিই দেখে চিহ্নিত করুন (অস্পষ্ট / অযাচিত বোতাম), তারপর লুকান বা মুছে ফেলুন। ক্যাপশন ছবির সাথে মিলিয়ে লিখুন — শুধু আপনিই ছবির আসল প্রেক্ষাপট জানেন।</p>
      <div className="tabs">
        <button className={tab === 'photos' ? 'on' : ''} onClick={() => setTab('photos')}>ছবি যোগ করুন</button>
        <button className={tab === 'review' ? 'on' : ''} onClick={() => setTab('review')}>রিভিউ / সব ছবি</button>
        <button className={tab === 'pass' ? 'on' : ''} onClick={() => setTab('pass')}>পাসওয়ার্ড</button>
        <button className="ghost" onClick={() => { setAdminToken(''); setToken(''); }}>লগআউট</button>
      </div>
      {msg ? <p className="msg">{msg}</p> : null}

      {tab === 'photos' ? (
        <div>
          <form className="card" onSubmit={uploadFile}>
            <h3>ফাইল আপলোড (ছবি/ভিডিও)</h3>
            <p className="muted">Cloudinary সেট থাকলে ফাইল সেখানে যাবে। ডুপ্লিকেট ফাইল (একই হ্যাশ) আপলোড হবে না।</p>
            <input type="file" accept="image/*,video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <input placeholder="শিরোনাম" value={fileMeta.title} onChange={(e) => setFileMeta({ ...fileMeta, title: e.target.value })} />
            <input placeholder="ক্যাপশন — ছবিতে যা দেখা যায় তা-ই লিখুন" value={fileMeta.caption} onChange={(e) => setFileMeta({ ...fileMeta, caption: e.target.value })} />
            <input type="date" value={fileMeta.takenAt} onChange={(e) => setFileMeta({ ...fileMeta, takenAt: e.target.value })} />
            <button type="submit">আপলোড করুন</button>
          </form>
          <div className="card">
            <h3>Zip ফাইল দিয়ে অনেক ছবি একসাথে</h3>
            <p className="muted">zip সার্ভারে পাঠানো হয় না — আপনার ফোন/PC-তেই খোলা হয়, তারপর ছবিগুলো একটা একটা করে আপলোড হয়। Vercel-এ একবারের রিকোয়েস্ট ৪.৫ MB-র বেশি নেয় না, তাই ২ GB zip একবারে হবে না — zip ১০০–২০০ MB করে ভাগ করুন (ফোনে ১০০ MB-র কম রাখুন)। প্রতিটা ছবির তারিখ EXIF/ফাইলের নাম থেকে নেওয়া হয়, ডুপ্লিকেট আগেই বাদ যায়, স্ক্রিনশট/অযাচিত ছবি আর সম্ভাব্য অস্পষ্ট ছবি রিভিউয়ে চিহ্নিত থাকে — আপলোডের আগে আপনি দেখে বেছে নেবেন।</p>
            <input type="file" accept=".zip,application/zip,application/x-zip-compressed" onChange={(e) => { setZipFile(e.target.files?.[0] || null); setZipItems([]); setZipProgress(null); }} />
            <button onClick={openZip} disabled={!zipFile || !!zipBusy}>{zipBusy || 'Zip খুলে রিভিউ করুন'}</button>
            {zipProgress ? <p className="muted">আপলোড: {bnNum(zipProgress.done)}/{bnNum(zipProgress.total)} · হয়েছে {bnNum(zipProgress.uploaded)}টি · ডুপ্লিকেট {bnNum(zipProgress.duplicates)}টি · ব্যর্থ {bnNum(zipProgress.failed)}টি</p> : null}
            {zipItems.length > 0 ? (
              <div>
                <p className="muted">মোট {bnNum(zipItems.length)}টি · বাছাই করা {bnNum(zipItems.filter((it) => it.publish && !it.duplicate && !it.done).length)}টি · ডুপ্লিকেট {bnNum(zipItems.filter((it) => it.duplicate).length)}টি · অযাচিত সন্দেহ {bnNum(zipItems.filter((it) => it.unwanted).length)}টি · সম্ভাব্য অস্পষ্ট {bnNum(zipItems.filter((it) => it.blur !== null && it.blur < 100).length)}টি</p>
                <div className="admin-list">
                  {zipItems.map((it, i) => (
                    <div key={i} className="admin-item">
                      {it.type === 'video' ? <video src={it.previewUrl} muted /> : <img src={it.previewUrl} alt={it.fileName} loading="lazy" />}
                      <div>
                        <label><input type="checkbox" checked={it.publish && !it.duplicate && !it.done} disabled={it.duplicate || it.done} onChange={(e) => setZipItem(i, { publish: e.target.checked })} /> {it.done ? 'আপলোড হয়েছে ✓' : it.duplicate ? 'ডুপ্লিকেট — আগেই আছে' : 'আপলোড করবেন'}</label>
                        <b> {it.fileName}</b>
                        <span className="muted"> · {(it.size / 1024).toFixed(0)} KB · {bnDate(it.takenAt)} {it.type === 'video' ? '· ভিডিও' : ''}</span>
                        {it.unwanted ? <span className="muted"> · অযাচিত সন্দেহ (স্ক্রিনশট/ডাউনলোড)</span> : null}
                        {it.blur !== null && it.blur < 100 ? <span className="muted"> · সম্ভাব্য অস্পষ্ট — দেখে নিন</span> : null}
                        {it.error ? <span className="muted"> · ব্যর্থ: {it.error}</span> : null}
                        <div className="edit-form">
                          <input placeholder="শিরোনাম" value={it.title} onChange={(e) => setZipItem(i, { title: e.target.value })} />
                          <input placeholder="ক্যাপশন — ছবিতে যা দেখা যায় তা-ই লিখুন" value={it.caption} onChange={(e) => setZipItem(i, { caption: e.target.value })} />
                          <input type="date" value={it.takenAt ? new Date(it.takenAt).toISOString().slice(0, 10) : ''} onChange={(e) => setZipItem(i, { takenAt: e.target.value ? new Date(e.target.value) : null })} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={publishZip} disabled={!!zipBusy}>বাছাই করা ছবি আপলোড করুন</button>
                <button className="ghost" onClick={() => { setZipItems([]); setZipProgress(null); setZipFile(null); }}>রিভিউ বাতিল</button>
              </div>
            ) : null}
          </div>
          <form className="card" onSubmit={addByUrl}>
            <h3>লিংক দিয়ে যোগ করুন</h3>
            <input placeholder="ছবির লিংক (https://…)" value={add.url} onChange={(e) => setAdd({ ...add, url: e.target.value })} required />
            <input placeholder="শিরোনাম" value={add.title} onChange={(e) => setAdd({ ...add, title: e.target.value })} />
            <input placeholder="ক্যাপশন — ছবির সাথে মিলিয়ে লিখুন" value={add.caption} onChange={(e) => setAdd({ ...add, caption: e.target.value })} />
            <input type="date" value={add.takenAt} onChange={(e) => setAdd({ ...add, takenAt: e.target.value })} />
            <select value={add.type} onChange={(e) => setAdd({ ...add, type: e.target.value })}>
              <option value="photo">ছবি</option>
              <option value="video">ভিডিও</option>
            </select>
            <button type="submit">যোগ করুন</button>
          </form>
          <form className="card" onSubmit={bulkAdd}>
            <h3>একসাথে অনেক লিংক (বাল্ক)</h3>
            <p className="muted">প্রতি লাইনে একটি লিংক লিখুন। ডুপ্লিকেট লিংকগুলো বাদ দিয়ে বাকিগুলো যোগ হবে।</p>
            <textarea rows={5} placeholder={'https://…\nhttps://…'} value={bulk} onChange={(e) => setBulk(e.target.value)} />
            <button type="submit">বাল্ক যোগ করুন</button>
          </form>
        </div>
      ) : null}

      {tab === 'review' ? (
        <div>
          <div className="chips">
            {['', 'visible', 'hidden', 'flagged'].map((s) => (
              <button key={s} className={statusFilter === s ? 'on' : ''} onClick={() => setStatusFilter(s)}>
                {s === '' ? 'সব' : s === 'visible' ? 'দেখা যাচ্ছে' : s === 'hidden' ? 'লুকানো' : 'ফ্ল্যাগ করা'}
              </button>
            ))}
          </div>
          <div className="admin-list">
            {all.map((p) => (
              <div key={p._id} className="admin-item">
                {p.type === 'video' ? <video src={p.url} muted /> : <img src={p.thumbUrl || p.url} alt={p.caption || p.title} loading="lazy" />}
                <div>
                  <b>{p.title || 'ছবি'}</b>
                  <span className="muted"> · {bnDate(p.takenAt)} · {p.status === 'visible' ? 'দেখা যাচ্ছে' : p.status === 'hidden' ? 'লুকানো' : 'ফ্ল্যাগ করা'} {p.flagReason ? `(${FLAG_BN[p.flagReason]})` : ''}</span>
                  <p>{p.caption || 'ক্যাপশন নেই — ছবির সাথে মিলিয়ে লিখুন'}</p>
                  {editId === p._id ? (
                    <div className="edit-form">
                      <input placeholder="শিরোনাম" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
                      <textarea rows={2} placeholder="ক্যাপশন — ছবিতে যা দেখা যায় তা-ই লিখুন" value={edit.caption} onChange={(e) => setEdit({ ...edit, caption: e.target.value })} />
                      <input type="date" value={edit.takenAt} onChange={(e) => setEdit({ ...edit, takenAt: e.target.value })} />
                      <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                        <option value="visible">দেখা যাবে</option>
                        <option value="hidden">লুকানো</option>
                        <option value="flagged">ফ্ল্যাগ করা</option>
                      </select>
                      <select value={edit.flagReason} onChange={(e) => setEdit({ ...edit, flagReason: e.target.value })}>
                        <option value="">কারণ নেই</option>
                        <option value="blurry">অস্পষ্ট</option>
                        <option value="unwanted">অযাচিত</option>
                        <option value="duplicate">ডুপ্লিকেট</option>
                        <option value="other">অন্যান্য</option>
                      </select>
                      <input placeholder="মন্তব্য (ঐচ্ছিক)" value={edit.flagNote} onChange={(e) => setEdit({ ...edit, flagNote: e.target.value })} />
                      <button onClick={() => saveEdit(p)}>সেভ</button>
                      <button className="ghost" onClick={() => setEditId(null)}>বাতিল</button>
                    </div>
                  ) : (
                    <div className="row">
                      <button onClick={() => startEdit(p)}>এডিট</button>
                      <button onClick={() => flagPhoto(p, 'blurry')}>অস্পষ্ট</button>
                      <button onClick={() => flagPhoto(p, 'unwanted')}>অযাচিত</button>
                      {p.status !== 'visible' ? <button onClick={() => setStatus(p, 'visible')}>ফেরত আনুন</button> : <button onClick={() => setStatus(p, 'hidden')}>লুকান</button>}
                      <button className="danger" onClick={() => removePhoto(p)}>মুছুন</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {all.length === 0 ? <p className="muted">এখনো কোনো ছবি নেই — ওপরের "ছবি যোগ করুন" ট্যাব থেকে যোগ করুন।</p> : null}
          </div>
        </div>
      ) : null}

      {tab === 'pass' ? (
        <form className="card" onSubmit={changePass}>
          <h3>পাসওয়ার্ড বদলান</h3>
          <input type="password" placeholder="নতুন পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর)" value={newPass} onChange={(e) => setNewPass(e.target.value)} required />
          <button type="submit">বদলান</button>
        </form>
      ) : null}
    </div>
  );
}

// ---------- মূল অ্যাপ ----------
export default function App() {
  const [route, setRoute] = useState(window.location.pathname === '/admin' ? 'admin' : 'gallery');
  const [photos, setPhotos] = useState([]);
  const [total, setTotal] = useState(0);
  const [isSeed, setIsSeed] = useState(false);
  const [year, setYear] = useState(null);
  const [years, setYears] = useState(YEARS);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [lb, setLb] = useState(-1);
  const sentinel = useRef(null);

  const load = useCallback(async (y, query, pg, append) => {
    setLoading(true);
    try {
      const data = await fetchPhotos(y, query, pg);
      setPhotos((prev) => (append ? [...prev, ...data.photos] : data.photos));
      setTotal(data.total);
      setPages(data.pages || 1);
      setIsSeed(!!data.seed);
    } catch (e) {
      // API না চললে নমুনা ছবি দেখাও
      let list = [...seedPhotos].sort((a, b) => new Date(a.takenAt) - new Date(b.takenAt));
      if (y) list = list.filter((p) => p.year === y);
      if (query) list = list.filter((p) => (p.title + ' ' + p.caption).includes(query));
      setPhotos(list); setTotal(list.length); setPages(1); setIsSeed(true);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchYears().then(setYears).catch(() => {}); }, []);
  useEffect(() => { setPage(1); load(year, q, 1, false); }, [year, q, load]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const obs = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loading && page < pages) {
        const next = page + 1;
        setPage(next);
        load(year, q, next, true);
      }
    }, { rootMargin: '600px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [loading, page, pages, year, q, load]);

  const nav = useCallback((d) => {
    setLb((i) => (i + d + photos.length) % photos.length);
  }, [photos.length]);

  if (route === 'admin') return <AdminPanel onBack={() => setRoute('gallery')} />;

  return (
    <div>
      <header className="header">
        <div className="brand" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <span className="brand-en">{SITE_NAME_EN}</span>
          <span className="brand-bn">{SITE_NAME_BN}</span>
        </div>
        <button className="ghost" onClick={() => setRoute('admin')}>অ্যাডমিন</button>
      </header>

      <section className="hero">
        <h1>{SITE_NAME_EN}</h1>
        <p className="hero-bn">{SITE_NAME_BN}</p>
        <p className="hero-sub">সিয়াম ও জ্যোতির গল্প — ২০১৯ থেকে ২০২৬, তারিখ অনুযায়ী সাজানো ছবি ও ভিডিও</p>
        <p className="muted">{bnNum(total)}টি ছবি ও ভিডিও</p>
      </section>

      {isSeed ? (
        <div className="seed-banner">
          এখন নমুনা ছবি দেখাচ্ছে ({bnNum(photos.length)}টি) — সিয়ামের আসল ছবিগুলো এখনো যোগ হয়নি।
          অ্যাডমিন থেকে ছবি যোগ করলেই নমুনা ছবিগুলো সরে যাবে।
        </div>
      ) : null}

      <div className="filters">
        <input className="search" placeholder="ক্যাপশন বা শিরোনাম খুঁজুন…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips">
          <button className={year === null ? 'on' : ''} onClick={() => setYear(null)}>সব</button>
          {years.map((y) => (
            <button key={y} className={year === y ? 'on' : ''} onClick={() => setYear(y)}>{bnNum(y)}</button>
          ))}
        </div>
      </div>

      <main className="masonry">
        {photos.map((p, i) => (
          <figure key={p._id || i} className="tile" onClick={() => setLb(i)}>
            {p.type === 'video' ? (
              <video src={p.url} muted preload="metadata" playsInline poster={p.thumbUrl && p.thumbUrl !== p.url ? p.thumbUrl : undefined} />
            ) : (
              <img src={p.thumbUrl || p.url} alt={p.caption || p.title || 'ছবি'} loading="lazy" />
            )}
            {p.type === 'video' ? <span className="play">▶ ভিডিও</span> : null}
            <figcaption>
              <b>{p.title || 'ছবি'}</b>
              {p.caption ? <span>{p.caption}</span> : null}
              <span className="muted">{bnDate(p.takenAt)}</span>
            </figcaption>
          </figure>
        ))}
      </main>

      {photos.length === 0 && !loading ? <p className="empty">এই সালে কোনো ছবি নেই।</p> : null}
      {loading ? <p className="empty">লোড হচ্ছে…</p> : null}
      <div ref={sentinel} />
      {page < pages ? (
        <div className="more"><button onClick={() => { const n = page + 1; setPage(n); load(year, q, n, true); }}>আরও ছবি দেখুন</button></div>
      ) : null}

      <footer className="footer">
        <b>{SITE_NAME_EN} · {SITE_NAME_BN}</b>
        <span className="muted">সিয়াম ও জ্যোতির ছবির গল্প — ডুপ্লিকেট, অস্পষ্ট ও অযাচিত ছবি বাদ দিয়ে সাজানো</span>
      </footer>

      {lb >= 0 ? <Lightbox photos={photos} idx={lb} onClose={() => setLb(-1)} onNav={nav} /> : null}
    </div>
  );
}
