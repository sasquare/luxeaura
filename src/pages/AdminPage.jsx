import { useState, useEffect } from 'react'
import { auth, db, isFirebaseReady } from '../firebase'
import {
  signInWithEmailAndPassword, signOut, onAuthStateChanged,
} from 'firebase/auth'
import {
  collection, query, orderBy, onSnapshot,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp, setDoc, getDoc,
} from 'firebase/firestore'
import {
  CATEGORIES, BASE_TYPES,
  DEFAULT_BOTTLE_SIZES, DEFAULT_LONGEVITY_HOURS,
  SCENT_FAMILIES, formatLongevity,
} from '../constants'

// ─── helpers ─────────────────────────────────────────────────────────────────
function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{ borderColor: '#D4AF37', borderTopColor: 'transparent' }} />
    </div>
  )
}

// ─── Login form ───────────────────────────────────────────────────────────────
function LoginForm() {
  const [email, setEmail] = useState('')
  const [pass,  setPass]  = useState('')
  const [err,   setErr]   = useState('')
  const [busy,  setBusy]  = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!isFirebaseReady || !auth) { setErr('Firebase not configured.'); return }
    setBusy(true)
    try {
      await signInWithEmailAndPassword(auth, email, pass)
    } catch {
      setErr('Invalid email or password.')
    }
    setBusy(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'linear-gradient(135deg, #0B0B0B, #111111)' }}>
      <div className="bg-white rounded-2xl p-8 w-full max-w-sm shadow-2xl">
        <h1 className="text-2xl font-bold text-center mb-6"
          style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
          LuxeAura Admin
        </h1>
        {err && <p className="text-sm text-red-600 mb-4 text-center">{err}</p>}
        <form onSubmit={submit} className="space-y-4">
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required
            className="w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2"
            style={{ borderColor: '#e2d9c0', '--tw-ring-color': '#D4AF37' }}
            placeholder="Admin email" />
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} required
            className="w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2"
            style={{ borderColor: '#e2d9c0', '--tw-ring-color': '#D4AF37' }}
            placeholder="Password" />
          <button type="submit" disabled={busy}
            className="w-full py-3 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
            {busy ? 'Signing in…' : 'Sign In ✦'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ─── Shared input styles ──────────────────────────────────────────────────────
const inp  = 'w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2'
const inpS = { borderColor: '#e2d9c0', '--tw-ring-color': '#D4AF37' }
const lbl  = 'block text-xs font-medium mb-1.5'

function StepCard({ num, title, children }) {
  return (
    <div className="bg-white rounded-2xl p-5" style={{ border: '1px solid #e2d9c0' }}>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
          style={{ background: '#0B0B0B' }}>
          {num}
        </div>
        <h4 className="font-semibold text-sm"
          style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
          {title}
        </h4>
      </div>
      {children}
    </div>
  )
}

// ─── Product form (10-step workflow) ─────────────────────────────────────────
function ProductForm({ initial, globalSizes, globalLongevity, onSave, onCancel }) {
  const buildForm = (p) => {
    if (!p) return {
      name: '', description: '', imageUrl: '',
      category: CATEGORIES[0], scentFamily: '', baseType: BASE_TYPES[0],
      topNotes: '', middleNotes: '', baseNotes: '',
      longevityHours: '', useCustomLongevity: false, customHours: '',
      selectedSizeIds: [], sizeData: {},
      available: true, featured: false,
    }
    const selectedSizeIds = (p.sizes || []).map(s => s.sizeId || s.id).filter(Boolean)
    const sizeData = {}
    ;(p.sizes || []).forEach(s => {
      const id = s.sizeId || s.id
      if (id) sizeData[id] = { price: s.price ?? '', stock: s.stock ?? '' }
    })
    const lon = p.longevity
    const isNumeric = lon !== '' && lon !== null && lon !== undefined && !isNaN(Number(lon))
    const globalMatch = isNumeric && globalLongevity.includes(Number(lon))
    return {
      name:         p.name         || '',
      description:  p.description  || '',
      imageUrl:     p.imageUrl     || '',
      category:     p.category     || CATEGORIES[0],
      scentFamily:  p.scentFamily  || '',
      baseType:     p.baseType     || BASE_TYPES[0],
      topNotes:     p.topNotes     || p.scentNotes || '',
      middleNotes:  p.middleNotes  || '',
      baseNotes:    p.baseNotes    || '',
      longevityHours: globalMatch ? Number(lon) : '',
      useCustomLongevity: isNumeric && !globalMatch,
      customHours: (isNumeric && !globalMatch) ? String(lon) : '',
      selectedSizeIds,
      sizeData,
      available:    p.available !== false,
      featured:     p.featured    || false,
    }
  }

  const [form, setForm]       = useState(() => buildForm(initial))
  const [saving, setSaving]   = useState(false)
  const [uploading, setUploading] = useState(false)

  const toggleSize = (sizeId) => {
    setForm(f => {
      const on = f.selectedSizeIds.includes(sizeId)
      const newIds = on
        ? f.selectedSizeIds.filter(id => id !== sizeId)
        : [...f.selectedSizeIds, sizeId]
      const newData = { ...f.sizeData }
      if (!on && !newData[sizeId]) newData[sizeId] = { price: '', stock: '' }
      return { ...f, selectedSizeIds: newIds, sizeData: newData }
    })
  }

  const setSizeField = (sizeId, field, val) =>
    setForm(f => ({
      ...f,
      sizeData: { ...f.sizeData, [sizeId]: { ...(f.sizeData[sizeId] || {}), [field]: val } }
    }))

  const handleUpload = async (file) => {
    const url   = import.meta.env.VITE_UPLOAD_URL
    const token = import.meta.env.VITE_UPLOAD_TOKEN || ''
    if (!url || !file) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('image', file)
      fd.append('token', token)
      const res = await fetch(url, { method: 'POST', body: fd })
      const data = await res.json()
      if (data?.url) {
        setForm(f => ({ ...f, imageUrl: data.url.replace(/^http:\/\//, 'https://') }))
      } else {
        alert('Upload failed: ' + (data?.error || 'Unknown error'))
      }
    } catch {
      alert('Upload failed. Check your connection and try again.')
    }
    setUploading(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)

    const finalLongevity = form.useCustomLongevity
      ? (form.customHours !== '' ? Number(form.customHours) : null)
      : (form.longevityHours !== '' ? Number(form.longevityHours) : null)

    const sizes = form.selectedSizeIds.map(id => {
      const gs = globalSizes.find(s => s.id === id)
      const d  = form.sizeData[id] || {}
      return {
        sizeId: id,
        label:  gs?.label || id,
        price:  d.price !== '' ? Number(d.price) : 0,
        stock:  d.stock !== '' ? Number(d.stock) : 0,
      }
    })

    // Derive a summary price (lowest non-zero size price, or null)
    const pricedSizes = sizes.filter(s => s.price > 0)
    const price = pricedSizes.length > 0
      ? Math.min(...pricedSizes.map(s => s.price))
      : null

    // Merge top/middle/base into legacy scentNotes for catalog compatibility
    const scentNotes = [form.topNotes, form.middleNotes, form.baseNotes]
      .map(n => n.trim()).filter(Boolean).join(', ')

    await onSave({
      name:        form.name.trim(),
      description: form.description.trim(),
      imageUrl:    form.imageUrl.trim(),
      category:    form.category,
      scentFamily: form.scentFamily,
      baseType:    form.baseType,
      topNotes:    form.topNotes.trim(),
      middleNotes: form.middleNotes.trim(),
      baseNotes:   form.baseNotes.trim(),
      scentNotes,
      longevity:   finalLongevity,
      sizes,
      price,
      available:   form.available,
      featured:    form.featured,
    })
    setSaving(false)
  }

  const hasUpload = !!import.meta.env.VITE_UPLOAD_URL

  return (
    <form onSubmit={submit} className="space-y-4">

      {/* ── Step 1: Name & Description ── */}
      <StepCard num="1" title="Product Name & Description">
        <div className="space-y-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Product Name *</label>
            <input value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              required className={inp} style={inpS}
              placeholder="e.g. Rose Oud Elixir" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Description</label>
            <textarea value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              rows={3} className={inp} style={inpS}
              placeholder="Describe this fragrance — story, mood, occasion…" />
          </div>
        </div>
      </StepCard>

      {/* ── Step 2: Image ── */}
      <StepCard num="2" title="Product Image">
        {form.imageUrl && (
          <div className="mb-3 rounded-xl overflow-hidden flex items-center justify-center"
            style={{ height: '140px', background: '#F0EBE0' }}>
            <img src={form.imageUrl} alt="Preview"
              className="h-full w-full object-contain" />
          </div>
        )}
        {hasUpload && (
          <div className="mb-3">
            <label className={lbl} style={{ color: '#0B0B0B' }}>Upload Photo</label>
            <label className="flex items-center justify-center gap-2 cursor-pointer px-4 py-2.5 rounded-xl text-sm font-medium transition-all w-full"
              style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
              {uploading ? '⏳ Uploading…' : '📷 Choose Photo to Upload'}
              <input type="file" accept="image/*" className="hidden"
                disabled={uploading}
                onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])} />
            </label>
          </div>
        )}
        <div>
          <label className={lbl} style={{ color: '#0B0B0B' }}>
            {hasUpload ? 'Or paste image URL' : 'Image URL'}
          </label>
          <input value={form.imageUrl}
            onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
            className={inp} style={inpS}
            placeholder="https://i.ibb.co/…" />
        </div>
      </StepCard>

      {/* ── Step 3: Category, Scent Family, Base Type ── */}
      <StepCard num="3" title="Category & Scent Family">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Category</label>
            <select value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              className={inp} style={inpS}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Scent Family</label>
            <select value={form.scentFamily}
              onChange={e => setForm(f => ({ ...f, scentFamily: e.target.value }))}
              className={inp} style={inpS}>
              <option value="">— Select —</option>
              {SCENT_FAMILIES.map(sf => <option key={sf}>{sf}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Base Type</label>
            <select value={form.baseType}
              onChange={e => setForm(f => ({ ...f, baseType: e.target.value }))}
              className={inp} style={inpS}>
              {BASE_TYPES.map(b => <option key={b}>{b}</option>)}
            </select>
          </div>
        </div>
      </StepCard>

      {/* ── Step 4: Scent Notes ── */}
      <StepCard num="4" title="Scent Notes">
        <div className="space-y-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Top Notes</label>
            <input value={form.topNotes}
              onChange={e => setForm(f => ({ ...f, topNotes: e.target.value }))}
              className={inp} style={inpS}
              placeholder="e.g. Bergamot, Lemon, Green Apple" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Middle Notes (Heart)</label>
            <input value={form.middleNotes}
              onChange={e => setForm(f => ({ ...f, middleNotes: e.target.value }))}
              className={inp} style={inpS}
              placeholder="e.g. Rose, Jasmine, Oud" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Base Notes</label>
            <input value={form.baseNotes}
              onChange={e => setForm(f => ({ ...f, baseNotes: e.target.value }))}
              className={inp} style={inpS}
              placeholder="e.g. Musk, Amber, Sandalwood" />
          </div>
        </div>
      </StepCard>

      {/* ── Step 5: Longevity ── */}
      <StepCard num="5" title="Estimated Longevity">
        <p className="text-xs mb-3" style={{ color: '#7a6a3a' }}>
          How long does this fragrance typically last?
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          {globalLongevity.map(h => (
            <button type="button" key={h}
              onClick={() => setForm(f => ({
                ...f,
                longevityHours: f.longevityHours === h ? '' : h,
                useCustomLongevity: false, customHours: '',
              }))}
              className="px-3 py-1.5 rounded-full text-xs font-medium transition-all"
              style={form.longevityHours === h && !form.useCustomLongevity
                ? { background: '#0B0B0B', color: '#fff' }
                : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
              }>
              {formatLongevity(h)}
            </button>
          ))}
          <button type="button"
            onClick={() => setForm(f => ({
              ...f,
              longevityHours: '',
              useCustomLongevity: !f.useCustomLongevity,
              customHours: '',
            }))}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-all"
            style={form.useCustomLongevity
              ? { background: '#D4AF37', color: '#fff' }
              : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
            }>
            Custom…
          </button>
        </div>
        {form.useCustomLongevity && (
          <div className="flex items-center gap-3">
            <input type="number" min="0.5" step="0.5" value={form.customHours}
              onChange={e => setForm(f => ({ ...f, customHours: e.target.value }))}
              className={inp} style={inpS}
              placeholder="e.g. 36" />
            <span className="text-sm whitespace-nowrap" style={{ color: '#7a6a3a' }}>hours</span>
          </div>
        )}
        {(form.longevityHours !== '' || (form.useCustomLongevity && form.customHours)) && (
          <p className="text-xs mt-2 font-medium" style={{ color: '#D4AF37' }}>
            → Will display as: "{formatLongevity(
              form.useCustomLongevity ? form.customHours : form.longevityHours
            )}"
          </p>
        )}
      </StepCard>

      {/* ── Steps 6-8: Bottle Sizes, Prices, Stock ── */}
      <StepCard num="6–8" title="Bottle Sizes, Prices & Stock">
        {globalSizes.length === 0 ? (
          <p className="text-sm" style={{ color: '#7a6a3a' }}>
            No bottle sizes configured yet. Go to the{' '}
            <strong>Settings</strong> tab → <strong>Bottle Sizes</strong> to add sizes first.
          </p>
        ) : (
          <div className="space-y-3">
            <p className="text-xs" style={{ color: '#7a6a3a' }}>
              Select the sizes available for this product, then enter the price and stock quantity for each one.
            </p>
            {globalSizes.map(sz => {
              const selected = form.selectedSizeIds.includes(sz.id)
              const d = form.sizeData[sz.id] || {}
              return (
                <div key={sz.id}>
                  <button type="button" onClick={() => toggleSize(sz.id)}
                    className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl transition-all text-left"
                    style={selected
                      ? { background: '#0B0B0B', color: '#fff', border: '1px solid #0B0B0B' }
                      : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
                    }>
                    <div className="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0"
                      style={{ border: `2px solid ${selected ? '#D4AF37' : '#9a8a6a'}` }}>
                      {selected && (
                        <svg className="w-2.5 h-2.5" viewBox="0 0 12 10" fill="none">
                          <path d="M1 5l3 4L11 1" stroke="#D4AF37" strokeWidth="2.5"
                            strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </div>
                    <span className="text-sm font-medium">{sz.label}</span>
                    {selected && d.price && (
                      <span className="ml-auto text-xs opacity-70">
                        ₦{Number(d.price).toLocaleString()}
                        {d.stock ? ` · ${d.stock} in stock` : ''}
                      </span>
                    )}
                  </button>

                  {selected && (
                    <div className="grid grid-cols-2 gap-3 mt-2 ml-7"
                      style={{ paddingLeft: '16px', borderLeft: '2px solid #D4AF37' }}>
                      <div>
                        <label className={lbl} style={{ color: '#0B0B0B' }}>
                          Price for {sz.label} (₦)
                        </label>
                        <input type="number" min="0" value={d.price || ''}
                          onChange={e => setSizeField(sz.id, 'price', e.target.value)}
                          className={inp} style={inpS}
                          placeholder="e.g. 15000" />
                      </div>
                      <div>
                        <label className={lbl} style={{ color: '#0B0B0B' }}>
                          Stock qty
                        </label>
                        <input type="number" min="0" value={d.stock || ''}
                          onChange={e => setSizeField(sz.id, 'stock', e.target.value)}
                          className={inp} style={inpS}
                          placeholder="e.g. 10" />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </StepCard>

      {/* ── Step 9: Availability ── */}
      <StepCard num="9" title="Product Availability">
        <div className="space-y-4">
          <label className="flex items-center gap-4 cursor-pointer">
            <div
              onClick={() => setForm(f => ({ ...f, available: !f.available }))}
              className="w-10 h-6 rounded-full transition-colors relative flex-shrink-0"
              style={{ background: form.available ? '#22c55e' : '#e2d9c0' }}>
              <div className="absolute w-4 h-4 top-1 rounded-full bg-white shadow transition-all"
                style={{ left: form.available ? '22px' : '4px' }} />
            </div>
            <div>
              <p className="text-sm font-medium" style={{ color: '#0B0B0B' }}>
                {form.available ? 'Available for order' : 'Hidden / Out of stock'}
              </p>
              <p className="text-xs" style={{ color: '#7a6a3a' }}>
                {form.available
                  ? 'Customers can see and order this product.'
                  : 'Product is hidden from the catalog.'}
              </p>
            </div>
          </label>

          <label className="flex items-center gap-4 cursor-pointer">
            <div
              onClick={() => setForm(f => ({ ...f, featured: !f.featured }))}
              className="w-10 h-6 rounded-full transition-colors relative flex-shrink-0"
              style={{ background: form.featured ? '#D4AF37' : '#e2d9c0' }}>
              <div className="absolute w-4 h-4 top-1 rounded-full bg-white shadow transition-all"
                style={{ left: form.featured ? '22px' : '4px' }} />
            </div>
            <div>
              <p className="text-sm font-medium" style={{ color: '#0B0B0B' }}>Mark as Joy's Pick ✦</p>
              <p className="text-xs" style={{ color: '#7a6a3a' }}>
                Featured products are highlighted in the catalog.
              </p>
            </div>
          </label>
        </div>
      </StepCard>

      {/* ── Step 10: Save ── */}
      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={saving}
          className="flex-1 py-3 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
          {saving ? 'Saving…' : '10. Save Product ✦'}
        </button>
        <button type="button" onClick={onCancel}
          className="px-5 py-3 rounded-xl text-sm font-medium"
          style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
          Cancel
        </button>
      </div>
    </form>
  )
}

// ─── Bottle size manager ──────────────────────────────────────────────────────
function BottleSizeManager({ sizes, onSave }) {
  const [list, setList]     = useState(sizes)
  const [label, setLabel]   = useState('')
  const [ml, setMl]         = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => setList(sizes), [sizes])

  const addSize = () => {
    const trimmed = label.trim()
    if (!trimmed) return
    const id = trimmed.toLowerCase().replace(/\s+/g, '')
    if (list.find(s => s.id === id)) { alert('A size with this label already exists.'); return }
    const newList = [...list, { id, label: trimmed, ml: ml ? Number(ml) : null }]
    setList(newList)
    setLabel('')
    setMl('')
  }

  const removeSize = (id) => {
    if (!confirm('Remove this size? Existing products and orders with this size are not affected.')) return
    setList(prev => prev.filter(s => s.id !== id))
  }

  const save = async () => {
    if (!isFirebaseReady || !db) return
    setSaving(true)
    await setDoc(doc(db, 'config', 'bottle_sizes'), { sizes: list })
    setSaving(false)
    onSave(list)
  }

  return (
    <div className="bg-white rounded-2xl p-6" style={{ border: '1px solid #e2d9c0' }}>
      <h3 className="font-semibold mb-1"
        style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
        Bottle Sizes
      </h3>
      <p className="text-xs mb-5" style={{ color: '#7a6a3a' }}>
        These sizes appear as options when creating or editing products.
        Removing a size does not affect existing products or customer orders.
      </p>

      {/* Current sizes */}
      <div className="flex flex-wrap gap-2 mb-5">
        {list.map(sz => (
          <div key={sz.id}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm"
            style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
            <span className="font-medium">{sz.label}</span>
            {sz.ml && <span className="text-xs opacity-60">({sz.ml}ml)</span>}
            <button type="button" onClick={() => removeSize(sz.id)}
              className="ml-1 w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-100 transition-colors"
              style={{ color: '#dc2626' }}>
              ×
            </button>
          </div>
        ))}
        {list.length === 0 && (
          <p className="text-xs" style={{ color: '#9a8a6a' }}>No sizes yet. Add one below.</p>
        )}
      </div>

      {/* Add new size */}
      <div className="flex gap-2 items-end flex-wrap">
        <div className="flex-1 min-w-[120px]">
          <label className={lbl} style={{ color: '#0B0B0B' }}>Size label *</label>
          <input value={label} onChange={e => setLabel(e.target.value)}
            className={inp} style={inpS} placeholder="e.g. 30ml"
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addSize())} />
        </div>
        <div className="w-28">
          <label className={lbl} style={{ color: '#0B0B0B' }}>Volume (ml)</label>
          <input type="number" min="1" value={ml} onChange={e => setMl(e.target.value)}
            className={inp} style={inpS} placeholder="30" />
        </div>
        <button type="button" onClick={addSize}
          className="px-4 py-2.5 rounded-xl text-sm font-medium flex-shrink-0"
          style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
          + Add
        </button>
      </div>

      <div className="mt-5 flex justify-end">
        <button type="button" onClick={save} disabled={saving}
          className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
          {saving ? 'Saving…' : 'Save Changes ✦'}
        </button>
      </div>
    </div>
  )
}

// ─── Longevity manager ────────────────────────────────────────────────────────
function LongevityManager({ options, onSave }) {
  const [list, setList]     = useState(options)
  const [hours, setHours]   = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => setList(options), [options])

  const addOption = () => {
    const h = Number(hours)
    if (!h || h <= 0) return
    if (list.includes(h)) { alert('This longevity option already exists.'); return }
    const newList = [...list, h].sort((a, b) => a - b)
    setList(newList)
    setHours('')
  }

  const removeOption = (h) => {
    if (!confirm(`Remove "${formatLongevity(h)}"? Existing products are not affected.`)) return
    setList(prev => prev.filter(o => o !== h))
  }

  const save = async () => {
    if (!isFirebaseReady || !db) return
    setSaving(true)
    await setDoc(doc(db, 'config', 'longevity_options'), { hours: list })
    setSaving(false)
    onSave(list)
  }

  return (
    <div className="bg-white rounded-2xl p-6" style={{ border: '1px solid #e2d9c0' }}>
      <h3 className="font-semibold mb-1"
        style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
        Longevity Options
      </h3>
      <p className="text-xs mb-5" style={{ color: '#7a6a3a' }}>
        Predefined longevity choices (stored in hours). Removing an option does not affect
        existing products. Administrators can also enter a custom value per product.
      </p>

      <div className="flex flex-wrap gap-2 mb-5">
        {list.map(h => (
          <div key={h}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm"
            style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
            <span className="font-medium">{formatLongevity(h)}</span>
            <span className="text-xs opacity-50">({h}h)</span>
            <button type="button" onClick={() => removeOption(h)}
              className="ml-1 w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-100 transition-colors"
              style={{ color: '#dc2626' }}>
              ×
            </button>
          </div>
        ))}
        {list.length === 0 && (
          <p className="text-xs" style={{ color: '#9a8a6a' }}>No options yet. Add one below.</p>
        )}
      </div>

      <div className="flex gap-2 items-end">
        <div className="flex-1">
          <label className={lbl} style={{ color: '#0B0B0B' }}>Hours *</label>
          <input type="number" min="0.5" step="0.5" value={hours}
            onChange={e => setHours(e.target.value)}
            className={inp} style={inpS} placeholder="e.g. 24"
            onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addOption())} />
        </div>
        <button type="button" onClick={addOption}
          className="px-4 py-2.5 rounded-xl text-sm font-medium flex-shrink-0"
          style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
          + Add
        </button>
      </div>

      <div className="mt-5 flex justify-end">
        <button type="button" onClick={save} disabled={saving}
          className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
          style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
          {saving ? 'Saving…' : 'Save Changes ✦'}
        </button>
      </div>
    </div>
  )
}

// ─── Main admin panel ─────────────────────────────────────────────────────────
export default function AdminPage() {
  const [user,          setUser]         = useState(null)
  const [authReady,     setAuthReady]    = useState(false)
  const [tab,           setTab]          = useState('products')
  const [settingsTab,   setSettingsTab]  = useState('sizes')
  const [products,      setProducts]     = useState([])
  const [orders,        setOrders]       = useState([])
  const [requests,      setRequests]     = useState([])
  const [blogPosts,     setBlogPosts]    = useState([])
  const [blogForm,      setBlogForm]     = useState({ title: '', excerpt: '' })
  const [blogSaving,    setBlogSaving]   = useState(false)
  const [editProd,      setEditProd]     = useState(null)
  const [addMode,       setAddMode]      = useState(false)
  const [globalSizes,   setGlobalSizes]  = useState([])
  const [globalLongevity, setGlobalLongevity] = useState([])

  useEffect(() => {
    if (!isFirebaseReady || !auth) { setAuthReady(true); return }
    return onAuthStateChanged(auth, u => { setUser(u); setAuthReady(true) })
  }, [])

  // Load products, orders, requests, blog when logged in
  useEffect(() => {
    if (!user || !isFirebaseReady || !db) return
    const sortBy = (field) => (a, b) => (b[field]?.seconds ?? 0) - (a[field]?.seconds ?? 0)
    const subs = [
      onSnapshot(collection(db, 'products'), s => {
        const all = s.docs.map(d => ({ id: d.id, ...d.data() }))
        all.sort(sortBy('createdAt'))
        setProducts(all)
      }),
      onSnapshot(query(collection(db, 'orders'),          orderBy('createdAt', 'desc')),
        s => setOrders(s.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(query(collection(db, 'perfume_requests'), orderBy('createdAt', 'desc')),
        s => setRequests(s.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(query(collection(db, 'blog_posts'),       orderBy('createdAt', 'desc')),
        s => setBlogPosts(s.docs.map(d => ({ id: d.id, ...d.data() })))),
    ]
    return () => subs.forEach(u => u())
  }, [user])

  // Load global config (bottle sizes + longevity options)
  useEffect(() => {
    if (!user || !isFirebaseReady || !db) return

    getDoc(doc(db, 'config', 'bottle_sizes')).then(snap => {
      if (snap.exists()) {
        setGlobalSizes(snap.data().sizes || [])
      } else {
        setDoc(doc(db, 'config', 'bottle_sizes'), { sizes: DEFAULT_BOTTLE_SIZES })
        setGlobalSizes(DEFAULT_BOTTLE_SIZES)
      }
    })

    getDoc(doc(db, 'config', 'longevity_options')).then(snap => {
      if (snap.exists()) {
        setGlobalLongevity(snap.data().hours || [])
      } else {
        setDoc(doc(db, 'config', 'longevity_options'), { hours: DEFAULT_LONGEVITY_HOURS })
        setGlobalLongevity(DEFAULT_LONGEVITY_HOURS)
      }
    })
  }, [user])

  if (!authReady) return <Spinner />
  if (!user) return <LoginForm />

  // ── Handlers ──
  const saveProduct = async (data) => {
    if (!isFirebaseReady || !db) return
    if (editProd?.id) {
      await updateDoc(doc(db, 'products', editProd.id), { ...data, updatedAt: serverTimestamp() })
    } else {
      await addDoc(collection(db, 'products'), { ...data, createdAt: serverTimestamp() })
    }
    setEditProd(null)
    setAddMode(false)
  }

  const deleteProduct = async (id) => {
    if (!confirm('Delete this product permanently?') || !isFirebaseReady || !db) return
    await deleteDoc(doc(db, 'products', id))
  }

  const markOrderStatus = async (id, status) => {
    if (!isFirebaseReady || !db) return
    await updateDoc(doc(db, 'orders', id), { status })
  }

  const saveBlogPost = async (e) => {
    e.preventDefault()
    if (!isFirebaseReady || !db) return
    setBlogSaving(true)
    await addDoc(collection(db, 'blog_posts'), { ...blogForm, createdAt: serverTimestamp() })
    setBlogForm({ title: '', excerpt: '' })
    setBlogSaving(false)
  }

  const statusColor = {
    pending: '#D4AF37', confirmed: '#3b82f6', shipped: '#8b5cf6', delivered: '#22c55e',
  }

  const tabBtn = (t, label) => (
    <button key={t} onClick={() => setTab(t)}
      className="px-4 py-2 text-sm font-medium rounded-lg transition-all"
      style={tab === t
        ? { background: '#0B0B0B', color: '#fff' }
        : { color: '#0B0B0B' }
      }>
      {label}
    </button>
  )

  return (
    <div style={{ background: '#F7F3EA', minHeight: '100vh' }}>
      {/* Nav */}
      <div className="sticky top-0 z-50 shadow" style={{ background: '#111111' }}>
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <span className="font-bold text-base"
            style={{ fontFamily: "'Playfair Display', serif", color: '#D4AF37' }}>
            LuxeAura Admin
          </span>
          <div className="flex items-center gap-3">
            <span className="text-xs text-white/60 hidden sm:block">{user.email}</span>
            <button onClick={() => auth && signOut(auth)}
              className="text-xs px-3 py-1.5 rounded-lg"
              style={{ background: 'rgba(212,175,55,0.15)', color: '#D4AF37' }}>
              Sign Out
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Tabs */}
        <div className="flex flex-wrap gap-1 mb-8 bg-white rounded-xl p-1.5 inline-flex"
          style={{ border: '1px solid #e2d9c0' }}>
          {tabBtn('products', `Products (${products.length})`)}
          {tabBtn('orders',   `Orders (${orders.length})`)}
          {tabBtn('requests', `Requests (${requests.length})`)}
          {tabBtn('blog',     'Blog')}
          {tabBtn('settings', 'Settings ⚙')}
        </div>

        {/* ── Products ── */}
        {tab === 'products' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold"
                style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                Products
              </h2>
              {!addMode && !editProd && (
                <button onClick={() => setAddMode(true)}
                  className="px-4 py-2 rounded-xl text-white text-sm font-semibold"
                  style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
                  + Add Product
                </button>
              )}
            </div>

            {(addMode || editProd) && (
              <div className="mb-8">
                <h3 className="font-semibold mb-4"
                  style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                  {editProd ? 'Edit Product' : 'New Product'}
                </h3>
                <ProductForm
                  initial={editProd || null}
                  globalSizes={globalSizes}
                  globalLongevity={globalLongevity}
                  onSave={saveProduct}
                  onCancel={() => { setEditProd(null); setAddMode(false) }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map(p => {
                const displayPrice = p.sizes?.length > 0
                  ? `from ₦${Math.min(...p.sizes.filter(s => s.price > 0).map(s => s.price)).toLocaleString()}`
                  : p.price
                  ? `₦${Number(p.price).toLocaleString()}`
                  : 'No price'
                return (
                  <div key={p.id} className="bg-white rounded-2xl overflow-hidden"
                    style={{ border: '1px solid #e2d9c0' }}>
                    <div className="h-32" style={{ background: '#F0EBE0' }}>
                      {p.imageUrl
                        ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-2xl opacity-30">🌸</div>
                      }
                    </div>
                    <div className="p-4">
                      <p className="font-semibold text-sm mb-0.5"
                        style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                        {p.name} {p.featured && <span style={{ color: '#D4AF37' }}>✦</span>}
                        {p.available === false && (
                          <span className="ml-1 text-xs font-normal px-1.5 py-0.5 rounded"
                            style={{ background: '#fef2f2', color: '#dc2626' }}>
                            hidden
                          </span>
                        )}
                      </p>
                      <p className="text-xs mb-1" style={{ color: '#7a6a3a' }}>
                        {p.category}
                      </p>
                      <p className="text-xs font-semibold mb-3"
                        style={{ color: '#D4AF37', fontFamily: "'Playfair Display', serif" }}>
                        {displayPrice}
                      </p>
                      {p.sizes?.length > 0 && (
                        <p className="text-xs mb-3" style={{ color: '#9a8a6a' }}>
                          {p.sizes.length} size{p.sizes.length !== 1 ? 's' : ''}:&nbsp;
                          {p.sizes.map(s => s.label).join(', ')}
                        </p>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={() => { setEditProd(p); setAddMode(false); window.scrollTo(0, 0) }}
                          className="flex-1 py-1.5 rounded-lg text-xs font-medium"
                          style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
                          Edit
                        </button>
                        <button onClick={() => deleteProduct(p.id)}
                          className="flex-1 py-1.5 rounded-lg text-xs font-medium"
                          style={{ background: '#fff0f0', color: '#dc2626', border: '1px solid #fecaca' }}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
              {products.length === 0 && !addMode && (
                <div className="col-span-3 text-center py-16">
                  <p className="text-sm mb-4" style={{ color: '#7a6a3a' }}>No products yet.</p>
                  <button onClick={() => setAddMode(true)}
                    className="px-5 py-2.5 rounded-xl text-white text-sm font-semibold"
                    style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
                    + Add First Product
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Orders ── */}
        {tab === 'orders' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
              Orders
            </h2>
            <div className="space-y-4">
              {orders.map(o => (
                <div key={o.id} className="bg-white rounded-2xl p-5"
                  style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex flex-wrap gap-3 justify-between items-start mb-3">
                    <div>
                      <p className="font-semibold text-sm" style={{ color: '#0B0B0B' }}>{o.name}</p>
                      <p className="text-xs" style={{ color: '#7a6a3a' }}>
                        {o.phone} · {o.productName} · {o.size} × {o.qty}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium capitalize"
                      style={{
                        background: (statusColor[o.status] || '#9a9a9a') + '22',
                        color: statusColor[o.status] || '#9a9a9a',
                      }}>
                      {o.status}
                    </span>
                  </div>
                  {o.total && (
                    <p className="text-xs mb-3" style={{ color: '#0B0B0B' }}>
                      Total: ₦{Number(o.total).toLocaleString()}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {['confirmed', 'shipped', 'delivered'].map(s => (
                      <button key={s} onClick={() => markOrderStatus(o.id, s)}
                        className="px-3 py-1 rounded-lg text-xs font-medium capitalize transition-all"
                        style={o.status === s
                          ? { background: '#0B0B0B', color: '#fff' }
                          : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
                        }>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {orders.length === 0 && (
                <p className="text-sm text-center py-12" style={{ color: '#7a6a3a' }}>No orders yet.</p>
              )}
            </div>
          </div>
        )}

        {/* ── Requests ── */}
        {tab === 'requests' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
              Perfume Requests
            </h2>
            <div className="space-y-4">
              {requests.map(r => (
                <div key={r.id} className="bg-white rounded-2xl p-5"
                  style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex justify-between flex-wrap gap-2 mb-2">
                    <p className="font-semibold text-sm" style={{ color: '#0B0B0B' }}>{r.name}</p>
                    <p className="text-xs" style={{ color: '#D4AF37' }}>{r.phone}</p>
                  </div>
                  <p className="text-sm mb-2" style={{ color: '#4a4a2a' }}>{r.description}</p>
                  {(r.minPrice || r.maxPrice) && (
                    <p className="text-xs" style={{ color: '#7a6a3a' }}>
                      Budget: ₦{r.minPrice || '?'} – ₦{r.maxPrice || '?'}
                    </p>
                  )}
                </div>
              ))}
              {requests.length === 0 && (
                <p className="text-sm text-center py-12" style={{ color: '#7a6a3a' }}>No requests yet.</p>
              )}
            </div>
          </div>
        )}

        {/* ── Blog ── */}
        {tab === 'blog' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
              Blog Posts
            </h2>
            <div className="bg-white rounded-2xl p-6 mb-8" style={{ border: '1px solid #e2d9c0' }}>
              <h3 className="font-semibold mb-4"
                style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                New Post
              </h3>
              <form onSubmit={saveBlogPost} className="space-y-3">
                <input value={blogForm.title}
                  onChange={e => setBlogForm(f => ({ ...f, title: e.target.value }))} required
                  className="w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2"
                  style={inpS} placeholder="Post title *" />
                <textarea value={blogForm.excerpt}
                  onChange={e => setBlogForm(f => ({ ...f, excerpt: e.target.value }))} required rows={6}
                  className="w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2"
                  style={inpS} placeholder="Write your post (max 200 words)…" />
                <p className="text-xs" style={{ color: '#7a6a3a' }}>
                  Words: {blogForm.excerpt.trim().split(/\s+/).filter(Boolean).length} / 200
                </p>
                <button type="submit" disabled={blogSaving}
                  className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
                  {blogSaving ? 'Publishing…' : 'Publish Post ✦'}
                </button>
              </form>
            </div>
            <div className="space-y-4">
              {blogPosts.map(p => (
                <div key={p.id} className="bg-white rounded-2xl p-5"
                  style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <p className="font-semibold text-sm mb-1"
                        style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                        {p.title}
                      </p>
                      <p className="text-xs line-clamp-2" style={{ color: '#7a6a3a' }}>{p.excerpt}</p>
                    </div>
                    <button
                      onClick={() => confirm('Delete this post?') &&
                        deleteDoc(doc(db, 'blog_posts', p.id))}
                      className="text-xs px-3 py-1 rounded-lg flex-shrink-0"
                      style={{ background: '#fff0f0', color: '#dc2626', border: '1px solid #fecaca' }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {blogPosts.length === 0 && (
                <p className="text-sm text-center py-8" style={{ color: '#7a6a3a' }}>No posts yet.</p>
              )}
            </div>
          </div>
        )}

        {/* ── Settings ── */}
        {tab === 'settings' && (
          <div>
            <h2 className="text-xl font-bold mb-2"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
              Settings
            </h2>
            <p className="text-sm mb-6" style={{ color: '#7a6a3a' }}>
              Manage global options that appear across the product catalogue.
            </p>

            {/* Settings sub-tabs */}
            <div className="flex gap-1 mb-6 bg-white rounded-xl p-1 inline-flex"
              style={{ border: '1px solid #e2d9c0' }}>
              <button onClick={() => setSettingsTab('sizes')}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-all"
                style={settingsTab === 'sizes'
                  ? { background: '#0B0B0B', color: '#fff' }
                  : { color: '#0B0B0B' }
                }>
                Bottle Sizes
              </button>
              <button onClick={() => setSettingsTab('longevity')}
                className="px-4 py-2 text-sm font-medium rounded-lg transition-all"
                style={settingsTab === 'longevity'
                  ? { background: '#0B0B0B', color: '#fff' }
                  : { color: '#0B0B0B' }
                }>
                Longevity
              </button>
            </div>

            {settingsTab === 'sizes' && (
              <BottleSizeManager
                sizes={globalSizes}
                onSave={setGlobalSizes}
              />
            )}
            {settingsTab === 'longevity' && (
              <LongevityManager
                options={globalLongevity}
                onSave={setGlobalLongevity}
              />
            )}
          </div>
        )}
      </div>
    </div>
  )
}
