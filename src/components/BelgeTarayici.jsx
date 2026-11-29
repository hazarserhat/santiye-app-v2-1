import { useEffect, useRef, useState } from 'react'

/**
 * 3x3 doğrusal denklem sistemi (8 bilinmeyenli homografi çözümü)
 * Kaynak 4 köşeyi hedef dikdörtgene haritalar.
 */
function solveHomography(src, dst) {
  const A = []
  const b = []
  for (let i = 0; i < 4; i++) {
    const [sx, sy] = src[i]
    const [dx, dy] = dst[i]
    A.push([dx, dy, 1, 0, 0, 0, -dx * sx, -dy * sx])
    b.push(sx)
    A.push([0, 0, 0, dx, dy, 1, -dx * sy, -dy * sy])
    b.push(sy)
  }

  // Gaussian elimination with partial pivoting (8x8)
  const n = 8
  for (let i = 0; i < n; i++) {
    let maxRow = i
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(A[k][i]) > Math.abs(A[maxRow][i])) maxRow = k
    }
    ;[A[i], A[maxRow]] = [A[maxRow], A[i]]
    ;[b[i], b[maxRow]] = [b[maxRow], b[i]]

    const pivot = A[i][i]
    if (Math.abs(pivot) < 1e-10) continue

    for (let k = i + 1; k < n; k++) {
      const factor = A[k][i] / pivot
      for (let j = i; j < n; j++) {
        A[k][j] -= factor * A[i][j]
      }
      b[k] -= factor * b[i]
    }
  }

  const h = new Array(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let sum = b[i]
    for (let j = i + 1; j < n; j++) {
      sum -= A[i][j] * h[j]
    }
    h[i] = Math.abs(A[i][i]) < 1e-10 ? 0 : sum / A[i][i]
  }
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1]
}

const dist = (p1, p2) => Math.hypot(p2.x - p1.x, p2.y - p1.y)

/**
 * 4 köşeli perspektif düzeltme + belge tarama filtresi (S/B Net, Renkli Tarama, Orijinal)
 */
