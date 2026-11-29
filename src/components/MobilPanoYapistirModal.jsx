import { useEffect, useRef } from 'react'

/**
 * Mobil tarayıcılarda (iOS Safari / Android Chrome) navigator.clipboard.read()
 * izni engellendiğinde yerel "Uzun Bas → Yapıştır" ile görsel yakalayan modal.
 */
export default function MobilPanoYapistirModal({ acik, onKapat, onGorsel }) {
  const alanRef = useRef(null)

  useEffect(() => {
    if (acik && alanRef.current) {
      setTimeout(() => {
        alanRef.current?.focus()
      }, 60)
    }
  }, [acik])

  if (!acik) return null

  const handlePaste = (e) => {
    const items = e.clipboardData?.items
    if (!items) return
    for (const item of items) {
      if (item.type && item.type.startsWith('image/')) {
        e.preventDefault()
        const file = item.getAsFile()
        if (file) {
          const yeniDosya = new File([file], `pano_gorseli_${Date.now()}.png`, {
            type: file.type || 'image/png',
            lastModified: Date.now(),
          })
          onGorsel(yeniDosya)
          onKapat()
        }
        return
      }
    }
    alert('Panoda yapıştırılacak bir görsel bulunamadı.')
  }

  return (
    <div
      onClick={onKapat}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.65)',
        zIndex: 10001,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 380,
          background: '#FFFFFF',
          borderRadius: 16,
          padding: 18,
          boxShadow: '0 20px 45px rgba(15, 23, 42, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong style={{ fontSize: 15, color: '#0F172A' }}>📋 Görsel Yapıştır</strong>
          <button
            type="button"
            onClick={onKapat}
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: 8,
              padding: '4px 10px',
              fontSize: 13,
              fontWeight: 700,
              color: '#475569',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 12.5, color: '#475569', lineHeight: 1.45 }}>
          Aşağıdaki alana dokunup (veya uzun basıp) <strong>Yapıştır</strong> seçeneğine tıklayın. Görsel otomatik olarak belgeye eklenecektir.
        </p>

        <div
          ref={alanRef}
          contentEditable
          suppressContentEditableWarning
          onPaste={handlePaste}
          onInput={(e) => {
            // Metin yazılırsa temizle
            if (e.currentTarget.textContent) e.currentTarget.textContent = ''
          }}
          style={{
            minHeight: 84,
            borderRadius: 12,
            border: '2px dashed #1D9596',
            background: '#F0FDFA',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 14,
            textAlign: 'center',
            color: '#0F766E',
            fontSize: 13,
            fontWeight: 700,
            outline: 'none',
            cursor: 'text',
          }}
        />

        <div style={{ fontSize: 11.5, color: '#64748B', textAlign: 'center' }}>
          💡 iPhone / Android: Kopyaladığınız görseli yukarıdaki yeşil kutuya uzun basıp <strong>Yapıştır</strong> deyin.
        </div>
      </div>
    </div>
  )
}
