export const CATEGORIES = [
  'Brand Inspired',
  'Custom Blend',
  'Floral',
  'Woody & Oud',
  'Fresh & Citrus',
  'Oriental & Exotic',
  'Musk & Aquatic',
  'Unisex',
]

export const SIZES = [
  '15ml', '20ml', '30ml', '50ml',
  '100ml', '150ml', '200ml', '250ml', '300ml',
]

export const BASE_TYPES = ['Oil Based', 'Alcohol Based']

export const DELIVERY_ZONES = [
  { label: 'Lagos',                     fee: 3000 },
  { label: 'Abuja',                     fee: 3000 },
  { label: 'Port Harcourt',             fee: 3000 },
  { label: 'Ibadan',                    fee: 3000 },
  { label: 'Other States (Nationwide)', fee: 3000 },
  { label: 'Pick Up — No Delivery Fee', fee: 0    },
]

// Joy's WhatsApp number (digits only, no +)
export const JOY_WHATSAPP = '2348037516796'

// Wholesale
export const WHOLESALE_CATEGORIES = ['Dozens', 'Bulk / Canister']

export const WHOLESALE_DOZEN_SIZES = [
  '15ml × 12 pcs',
  '20ml × 12 pcs',
  '30ml × 12 pcs',
  '50ml × 12 pcs',
  '100ml × 12 pcs',
]

export const WHOLESALE_BULK_SIZES = [
  '250ml',
  '500ml (½ Litre)',
  '1 Litre',
  '2 Litres',
  '5 Litres',
]

// Blog
export const BLOG_MAX_WORDS = 200

// Legacy longevity options kept for backward compatibility with old products
export const LONGEVITY_OPTIONS = [
  { value: '2–3 hrs',  label: '2–3 hrs · Light' },
  { value: '4–6 hrs',  label: '4–6 hrs · Moderate' },
  { value: '6–8 hrs',  label: '6–8 hrs · Long Lasting' },
  { value: '8+ hrs',   label: '8+ hrs · Very Long Lasting' },
  { value: '12 hrs',   label: '12 hrs · Extra Long Lasting' },
  { value: '24 hrs',   label: '24 hrs · All Day / Night' },
]

// Default bottle sizes seeded to Firestore on first use
export const DEFAULT_BOTTLE_SIZES = [
  { id: '15ml',  label: '15ml',  ml: 15  },
  { id: '20ml',  label: '20ml',  ml: 20  },
  { id: '30ml',  label: '30ml',  ml: 30  },
  { id: '50ml',  label: '50ml',  ml: 50  },
  { id: '100ml', label: '100ml', ml: 100 },
  { id: '150ml', label: '150ml', ml: 150 },
  { id: '200ml', label: '200ml', ml: 200 },
]

// Default longevity options (hours) seeded to Firestore on first use
export const DEFAULT_LONGEVITY_HOURS = [2, 4, 6, 8, 12, 24, 48, 72]

// Scent families for product classification
export const SCENT_FAMILIES = [
  'Floral', 'Oriental', 'Woody', 'Fresh', 'Fougère',
  'Chypre', 'Gourmand', 'Aquatic', 'Musk', 'Citrus',
]

// Format longevity stored as hours (number) into readable label
export function formatLongevity(value) {
  if (!value && value !== 0) return ''
  if (typeof value === 'string') return value  // backward compat
  const h = Number(value)
  if (isNaN(h)) return String(value)
  if (h === 1) return '1 Hour'
  if (h < 24) return `${h} Hours`
  const days = h / 24
  if (Number.isInteger(days)) return `${h} Hours (${days} ${days === 1 ? 'Day' : 'Days'})`
  return `${h} Hours`
}

// Shop by Occasion
export const OCCASIONS = ['Office', 'Date Night', 'Party', 'Business', 'Vacation']

export const OCCASION_CATEGORIES = {
  'Office':     ['Fresh & Citrus', 'Musk & Aquatic', 'Unisex'],
  'Date Night': ['Oriental & Exotic', 'Woody & Oud', 'Floral'],
  'Party':      ['Floral', 'Brand Inspired', 'Oriental & Exotic'],
  'Business':   ['Musk & Aquatic', 'Fresh & Citrus', 'Woody & Oud'],
  'Vacation':   ['Fresh & Citrus', 'Floral', 'Custom Blend'],
}