function renderScannedCanvas(sourceCanvas, cornersNorm, filterMode = 'bw', maxDim = 1600) {
  const sw = sourceCanvas.width
  const sh = sourceCanvas.height
  const pts = cornersNorm.map((p) => ({ x: p.x * sw, y: p.y * sh }))

  // Çıktı boyutlarını köşe kenar uzunluklarından hesapla
  const topW = dist(pts[0], pts[1])
  const bottomW = dist(pts[3], pts[2])
  const leftH = dist(pts[0], pts[3])
  const rightH = dist(pts[1], pts[2])

  let outW = Math.max(100, Math.round(Math.max(topW, bottomW)))
  let outH = Math.max(100, Math.round(Math.max(leftH, rightH)))

  if (outW > maxDim || outH > maxDim) {
    const scale = Math.min(maxDim / outW, maxDim / outH)
    outW = Math.max(100, Math.round(outW * scale))
    outH = Math.max(100, Math.round(outH * scale))
  }

  const outCanvas = document.createElement('canvas')
  outCanvas.width = outW
  outCanvas.height = outH
  const outCtx = outCanvas.getContext('2d')

  const srcCtx = sourceCanvas.getContext('2d')
  const srcData = srcCtx.getImageData(0, 0, sw, sh).data
  const dstImg = outCtx.createImageData(outW, outH)
  const dstData = dstImg.data

  const srcQuad = [
    [pts[0].x, pts[0].y],
    [pts[1].x, pts[1].y],
    [pts[2].x, pts[2].y],
    [pts[3].x, pts[3].y],
  ]
  const dstQuad = [
    [0, 0],
    [outW - 1, 0],
    [outW - 1, outH - 1],
    [0, outH - 1],
  ]

  const H = solveHomography(srcQuad, dstQuad)

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = H[6] * x + H[7] * y + H[8]
      const sx = (H[0] * x + H[1] * y + H[2]) / denom
      const sy = (H[3] * x + H[4] * y + H[5]) / denom

      const ix = Math.floor(sx)
      const iy = Math.floor(sy)
      const dstIdx = (y * outW + x) * 4

      if (ix >= 0 && ix < sw - 1 && iy >= 0 && iy < sh - 1) {
        const fx = sx - ix
        const fy = sy - iy
        const w00 = (1 - fx) * (1 - fy)
        const w10 = fx * (1 - fy)
        const w01 = (1 - fx) * fy
        const w11 = fx * fy

        const i00 = (iy * sw + ix) * 4
        const i10 = i00 + 4
        const i01 = i00 + sw * 4
        const i11 = i01 + 4

        dstData[dstIdx] = srcData[i00] * w00 + srcData[i10] * w10 + srcData[i01] * w01 + srcData[i11] * w11
        dstData[dstIdx + 1] = srcData[i00 + 1] * w00 + srcData[i10 + 1] * w10 + srcData[i01 + 1] * w01 + srcData[i11 + 1] * w11
        dstData[dstIdx + 2] = srcData[i00 + 2] * w00 + srcData[i10 + 2] * w10 + srcData[i01 + 2] * w01 + srcData[i11 + 2] * w11
        dstData[dstIdx + 3] = 255
      } else {
        dstData[dstIdx] = 255
        dstData[dstIdx + 1] = 255
        dstData[dstIdx + 2] = 255
        dstData[dstIdx + 3] = 255
      }
    }
  }

  // Belge tarama görüntü iyileştirme filtresi
  if (filterMode === 'bw' || filterMode === 'magic') {
    // 1. Ortalama parlaklık + yerel kontrast germe (belge arka planını beyazlatır, yazıyı netleştirir)
    let minL = 255
    let maxL = 0
    const len = dstData.length
    for (let i = 0; i < len; i += 16) {
      const lum = 0.299 * dstData[i] + 0.587 * dstData[i + 1] + 0.114 * dstData[i + 2]
      if (lum < minL) minL = lum
      if (lum > maxL) maxL = lum
    }
    const low = Math.min(minL + (maxL - minL) * 0.08, 120)
    const high = Math.max(maxL - (maxL - minL) * 0.12, 175)
    const range = Math.max(25, high - low)

    if (filterMode === 'bw') {
      for (let i = 0; i < len; i += 4) {
        const lum = 0.299 * dstData[i] + 0.587 * dstData[i + 1] + 0.114 * dstData[i + 2]
        let norm = ((lum - low) / range) * 255
        // S-curve + beyaz kağıt eşiği (yazılar koyu, kağıt temiz beyaz)
        if (norm > 205) norm = 255
        else if (norm < 45) norm = norm * 0.55
        else {
          const t = (norm - 45) / 160
          norm = 25 + Math.pow(t, 0.85) * 230
        }
        const v = Math.max(0, Math.min(255, Math.round(norm)))
        dstData[i] = v
        dstData[i + 1] = v
        dstData[i + 2] = v
      }
    } else if (filterMode === 'magic') {
      // Renkli tarama: kağıdı aydınlat, renkleri ve yazıları belirginleştir
      for (let i = 0; i < len; i += 4) {
        const r = ((dstData[i] - low) / range) * 255
        const g = ((dstData[i + 1] - low) / range) * 255
        const b = ((dstData[i + 2] - low) / range) * 255
        const avg = (r + g + b) / 3
        const satBoost = 1.25
        dstData[i] = Math.max(0, Math.min(255, Math.round(avg + (r - avg) * satBoost + 10)))
        dstData[i + 1] = Math.max(0, Math.min(255, Math.round(avg + (g - avg) * satBoost + 10)))
        dstData[i + 2] = Math.max(0, Math.min(255, Math.round(avg + (b - avg) * satBoost + 10)))
      }
    }
  }

  outCtx.putImageData(dstImg, 0, 0)
  return outCanvas
}

const VARSAYILAN_KOSELER = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
]

