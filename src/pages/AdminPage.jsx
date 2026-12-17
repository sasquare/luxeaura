import { useState, useEffect } from 'react'
import { auth, db, isFirebaseReady } from '../firebase'
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth'
import {
  collection, query, orderBy, onSnapshot,
  addDoc, updateDoc, deleteDoc, doc, serverTimestamp,
  getDoc, setDoc,
} from 'firebase/firestore'
import {
  CATEGORIES, BASE_TYPES,
  DEFAULT_BOTTLE_SIZES, DEFAULT_LONGEVITY_HOURS,
  SCENT_FAMILIES, formatLongevity,
} from '../constants'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="w-8 h-8 rounded-full border-2 animate-spin"
        style={{ borderColor: '#D4AF37', borderTopColor: 'transparent' }} />
    </div>
  )
}

function StepCard({ num, title, children }) {
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6" style={{ border: '1px solid #e2d9c0' }}>
      <div className="flex items-center gap-3 mb-5">
        <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold"
          style={{ background: '#0B0B0B', color: '#D4AF37' }}>
          {num}
        </div>
        <h3 className="font-semibold" style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B', fontSize: '15px' }}>
          {title}
        </h3>
      </div>
      {children}
    </div>
  )
}

const inp = 'w-full border rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2'
const iSt = { borderColor: '#e2d9c0', '--tw-ring-color': '#D4AF37' }
const lbl = 'block text-xs font-medium mb-1'

