import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import FloatingWhatsApp from '../components/FloatingWhatsApp'
import PerfumeRequestForm from '../components/PerfumeRequestForm'

export default function RequestPage() {
  return (
    <div style={{ background: '#F7F3EA', minHeight: '100vh' }}>
      <Navbar />

      <div className="max-w-2xl mx-auto px-4 sm:px-6" style={{ paddingTop: '48px', paddingBottom: '72px' }}>
        <div className="text-center mb-8">
          <p className="uppercase tracking-widest font-medium mb-2" style={{ fontSize: '10px', color: '#D4AF37', letterSpacing: '0.22em' }}>
            Custom Sourcing
          </p>
          <h1
            className="font-bold leading-tight"
            style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(26px, 4vw, 34px)', color: '#0B0B0B' }}
          >
            Request a Fragrance
          </h1>
          <p className="mt-3 max-w-md mx-auto" style={{ fontSize: '14px', color: '#777777', lineHeight: 1.7 }}>
            Can't find exactly what you're looking for? Tell Joy what you have in mind and she'll source or blend it for you.
          </p>
        </div>

        <PerfumeRequestForm />
      </div>

      <Footer />
      <FloatingWhatsApp />
    </div>
  )
}