export default function BelgeTarayici({ acik, onKapat, onTarandi }) {
  const [adim, setAdim] = useState('kamera') // 'kamera' | 'duzenle' | 'onizleme'
  const [kameraHata, setKameraHata] = useState('')
  const [kameraHazir, setKameraHazir] = useState(false)
  const [flasAcik, setFlasAcik] = useState(false)
  const [flasDestekli, setFlasDestekli] = useState(false)

  const [kaynakUrl, setKaynakUrl] = useState('')
  const [koseler, setKoseler] = useState(VARSAYILAN_KOSELER)
  const [filtreModu, setFiltreModu] = useState('magic') // 'bw' | 'magic' | 'original'
  const [onizlemeUrl, setOnizlemeUrl] = useState('')
  const [isleniyor, setIsleniyor] = useState(false)
  const [aktifKoseIdx, setAktifKoseIdx] = useState(null)

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const kaynakCanvasRef = useRef(null)
  const kirpmaKutuRef = useRef(null)

  const kamerayiDurdur = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
    setKameraHazir(false)
    setFlasAcik(false)
    setFlasDestekli(false)
  }

  const kamerayiBaslat = async () => {
    setKameraHata('')
    setKameraHazir(false)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setKameraHata('Canlı kamera bu tarayıcıda desteklenmiyor. Aşağıdan telefon kamerasını veya galeriyi kullanabilirsiniz.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
      setKameraHazir(true)
      const track = stream.getVideoTracks()[0]
      const caps = track?.getCapabilities ? track.getCapabilities() : {}
      setFlasDestekli(Boolean(caps?.torch))
    } catch {
      setKameraHata('Canlı kamera izni alınamadı. Aşağıdaki "Kamera ile Çek" veya "Galeriden Seç" butonunu kullanabilirsiniz.')
    }
  }

  useEffect(() => {
    if (!acik) {
      kamerayiDurdur()
      return
    }
    setAdim('kamera')
    setKaynakUrl('')
    setOnizlemeUrl('')
    setKoseler(VARSAYILAN_KOSELER)
    setFiltreModu('magic')
    kamerayiBaslat()

    return () => {
      kamerayiDurdur()
    }
  }, [acik])

  if (!acik) return null

  const flasDegistir = async () => {
    const track = streamRef.current?.getVideoTracks()?.[0]
    if (!track) return
    const yeni = !flasAcik
    try {
      await track.applyConstraints({ advanced: [{ torch: yeni }] })
      setFlasAcik(yeni)
    } catch {
      // ignore if unsupported
    }
  }

  const gorselKaynagaYukle = (canvas) => {
    kaynakCanvasRef.current = canvas
    setKaynakUrl(canvas.toDataURL('image/jpeg', 0.9))
    setKoseler(VARSAYILAN_KOSELER)
    kamerayiDurdur()
    setAdim('duzenle')
  }

  const canliFotografCek = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    gorselKaynagaYukle(canvas)
  }

  const dosyadanYukle = (file) => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const maxEdge = 1800
      let w = img.width
      let h = img.height
      if (w > maxEdge || h > maxEdge) {
        const s = Math.min(maxEdge / w, maxEdge / h)
        w = Math.round(w * s)
        h = Math.round(h * s)
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#FFFFFF'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      gorselKaynagaYukle(canvas)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      alert('Görsel okunamadı. Lütfen farklı bir fotoğraf seçin.')
    }
    img.src = url
  }

  const doksanDereceDondur = () => {
    const src = kaynakCanvasRef.current
    if (!src) return
    const rot = document.createElement('canvas')
    rot.width = src.height
    rot.height = src.width
    const ctx = rot.getContext('2d')
    ctx.translate(rot.width / 2, rot.height / 2)
    ctx.rotate(Math.PI / 2)
    ctx.drawImage(src, -src.width / 2, -src.height / 2)
    kaynakCanvasRef.current = rot
    setKaynakUrl(rot.toDataURL('image/jpeg', 0.9))
    setKoseler(VARSAYILAN_KOSELER)
  }

  const koseTasi = (clientX, clientY, idx) => {
    const box = kirpmaKutuRef.current?.getBoundingClientRect()
    if (!box || box.width === 0 || box.height === 0) return
    const nx = Math.max(0.01, Math.min(0.99, (clientX - box.left) / box.width))
    const ny = Math.max(0.01, Math.min(0.99, (clientY - box.top) / box.height))
    setKoseler((prev) => prev.map((p, i) => (i === idx ? { x: nx, y: ny } : p)))
  }

  const onizlemeOlustur = (mod = filtreModu) => {
    const src = kaynakCanvasRef.current
    if (!src) return
    setIsleniyor(true)
    setTimeout(() => {
      try {
        const scanned = renderScannedCanvas(src, koseler, mod, 1400)
        setOnizlemeUrl(scanned.toDataURL('image/jpeg', 0.88))
        setAdim('onizleme')
      } catch (err) {
        console.error('Belge tarama hatası:', err)
        alert('Belge işlenirken hata oluştu.')
      } finally {
        setIsleniyor(false)
      }
    }, 30)
  }

  const taramayiOnayla = () => {
    const src = kaynakCanvasRef.current
    if (!src) return
    setIsleniyor(true)
    setTimeout(() => {
      try {
        const scanned = renderScannedCanvas(src, koseler, filtreModu, 1600)
        scanned.toBlob(
          (blob) => {
            setIsleniyor(false)
            if (!blob) {
              alert('Taranan belge oluşturulamadı.')
              return
            }
            const dosya = new File([blob], `taranan_belge_${Date.now()}.jpg`, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
            onTarandi(dosya)
            onKapat()
          },
          'image/jpeg',
          0.88
        )
      } catch (err) {
        setIsleniyor(false)
        console.error('Belge dışa aktarma hatası:', err)
        alert('Belge hazırlanamadı.')
      }
    }, 30)
  }

  return (
    <div
      onClick={onKapat}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.92)',
        zIndex: 10000,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '94vh',
          background: '#0F172A',
          color: '#F8FAFC',
          borderRadius: 18,
          border: '1px solid #334155',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
        }}
      >
        {/* Üst Başlık */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderBottom: '1px solid #1E293B', background: '#1E293B' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 18 }}>📄</span>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800 }}>Belge Tarayıcı</div>
              <div style={{ fontSize: 11, color: '#94A3B8' }}>
                {adim === 'kamera'
                  ? 'Fiş, fatura veya irsaliyeyi çerçeveye hizalayın'
                  : adim === 'duzenle'
                    ? '4 köşeyi belgenin kenarlarına sürükleyin'
                    : 'Tarama kalitesini seçip onaylayın'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onKapat}
            style={{
              background: '#334155',
              color: '#F8FAFC',
              border: 'none',
              borderRadius: 8,
              padding: '6px 10px',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ✕ Kapat
          </button>
        </div>

        {/* ADIM 1: KAMERA / ÇEKİM */}
        {adim === 'kamera' && (
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
            <div style={{ position: 'relative', width: '100%', aspectRatio: '3 / 4', maxHeight: '55vh', background: '#020617', borderRadius: 14, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <video
                ref={videoRef}
                playsInline
                muted
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: kameraHazir ? 'block' : 'none' }}
              />

              {kameraHazir && (
                <>
                  {/* Belge hizalama kılavuzu */}
                  <div
                    style={{
                      position: 'absolute',
                      inset: '8%',
                      border: '2px dashed rgba(45, 212, 191, 0.85)',
                      borderRadius: 10,
                      pointerEvents: 'none',
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.25)',
                    }}
                  />
                  {flasDestekli && (
                    <button
                      type="button"
                      onClick={flasDegistir}
                      style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        padding: '6px 10px',
                        borderRadius: 999,
                        border: 'none',
                        background: flasAcik ? '#FACC15' : 'rgba(15,23,42,0.7)',
                        color: flasAcik ? '#0F172A' : '#FFF',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {flasAcik ? '⚡ Flaş Açık' : '⚡ Flaş'}
                    </button>
                  )}
                </>
              )}

              {!kameraHazir && (
                <div style={{ padding: 20, textAlign: 'center', color: '#CBD5E1', fontSize: 13, lineHeight: 1.5 }}>
                  {kameraHata ? (
                    <>
                      <div style={{ fontSize: 28, marginBottom: 8 }}>📷</div>
                      <div>{kameraHata}</div>
                    </>
                  ) : (
                    <div>Kamera başlatılıyor...</div>
                  )}
                </div>
              )}
            </div>

            {kameraHazir && (
              <button
                type="button"
                onClick={canliFotografCek}
                style={{
                  width: '100%',
                  padding: '13px 16px',
                  borderRadius: 12,
                  border: 'none',
                  background: '#14B8A6',
                  color: '#042F2E',
                  fontSize: 15,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                📸 Belgeyi Çek &amp; Tara
              </button>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <label
                style={{
                  padding: '11px 10px',
                  borderRadius: 11,
                  border: '1px solid #334155',
                  background: '#1E293B',
                  color: '#E2E8F0',
                  fontSize: 12.5,
                  fontWeight: 700,
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                📷 Telefon Kamerası
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    dosyadanYukle(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>

              <label
                style={{
                  padding: '11px 10px',
                  borderRadius: 11,
                  border: '1px solid #334155',
                  background: '#1E293B',
                  color: '#E2E8F0',
                  fontSize: 12.5,
                  fontWeight: 700,
                  textAlign: 'center',
                  cursor: 'pointer',
                }}
              >
                🖼️ Galeriden Tara
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    dosyadanYukle(e.target.files?.[0])
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
          </div>
        )}

        {/* ADIM 2: 4 KÖŞE KIRPMA VE PERSPEKTİF AYARI */}
        {adim === 'duzenle' && (
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            <div style={{ width: '100%', background: '#020617', borderRadius: 12, padding: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div
                ref={kirpmaKutuRef}
                onPointerMove={(e) => {
                  if (aktifKoseIdx !== null) {
                    e.preventDefault()
                    koseTasi(e.clientX, e.clientY, aktifKoseIdx)
                  }
                }}
                onPointerUp={() => setAktifKoseIdx(null)}
                onPointerCancel={() => setAktifKoseIdx(null)}
                style={{
                  position: 'relative',
                  display: 'inline-block',
                  maxWidth: '100%',
                  lineHeight: 0,
                  touchAction: 'none',
                  userSelect: 'none',
                }}
              >
                <img
                  src={kaynakUrl}
                  alt="Çekilen Belge"
                  draggable={false}
                  style={{ maxWidth: '100%', maxHeight: '54vh', width: 'auto', height: 'auto', display: 'block', pointerEvents: 'none', borderRadius: 6 }}
                />

                {/* Köşe bağlantıları SVG */}
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                >
                  <polygon
                    points={koseler.map((p) => `${p.x * 100},${p.y * 100}`).join(' ')}
                    fill="rgba(20, 184, 166, 0.14)"
                    stroke="#2DD4BF"
                    strokeWidth="0.9"
                  />
                </svg>

                {/* 4 Sürüklenebilir Köşe Tutamacı */}
                {koseler.map((p, idx) => (
                  <div
                    key={idx}
                    onPointerDown={(e) => {
                      e.stopPropagation()
                      e.currentTarget.setPointerCapture?.(e.pointerId)
                      setAktifKoseIdx(idx)
                    }}
                    style={{
                      position: 'absolute',
                      left: `${p.x * 100}%`,
                      top: `${p.y * 100}%`,
                      transform: 'translate(-50%, -50%)',
                      width: 40,
                      height: 40,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'grab',
                      touchAction: 'none',
                    }}
                  >
                    <div
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: '50%',
                        background: aktifKoseIdx === idx ? '#FACC15' : '#14B8A6',
                        border: '3px solid #FFFFFF',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={doksanDereceDondur}
                style={{ flex: 1, padding: '9px 10px', borderRadius: 10, border: '1px solid #334155', background: '#1E293B', color: '#E2E8F0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                🔄 90° Döndür
              </button>
              <button
                type="button"
                onClick={() => setKoseler([{ x: 0.01, y: 0.01 }, { x: 0.99, y: 0.01 }, { x: 0.99, y: 0.99 }, { x: 0.01, y: 0.99 }])}
                style={{ flex: 1, padding: '9px 10px', borderRadius: 10, border: '1px solid #334155', background: '#1E293B', color: '#E2E8F0', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ⛶ Tam Görsel
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdim('kamera')
                  kamerayiBaslat()
                }}
                style={{ flex: 1, padding: '9px 10px', borderRadius: 10, border: '1px solid #334155', background: '#1E293B', color: '#FCA5A5', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ↺ Yeniden Çek
              </button>
            </div>

            <button
              type="button"
              disabled={isleniyor}
              onClick={() => onizlemeOlustur(filtreModu)}
              style={{
                width: '100%',
                padding: '12px 16px',
                borderRadius: 12,
                border: 'none',
                background: '#14B8A6',
                color: '#042F2E',
                fontSize: 14.5,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {isleniyor ? '⏳ Belge Düzeltiliyor...' : '✨ Belgeyi Düzelt & Önizle →'}
            </button>
          </div>
        )}

        {/* ADIM 3: TARAMA FİLTRESİ VE ONAY */}
        {adim === 'onizleme' && (
          <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
            <div style={{ width: '100%', maxHeight: '52vh', background: '#020617', borderRadius: 12, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 6 }}>
              <img
                src={onizlemeUrl}
                alt="Taranan Belge Önizleme"
                style={{ maxWidth: '100%', maxHeight: '50vh', objectFit: 'contain', borderRadius: 8, background: '#FFF' }}
              />
            </div>

            {/* Tarama Filtre Seçicisi */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {[
                { id: 'magic', ad: '✨ Renkli Tarama' },
                { id: 'bw', ad: '📄 S/B Belge' },
                { id: 'original', ad: '🖼️ Orijinal' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={isleniyor}
                  onClick={() => {
                    setFiltreModu(m.id)
                    onizlemeOlustur(m.id)
                  }}
                  style={{
                    padding: '9px 6px',
                    borderRadius: 10,
                    border: filtreModu === m.id ? '2px solid #2DD4BF' : '1px solid #334155',
                    background: filtreModu === m.id ? '#134E4A' : '#1E293B',
                    color: '#F8FAFC',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  {m.ad}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setAdim('duzenle')}
                style={{
                  flex: 1,
                  padding: '11px 12px',
                  borderRadius: 11,
                  border: '1px solid #334155',
                  background: '#1E293B',
                  color: '#E2E8F0',
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                ← Köşeleri Ayarla
              </button>
              <button
                type="button"
                disabled={isleniyor}
                onClick={taramayiOnayla}
                style={{
                  flex: 2,
                  padding: '11px 14px',
                  borderRadius: 11,
                  border: 'none',
                  background: '#10B981',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {isleniyor ? '⏳ Hazırlanıyor...' : '✅ Taramayı Ekle'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