// ─── Login ────────────────────────────────────────────────────────────────────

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
            className={inp} style={iSt} placeholder="Admin email" />
          <input type="password" value={pass} onChange={e => setPass(e.target.value)} required
            className={inp} style={iSt} placeholder="Password" />
          <button type="submit" disabled={busy}
            className="w-full py-3 rounded-xl text-white font-semibold text-sm hover:opacity-90 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
            {busy ? 'Signing in…' : 'Sign In ✦'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ─── Bottle Size Manager ──────────────────────────────────────────────────────

function BottleSizeManager({ sizes, onSave }) {
  const [list,   setList]   = useState(sizes)
  const [label,  setLabel]  = useState('')
  const [ml,     setMl]     = useState('')
  const [saving, setSaving] = useState(false)

  const add = () => {
    const rawLabel = label.trim()
    if (!rawLabel) return
    const derivedMl = ml || rawLabel.replace(/[^\d.]/g, '')
    if (!derivedMl) return
    const finalLabel = /ml$/i.test(rawLabel) ? rawLabel : `${rawLabel}ml`
    const id = finalLabel.toLowerCase().replace(/\s+/g, '')
    if (list.find(s => s.id === id)) return
    setList(l => [...l, { id, label: finalLabel, ml: Number(derivedMl) }])
    setLabel(''); setMl('')
  }

  const remove = (id) => setList(l => l.filter(s => s.id !== id))

  const save = async () => {
    setSaving(true)
    await onSave(list)
    setSaving(false)
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {list.map(s => (
          <div key={s.id} className="flex items-center justify-between px-4 py-2.5 rounded-xl"
            style={{ background: '#F0EBE0', border: '1px solid #e2d9c0' }}>
            <span className="text-sm font-medium" style={{ color: '#0B0B0B' }}>{s.label}</span>
            <span className="text-xs" style={{ color: '#7a6a3a' }}>{s.ml}ml</span>
            <button type="button" onClick={() => remove(s.id)}
              className="text-xs px-2 py-0.5 rounded" style={{ color: '#dc2626' }}>✕</button>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input value={label} onChange={e => setLabel(e.target.value)}
          className={inp} style={iSt} placeholder="Label (e.g. 75ml)" />
        <input type="number" value={ml} onChange={e => setMl(e.target.value)}
          className={inp} style={{ ...iSt, width: '90px', flex: 'none' }} placeholder="ml" />
        <button type="button" onClick={add}
          className="px-4 py-2 rounded-xl text-sm font-semibold flex-shrink-0"
          style={{ background: '#0B0B0B', color: '#D4AF37' }}>Add</button>
      </div>

      <button type="button" onClick={save} disabled={saving}
        className="w-full py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
        {saving ? 'Saving…' : 'Save Bottle Sizes ✦'}
      </button>
    </div>
  )
}

// ─── Longevity Manager ────────────────────────────────────────────────────────

function LongevityManager({ options, onSave }) {
  const [list,   setList]   = useState(options)
  const [custom, setCustom] = useState('')
  const [saving, setSaving] = useState(false)

  const add = () => {
    const h = Number(custom)
    if (!h || isNaN(h) || list.includes(h)) return
    setList(l => [...l, h].sort((a, b) => a - b))
    setCustom('')
  }

  const remove = (h) => setList(l => l.filter(x => x !== h))

  const save = async () => {
    setSaving(true)
    await onSave(list)
    setSaving(false)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {list.map(h => (
          <div key={h} className="flex items-center gap-1 px-3 py-1.5 rounded-full"
            style={{ background: '#F0EBE0', border: '1px solid #e2d9c0' }}>
            <span className="text-sm" style={{ color: '#0B0B0B' }}>{formatLongevity(h)}</span>
            <button type="button" onClick={() => remove(h)} className="text-xs ml-1" style={{ color: '#dc2626' }}>✕</button>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <input type="number" min="1" value={custom} onChange={e => setCustom(e.target.value)}
          className={inp} style={iSt} placeholder="Custom hours (e.g. 36)" />
        <button type="button" onClick={add}
          className="px-4 py-2 rounded-xl text-sm font-semibold flex-shrink-0"
          style={{ background: '#0B0B0B', color: '#D4AF37' }}>Add</button>
      </div>

      <button type="button" onClick={save} disabled={saving}
        className="w-full py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
        style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
        {saving ? 'Saving…' : 'Save Longevity Options ✦'}
      </button>
    </div>
  )
}

// ─── Build form state from an existing product ────────────────────────────────

function buildForm(p, globalSizes) {
  let selectedSizes = []

  if (Array.isArray(p.sizes) && p.sizes.length > 0) {
    if (typeof p.sizes[0] === 'object' && p.sizes[0].sizeId) {
      // New format
      selectedSizes = p.sizes.map(s => ({ ...s, price: s.price ?? '', stock: s.stock ?? '' }))
    } else {
      // Old format: array of strings → convert
      selectedSizes = p.sizes.map(sz => {
        const gs = globalSizes.find(g => g.id === sz || g.label === sz)
        return { sizeId: gs?.id || sz, label: gs?.label || sz, ml: gs?.ml || 0, price: p.price || '', stock: '' }
      })
    }
  }

  return {
    name:        p.name        || '',
    description: p.description || '',
    imageUrl:    p.imageUrl    || '',
    category:    p.category    || CATEGORIES[0],
    scentFamily: p.scentFamily || SCENT_FAMILIES[0],
    baseType:    p.baseType    || BASE_TYPES[0],
    topNotes:    p.topNotes    || '',
    middleNotes: p.middleNotes || '',
    baseNotes:   p.baseNotes   || p.scentNotes || '',
    longevity:   typeof p.longevity === 'number' ? p.longevity : '',
    customHours: '',
    useCustom:   false,
    sizes:       selectedSizes,
    available:   p.available !== false,
    featured:    p.featured    || false,
  }
}

function emptyForm() {
  return {
    name: '', description: '', imageUrl: '',
    category: CATEGORIES[0], scentFamily: SCENT_FAMILIES[0], baseType: BASE_TYPES[0],
    topNotes: '', middleNotes: '', baseNotes: '',
    longevity: '', customHours: '', useCustom: false,
    sizes: [], available: true, featured: false,
  }
}

// ─── Product Form (10 steps) ──────────────────────────────────────────────────

function ProductForm({ initial, globalSizes, globalLongevity, onSave, onCancel }) {
  const [form,          setForm]          = useState(initial ? buildForm(initial, globalSizes) : emptyForm())
  const [saving,        setSaving]        = useState(false)
  const [uploading,     setUploading]     = useState(false)
  const [uploadErr,     setUploadErr]     = useState('')
  const [customSizeInput, setCustomSizeInput] = useState('')
  const [showCustomSize,  setShowCustomSize]  = useState(false)

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }))

  // Toggle a size on/off
  const toggleSize = (gs) => {
    setForm(f => {
      const exists = f.sizes.find(s => s.sizeId === gs.id)
      if (exists) return { ...f, sizes: f.sizes.filter(s => s.sizeId !== gs.id) }
      return { ...f, sizes: [...f.sizes, { sizeId: gs.id, label: gs.label, ml: gs.ml, price: '', stock: '' }] }
    })
  }

  const addCustomSize = () => {
    const raw = customSizeInput.trim()
    if (!raw) return
    const derivedMl = raw.replace(/[^\d.]/g, '')
    if (!derivedMl) return
    const label = /ml$/i.test(raw) ? raw : `${raw}ml`
    const id = `custom_${label.toLowerCase()}`
    const gs = { id, label, ml: Number(derivedMl) }
    toggleSize(gs)
    setCustomSizeInput('')
    setShowCustomSize(false)
  }

  // Update price or stock for a selected size
  const updateSize = (sizeId, field, value) => {
    setForm(f => ({
      ...f,
      sizes: f.sizes.map(s => s.sizeId === sizeId ? { ...s, [field]: value } : s),
    }))
  }

  const handleUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true); setUploadErr('')
    try {
      const data = new FormData()
      data.append('image', file)
      data.append('token', '#*Joy1987')
      const res  = await fetch('/upload.php', { method: 'POST', body: data })
      const json = await res.json()
      if (json.url) set('imageUrl', json.url)
      else setUploadErr(json.error || 'Upload failed')
    } catch {
      setUploadErr('Upload failed — check server connection')
    }
    setUploading(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)

    const longevityVal = form.useCustom
      ? (Number(form.customHours) || null)
      : (form.longevity !== '' ? Number(form.longevity) : null)

    const sizes = form.sizes.map(s => ({
      sizeId: s.sizeId, label: s.label, ml: s.ml,
      price:  s.price  ? Number(s.price)  : null,
      stock:  s.stock  ? Number(s.stock)  : null,
    }))

    // Compute min price for backward-compat display on product cards
    const prices = sizes.map(s => s.price).filter(Boolean)
    const minPrice = prices.length ? Math.min(...prices) : null

    await onSave({
      name:        form.name,
      description: form.description,
      imageUrl:    form.imageUrl,
      category:    form.category,
      scentFamily: form.scentFamily,
      baseType:    form.baseType,
      topNotes:    form.topNotes,
      middleNotes: form.middleNotes,
      baseNotes:   form.baseNotes,
      longevity:   longevityVal,
      sizes,
      price:       minPrice,
      available:   form.available,
      featured:    form.featured,
    })
    setSaving(false)
  }

  const isSelected = (id) => !!form.sizes.find(s => s.sizeId === id)

  return (
    <form onSubmit={submit} className="space-y-4">

      {/* Step 1 — Name & Description */}
      <StepCard num="1" title="Product Name & Description">
        <div className="space-y-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Product Name *</label>
            <input value={form.name} onChange={e => set('name', e.target.value)} required
              className={inp} style={iSt} placeholder="e.g. Rose Oud Elixir" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Description</label>
            <textarea value={form.description} onChange={e => set('description', e.target.value)} rows={3}
              className={inp} style={iSt} placeholder="Brief story or character of this fragrance…" />
          </div>
        </div>
      </StepCard>

      {/* Step 2 — Image */}
      <StepCard num="2" title="Product Image">
        <div className="space-y-3">
          <label className="flex items-center gap-3 cursor-pointer px-4 py-2.5 rounded-xl border text-sm hover:opacity-80"
            style={{ borderColor: '#D4AF37', background: '#0B0B0B', color: '#D4AF37' }}>
            <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            {uploading ? 'Uploading…' : 'Upload Image from device'}
            <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>

          {form.imageUrl && (
            <div className="flex items-center gap-3 p-2 rounded-xl"
              style={{ background: '#F0EBE0', border: '1px solid #e2d9c0' }}>
              <img src={form.imageUrl} alt="preview" className="w-16 h-16 object-cover rounded-lg flex-shrink-0" />
              <p className="text-xs break-all flex-1" style={{ color: '#4a4a2a' }}>{form.imageUrl}</p>
              <button type="button" onClick={() => set('imageUrl', '')}
                className="text-xs px-2 py-1 rounded flex-shrink-0" style={{ color: '#cc3333' }}>✕</button>
            </div>
          )}
          {uploadErr && <p className="text-xs" style={{ color: '#cc3333' }}>{uploadErr}</p>}

          <input value={form.imageUrl} onChange={e => set('imageUrl', e.target.value)}
            className={inp} style={iSt} placeholder="Or paste image URL manually" />
        </div>
      </StepCard>

      {/* Step 3 — Category */}
      <StepCard num="3" title="Fragrance Category">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Category</label>
            <select value={form.category} onChange={e => set('category', e.target.value)}
              className={inp} style={iSt}>
              {CATEGORIES.map(c => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Scent Family</label>
            <select value={form.scentFamily} onChange={e => set('scentFamily', e.target.value)}
              className={inp} style={iSt}>
              {SCENT_FAMILIES.map(f => <option key={f}>{f}</option>)}
            </select>
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Base Type</label>
            <select value={form.baseType} onChange={e => set('baseType', e.target.value)}
              className={inp} style={iSt}>
              {BASE_TYPES.map(b => <option key={b}>{b}</option>)}
            </select>
          </div>
        </div>
      </StepCard>

      {/* Step 4 — Scent Notes */}
      <StepCard num="4" title="Scent Notes">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Top Notes</label>
            <input value={form.topNotes} onChange={e => set('topNotes', e.target.value)}
              className={inp} style={iSt} placeholder="e.g. Bergamot, Lemon" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Middle Notes</label>
            <input value={form.middleNotes} onChange={e => set('middleNotes', e.target.value)}
              className={inp} style={iSt} placeholder="e.g. Rose, Jasmine" />
          </div>
          <div>
            <label className={lbl} style={{ color: '#0B0B0B' }}>Base Notes</label>
            <input value={form.baseNotes} onChange={e => set('baseNotes', e.target.value)}
              className={inp} style={iSt} placeholder="e.g. Oud, Amber, Musk" />
          </div>
        </div>
      </StepCard>

      {/* Step 5 — Longevity */}
      <StepCard num="5" title="Estimated Longevity">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {globalLongevity.map(h => (
              <button key={h} type="button"
                onClick={() => { set('longevity', h); set('useCustom', false) }}
                className="px-3 py-1.5 rounded-full text-sm font-medium transition-all"
                style={!form.useCustom && form.longevity === h
                  ? { background: '#0B0B0B', color: '#D4AF37' }
                  : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
                }>
                {formatLongevity(h)}
              </button>
            ))}
            <button type="button"
              onClick={() => set('useCustom', true)}
              className="px-3 py-1.5 rounded-full text-sm font-medium transition-all"
              style={form.useCustom
                ? { background: '#D4AF37', color: '#0B0B0B' }
                : { background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }
              }>
              Custom
            </button>
          </div>
          {form.useCustom && (
            <div className="flex items-center gap-2">
              <input type="number" min="1" value={form.customHours}
                onChange={e => set('customHours', e.target.value)}
                className={inp} style={iSt} placeholder="Hours (e.g. 36)" />
              <span className="text-sm flex-shrink-0" style={{ color: '#7a6a3a' }}>hours</span>
            </div>
          )}
          {!form.useCustom && form.longevity !== '' && (
            <p className="text-xs" style={{ color: '#7a6a3a' }}>
              Will display as: <strong>{formatLongevity(form.longevity)}</strong>
            </p>
          )}
        </div>
      </StepCard>

      {/* Step 6 — Bottle Sizes */}
      <StepCard num="6" title="Available Bottle Sizes">
        {/* Dropdown picker */}
        <div className="flex gap-2 mb-3">
          <select
            value=""
            onChange={e => {
              if (e.target.value === 'custom') { setShowCustomSize(true); return }
              const ml = Number(e.target.value)
              if (!ml) return
              const label = `${ml}ml`
              const id = label.toLowerCase()
              if (!isSelected(id)) toggleSize({ id, label, ml })
            }}
            className={inp} style={{ ...iSt, flex: 1 }}
          >
            <option value="">— Select a size to add —</option>
            {[5,10,15,20,25,30,35,40,50,60,75,100,125,150,200,250,300,500,750,1000].map(ml => (
              <option key={ml} value={ml}>{ml}ml</option>
            ))}
            <option value="custom">✎ Enter custom size…</option>
          </select>
        </div>

        {/* Custom size input */}
        {showCustomSize && (
          <div className="flex items-center gap-2 mb-3">
            <input
              type="text" value={customSizeInput}
              onChange={e => setCustomSizeInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCustomSize())}
              className={inp} style={{ ...iSt, flex: 1 }}
              placeholder="e.g. 45 or 45ml" autoFocus />
            <button type="button" onClick={addCustomSize}
              className="px-4 py-2 rounded-xl text-sm font-semibold flex-shrink-0"
              style={{ background: '#0B0B0B', color: '#D4AF37' }}>Add</button>
            <button type="button" onClick={() => { setShowCustomSize(false); setCustomSizeInput('') }}
              className="px-3 py-2 rounded-xl text-sm flex-shrink-0"
              style={{ background: '#F0EBE0', color: '#7a6a3a' }}>Cancel</button>
          </div>
        )}

        {/* Selected sizes as removable chips */}
        {form.sizes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {form.sizes.map(s => (
              <span key={s.sizeId} className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium"
                style={{ background: '#0B0B0B', color: '#D4AF37', border: '1px solid #D4AF37' }}>
                {s.label}
                <button type="button" onClick={() => toggleSize({ id: s.sizeId, label: s.label, ml: s.ml })}
                  style={{ color: '#D4AF37', lineHeight: 1 }}>✕</button>
              </span>
            ))}
          </div>
        )}
        {form.sizes.length === 0 && (
          <p className="text-xs" style={{ color: '#9a8a60' }}>Select at least one size to set pricing.</p>
        )}
      </StepCard>

      {/* Step 7 — Pricing per size */}
      {form.sizes.length > 0 && (
        <StepCard num="7" title="Price per Size (₦)">
          <div className="space-y-3">
            {form.sizes.map(s => (
              <div key={s.sizeId} className="flex items-center gap-3">
                <span className="text-sm font-semibold w-16 flex-shrink-0"
                  style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                  {s.label}
                </span>
                <input
                  type="number" min="0"
                  value={s.price}
                  onChange={e => updateSize(s.sizeId, 'price', e.target.value)}
                  className={inp} style={iSt}
                  placeholder="e.g. 15000"
                />
              </div>
            ))}
          </div>
        </StepCard>
      )}

      {/* Step 8 — Stock */}
      {form.sizes.length > 0 && (
        <StepCard num="8" title="Stock Quantity per Size">
          <div className="space-y-3">
            {form.sizes.map(s => (
              <div key={s.sizeId} className="flex items-center gap-3">
                <span className="text-sm font-semibold w-16 flex-shrink-0"
                  style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                  {s.label}
                </span>
                <input
                  type="number" min="0"
                  value={s.stock}
                  onChange={e => updateSize(s.sizeId, 'stock', e.target.value)}
                  className={inp} style={iSt}
                  placeholder="Qty in stock"
                />
              </div>
            ))}
          </div>
        </StepCard>
      )}

      {/* Step 9 — Availability */}
      <StepCard num={form.sizes.length > 0 ? '9' : '7'} title="Product Availability">
        <div className="space-y-4">
          <Toggle
            on={form.available}
            onChange={v => set('available', v)}
            label="Product is available for sale"
            sub="When off, the product is hidden from the shop."
          />
          <Toggle
            on={form.featured}
            onChange={v => set('featured', v)}
            label="Mark as Joy's Pick (Curated)"
            sub="Featured products are highlighted on the shop."
          />
        </div>
      </StepCard>

      {/* Step 10 — Save */}
      <StepCard num={form.sizes.length > 0 ? '10' : '8'} title="Save Product">
        <div className="flex gap-3">
          <button type="submit" disabled={saving}
            className="flex-1 py-3 rounded-xl text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
            style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
            {saving ? 'Saving…' : 'Save Product ✦'}
          </button>
          <button type="button" onClick={onCancel}
            className="px-6 py-3 rounded-xl text-sm font-medium"
            style={{ background: '#F0EBE0', color: '#0B0B0B', border: '1px solid #e2d9c0' }}>
            Cancel
          </button>
        </div>
      </StepCard>

    </form>
  )
}

function Toggle({ on, onChange, label, sub }) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <div
        onClick={() => onChange(!on)}
        className="w-11 h-6 rounded-full transition-colors relative flex-shrink-0 mt-0.5"
        style={{ background: on ? '#0B0B0B' : '#e2d9c0' }}
      >
        <div
          className="absolute w-4 h-4 top-1 rounded-full bg-white shadow transition-all"
          style={{ left: on ? '24px' : '4px' }}
        />
      </div>
      <div>
        <p className="text-sm font-medium" style={{ color: '#0B0B0B' }}>{label}</p>
        {sub && <p className="text-xs mt-0.5" style={{ color: '#7a6a3a' }}>{sub}</p>}
      </div>
    </label>
  )
}

// ─── Main admin panel ─────────────────────────────────────────────────────────

export default function AdminPage() {
  const [user,      setUser]      = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [tab,       setTab]       = useState('products')
  const [settingsTab, setSettingsTab] = useState('sizes')

  const [products,  setProducts]  = useState([])
  const [orders,    setOrders]    = useState([])
  const [requests,  setRequests]  = useState([])
  const [blogPosts, setBlogPosts] = useState([])

  const [globalSizes,    setGlobalSizes]    = useState(DEFAULT_BOTTLE_SIZES)
  const [globalLongevity,setGlobalLongevity]= useState(DEFAULT_LONGEVITY_HOURS)

  const [editProd, setEditProd] = useState(null)  // null | product object | 'new'
  const [blogForm, setBlogForm] = useState({ title: '', excerpt: '' })
  const [blogSaving, setBlogSaving] = useState(false)

  // Auth listener
  useEffect(() => {
    if (!isFirebaseReady || !auth) { setAuthReady(true); return }
    return onAuthStateChanged(auth, u => { setUser(u); setAuthReady(true) })
  }, [])

  // Load data once logged in
  useEffect(() => {
    if (!user || !isFirebaseReady || !db) return

    // Products — plain collection + client-side sort (avoid orderBy excluding docs without createdAt)
    const unsubProds = onSnapshot(collection(db, 'products'), s => {
      const all = s.docs.map(d => ({ id: d.id, ...d.data() }))
      all.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0))
      setProducts(all)
    })

    const subs = [
      onSnapshot(query(collection(db, 'orders'),           orderBy('createdAt', 'desc')), s => setOrders(s.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(query(collection(db, 'perfume_requests'), orderBy('createdAt', 'desc')), s => setRequests(s.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(query(collection(db, 'blog_posts'),       orderBy('createdAt', 'desc')), s => setBlogPosts(s.docs.map(d => ({ id: d.id, ...d.data() })))),
    ]

    // Load admin config (bottle sizes + longevity), seed defaults if missing
    getDoc(doc(db, 'config', 'bottle_sizes')).then(snap => {
      if (snap.exists()) setGlobalSizes(snap.data().sizes || DEFAULT_BOTTLE_SIZES)
      else setDoc(doc(db, 'config', 'bottle_sizes'), { sizes: DEFAULT_BOTTLE_SIZES })
    })
    getDoc(doc(db, 'config', 'longevity_options')).then(snap => {
      if (snap.exists()) setGlobalLongevity(snap.data().hours || DEFAULT_LONGEVITY_HOURS)
      else setDoc(doc(db, 'config', 'longevity_options'), { hours: DEFAULT_LONGEVITY_HOURS })
    })

    return () => { unsubProds(); subs.forEach(u => u()) }
  }, [user])

  if (!authReady) return <Spinner />
  if (!user) return <LoginForm />

  // ── CRUD ────────────────────────────────────────────────────────────────────

  const saveProduct = async (data) => {
    if (!isFirebaseReady || !db) return
    if (editProd && editProd !== 'new' && editProd.id) {
      await updateDoc(doc(db, 'products', editProd.id), { ...data, updatedAt: serverTimestamp() })
    } else {
      await addDoc(collection(db, 'products'), { ...data, createdAt: serverTimestamp() })
    }
    setEditProd(null)
  }

  const deleteProduct = async (id) => {
    if (!confirm('Delete this product?') || !isFirebaseReady || !db) return
    await deleteDoc(doc(db, 'products', id))
  }

  const markOrder = async (id, status) => {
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

  const saveBottleSizes = async (sizes) => {
    if (!isFirebaseReady || !db) return
    await setDoc(doc(db, 'config', 'bottle_sizes'), { sizes })
    setGlobalSizes(sizes)
  }

  const saveLongevity = async (hours) => {
    if (!isFirebaseReady || !db) return
    await setDoc(doc(db, 'config', 'longevity_options'), { hours })
    setGlobalLongevity(hours)
  }

  // ── UI helpers ───────────────────────────────────────────────────────────────

  const statusColor = { pending: '#D4AF37', confirmed: '#3b82f6', shipped: '#8b5cf6', delivered: '#22c55e' }

  const Tab = ({ id, label }) => (
    <button onClick={() => setTab(id)}
      className="px-4 py-2 text-sm font-medium rounded-lg transition-all"
      style={tab === id ? { background: '#0B0B0B', color: '#fff' } : { color: '#0B0B0B' }}>
      {label}
    </button>
  )

  const minPrice = (p) => {
    if (Array.isArray(p.sizes) && p.sizes.length > 0 && typeof p.sizes[0] === 'object') {
      const prices = p.sizes.map(s => s.price).filter(Boolean)
      return prices.length ? `from ₦${Math.min(...prices).toLocaleString()}` : 'No price'
    }
    return p.price ? `₦${Number(p.price).toLocaleString()}` : 'No price'
  }

  return (
    <div style={{ background: '#F7F3EA', minHeight: '100vh' }}>

      {/* Admin nav */}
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

        {/* Tab bar */}
        <div className="flex flex-wrap gap-1 mb-8 bg-white rounded-xl p-1.5"
          style={{ border: '1px solid #e2d9c0', display: 'inline-flex' }}>
          <Tab id="products" label={`Products (${products.length})`} />
          <Tab id="orders"   label={`Orders (${orders.length})`} />
          <Tab id="requests" label={`Requests (${requests.length})`} />
          <Tab id="blog"     label="Blog" />
          <Tab id="settings" label="⚙ Settings" />
        </div>

        {/* ── PRODUCTS ──────────────────────────────────────────────────────── */}
        {tab === 'products' && (
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold"
                style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                Products
              </h2>
              {!editProd && (
                <button onClick={() => setEditProd('new')}
                  className="px-4 py-2 rounded-xl text-white text-sm font-semibold"
                  style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
                  + Add Product
                </button>
              )}
            </div>

            {editProd && (
              <div className="mb-8">
                <h3 className="font-semibold mb-4"
                  style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B', fontSize: '17px' }}>
                  {editProd === 'new' ? 'New Product' : `Editing: ${editProd.name}`}
                </h3>
                <ProductForm
                  initial={editProd === 'new' ? null : editProd}
                  globalSizes={globalSizes}
                  globalLongevity={globalLongevity}
                  onSave={saveProduct}
                  onCancel={() => setEditProd(null)}
                />
              </div>
            )}

            {!editProd && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {products.map(p => (
                  <div key={p.id} className="bg-white rounded-2xl overflow-hidden"
                    style={{ border: '1px solid #e2d9c0' }}>
                    <div className="h-32" style={{ background: '#F0EBE0' }}>
                      {p.imageUrl
                        ? <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-2xl opacity-30">🌸</div>
                      }
                    </div>
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className="font-semibold text-sm"
                          style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>
                          {p.name} {p.featured && <span style={{ color: '#D4AF37' }}>✦</span>}
                        </p>
                        {p.available === false && (
                          <span className="text-xs px-2 py-0.5 rounded-full flex-shrink-0"
                            style={{ background: '#fff0f0', color: '#dc2626', border: '1px solid #fecaca' }}>
                            hidden
                          </span>
                        )}
                      </div>
                      <p className="text-xs mb-3" style={{ color: '#7a6a3a' }}>
                        {p.category} · {minPrice(p)}
                      </p>
                      <div className="flex gap-2">
                        <button onClick={() => setEditProd(p)}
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
                ))}
                {products.length === 0 && (
                  <p className="text-sm text-center py-12 col-span-3" style={{ color: '#7a6a3a' }}>
                    No products yet. Click "Add Product" to get started.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── ORDERS ────────────────────────────────────────────────────────── */}
        {tab === 'orders' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>Orders</h2>
            <div className="space-y-4">
              {orders.map(o => (
                <div key={o.id} className="bg-white rounded-2xl p-5" style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex flex-wrap gap-3 justify-between items-start mb-3">
                    <div>
                      <p className="font-semibold text-sm" style={{ color: '#0B0B0B' }}>{o.name}</p>
                      <p className="text-xs" style={{ color: '#7a6a3a' }}>
                        {o.phone} · {o.productName} · {o.size} × {o.qty}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-medium capitalize"
                      style={{ background: (statusColor[o.status] || '#9a9a9a') + '20', color: statusColor[o.status] || '#9a9a9a' }}>
                      {o.status}
                    </span>
                  </div>
                  {o.total && <p className="text-xs mb-3" style={{ color: '#0B0B0B' }}>Total: ₦{Number(o.total).toLocaleString()}</p>}
                  <div className="flex flex-wrap gap-2">
                    {['confirmed', 'shipped', 'delivered'].map(s => (
                      <button key={s} onClick={() => markOrder(o.id, s)}
                        className="px-3 py-1 rounded-lg text-xs font-medium capitalize"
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
              {orders.length === 0 && <p className="text-sm text-center py-12" style={{ color: '#7a6a3a' }}>No orders yet.</p>}
            </div>
          </div>
        )}

        {/* ── REQUESTS ──────────────────────────────────────────────────────── */}
        {tab === 'requests' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>Perfume Requests</h2>
            <div className="space-y-4">
              {requests.map(r => (
                <div key={r.id} className="bg-white rounded-2xl p-5" style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex justify-between flex-wrap gap-2 mb-2">
                    <p className="font-semibold text-sm" style={{ color: '#0B0B0B' }}>{r.name}</p>
                    <p className="text-xs" style={{ color: '#D4AF37' }}>{r.phone}</p>
                  </div>
                  <p className="text-sm mb-2" style={{ color: '#4a4a2a' }}>{r.description}</p>
                  {(r.minPrice || r.maxPrice) && (
                    <p className="text-xs" style={{ color: '#7a6a3a' }}>Budget: ₦{r.minPrice || '?'} – ₦{r.maxPrice || '?'}</p>
                  )}
                </div>
              ))}
              {requests.length === 0 && <p className="text-sm text-center py-12" style={{ color: '#7a6a3a' }}>No requests yet.</p>}
            </div>
          </div>
        )}

        {/* ── BLOG ──────────────────────────────────────────────────────────── */}
        {tab === 'blog' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>Blog Posts</h2>

            <div className="bg-white rounded-2xl p-6 mb-8" style={{ border: '1px solid #e2d9c0' }}>
              <h3 className="font-semibold mb-4"
                style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>New Post</h3>
              <form onSubmit={saveBlogPost} className="space-y-3">
                <input value={blogForm.title} onChange={e => setBlogForm(f => ({ ...f, title: e.target.value }))} required
                  className={inp} style={iSt} placeholder="Post title *" />
                <textarea value={blogForm.excerpt} onChange={e => setBlogForm(f => ({ ...f, excerpt: e.target.value }))} required rows={6}
                  className={inp} style={iSt} placeholder="Write your post (max 200 words)…" />
                <p className="text-xs" style={{ color: '#7a6a3a' }}>
                  Words: {blogForm.excerpt.trim().split(/\s+/).filter(Boolean).length} / 200
                </p>
                <button type="submit" disabled={blogSaving}
                  className="px-6 py-2.5 rounded-xl text-white text-sm font-semibold hover:opacity-90 disabled:opacity-60"
                  style={{ background: 'linear-gradient(135deg, #0B0B0B, #1A1A1A)' }}>
                  {blogSaving ? 'Publishing…' : 'Publish Post ✦'}
                </button>
              </form>
            </div>

            <div className="space-y-4">
              {blogPosts.map(p => (
                <div key={p.id} className="bg-white rounded-2xl p-5" style={{ border: '1px solid #e2d9c0' }}>
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <p className="font-semibold text-sm mb-1"
                        style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>{p.title}</p>
                      <p className="text-xs line-clamp-2" style={{ color: '#7a6a3a' }}>{p.excerpt}</p>
                    </div>
                    <button
                      onClick={() => confirm('Delete this post?') && deleteDoc(doc(db, 'blog_posts', p.id))}
                      className="text-xs px-3 py-1 rounded-lg flex-shrink-0"
                      style={{ background: '#fff0f0', color: '#dc2626', border: '1px solid #fecaca' }}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {blogPosts.length === 0 && <p className="text-sm text-center py-8" style={{ color: '#7a6a3a' }}>No posts yet.</p>}
            </div>
          </div>
        )}

        {/* ── SETTINGS ──────────────────────────────────────────────────────── */}
        {tab === 'settings' && (
          <div>
            <h2 className="text-xl font-bold mb-6"
              style={{ fontFamily: "'Playfair Display', serif", color: '#0B0B0B' }}>Settings</h2>

            {/* Settings sub-tabs */}
            <div className="flex gap-1 mb-6 bg-white rounded-xl p-1" style={{ border: '1px solid #e2d9c0', display: 'inline-flex' }}>
              {['sizes', 'longevity'].map(id => (
                <button key={id} onClick={() => setSettingsTab(id)}
                  className="px-4 py-2 text-sm font-medium rounded-lg transition-all capitalize"
                  style={settingsTab === id ? { background: '#0B0B0B', color: '#fff' } : { color: '#0B0B0B' }}>
                  {id === 'sizes' ? 'Bottle Sizes' : 'Longevity Options'}
                </button>
              ))}
            </div>

            {settingsTab === 'sizes' && (
              <div className="bg-white rounded-2xl p-6" style={{ border: '1px solid #e2d9c0', maxWidth: '480px' }}>
                <p className="text-sm mb-4" style={{ color: '#7a6a3a' }}>
                  These are the bottle sizes available when creating or editing products.
                  Adding a new size here does <strong>not</strong> automatically assign it to existing products.
                </p>
                <BottleSizeManager sizes={globalSizes} onSave={saveBottleSizes} />
              </div>
            )}

            {settingsTab === 'longevity' && (
              <div className="bg-white rounded-2xl p-6" style={{ border: '1px solid #e2d9c0', maxWidth: '480px' }}>
                <p className="text-sm mb-4" style={{ color: '#7a6a3a' }}>
                  Longevity is stored in hours. The frontend formats it automatically — 24 hours shows as "24 Hours (1 Day)".
                </p>
                <LongevityManager options={globalLongevity} onSave={saveLongevity} />
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  )
}
