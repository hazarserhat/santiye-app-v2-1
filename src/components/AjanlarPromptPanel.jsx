import { useState } from 'react'
import { HEDEF_MODUL_META } from '../lib/otomasyonEngine'
import {
  VARSAYILAN_AJAN_KONFIG,
  ajanKonfigKaydet,
  yeniUzmanAjanOlustur,
} from '../lib/ajanOrkestrator'

const IKON_SECENEKLERI = ['💰', '🧾', '🏗️', '📇', '💼', '📐', '🚜', '📋', '⚖️', '🏛️', '🤖', '🧠']
const RENK_SECENEKLERI = ['#059669', '#1D4ED8', '#EA580C', '#7C3AED', '#0F766E', '#DC2626', '#B45309', '#0284C7']

const TEXTAREA_STIL = {
  width: '100%',
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid #CBD5E1',
  background: '#FFFFFF',
  color: '#0F172A',
  fontSize: 12.5,
  lineHeight: 1.5,
  fontFamily: 'inherit',
  resize: 'vertical',
  boxSizing: 'border-box',
  outline: 'none',
}

export default function AjanlarPromptPanel({ ajanKonfig, onKonfigDegisti }) {
  const [acikAjanId, setAcikAjanId] = useState('orkestrator')
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const [durumBilgi, setDurumBilgi] = useState('')

  // Yeni Uzman Ajan Formu
  const [yeniFormAcik, setYeniFormAcik] = useState(false)
  const [yeniAd, setYeniAd] = useState('')
  const [yeniIkon, setYeniIkon] = useState('🤖')
  const [yeniRenk, setYeniRenk] = useState('#0F766E')
  const [yeniUzmanlik, setYeniUzmanlik] = useState('')
  const [yeniModuller, setYeniModuller] = useState([])
  const [yeniPrompt, setYeniPrompt] = useState('')
  const [yeniKurallar, setYeniKurallar] = useState('')

  const orkestrator = ajanKonfig?.orkestrator || VARSAYILAN_AJAN_KONFIG.orkestrator
  const uzmanlar = ajanKonfig?.uzmanlar || VARSAYILAN_AJAN_KONFIG.uzmanlar

  const bilgiGoster = (metin) => {
    setDurumBilgi(metin)
    setTimeout(() => setDurumBilgi(''), 2800)
  }

  const konfigGuncelleVeKaydet = async (yeniKonfig, mesaj = '✅ Ajan ayarları ve promptlar kaydedildi') => {
    setKaydediliyor(true)
    try {
      const kayitli = await ajanKonfigKaydet(yeniKonfig)
      onKonfigDegisti?.(kayitli)
      bilgiGoster(mesaj)
    } catch (err) {
      alert('Kaydedilemedi: ' + (err.message || err))
    } finally {
      setKaydediliyor(false)
    }
  }

  const orkestratorAlanDegistir = (alan, deger) => {
    onKonfigDegisti?.({
      ...ajanKonfig,
      orkestrator: { ...orkestrator, [alan]: deger },
    })
  }

  const uzmanAlanDegistir = (id, alan, deger) => {
    onKonfigDegisti?.({
      ...ajanKonfig,
      uzmanlar: uzmanlar.map((u) => (u.id === id ? { ...u, [alan]: deger } : u)),
    })
  }

  const uzmanModulToggle = (uzmanId, modulKey) => {
    const hedef = uzmanlar.find((u) => u.id === uzmanId)
    if (!hedef) return
    const mevcut = Array.isArray(hedef.sorumluModuller) ? hedef.sorumluModuller : []
    const guncel = mevcut.includes(modulKey)
      ? mevcut.filter((m) => m !== modulKey)
      : [...mevcut, modulKey]
    uzmanAlanDegistir(uzmanId, 'sorumluModuller', guncel)
  }

  const uzmanAktifToggle = async (uzman) => {
    const guncelKonfig = {
      ...ajanKonfig,
      uzmanlar: uzmanlar.map((u) => (u.id === uzman.id ? { ...u, aktif: !u.aktif } : u)),
    }
    await konfigGuncelleVeKaydet(
      guncelKonfig,
      !uzman.aktif ? `✅ ${uzman.ad} aktif edildi` : `⏸️ ${uzman.ad} pasife alındı`
    )
  }

  const uzmanSil = async (uzman) => {
    if (!window.confirm(`"${uzman.ad}" uzman ajanını silmek istediğinize emin misiniz?`)) return
    const guncelKonfig = {
      ...ajanKonfig,
      uzmanlar: uzmanlar.filter((u) => u.id !== uzman.id),
    }
    await konfigGuncelleVeKaydet(guncelKonfig, `🗑️ ${uzman.ad} silindi`)
    if (acikAjanId === uzman.id) setAcikAjanId(null)
  }

  const yeniAjanKaydet = async (e) => {
    e.preventDefault()
    if (!yeniAd.trim()) {
      alert('Uzman ajan adı zorunludur.')
      return
    }
    const yeniAjan = yeniUzmanAjanOlustur({
      ad: yeniAd,
      ikon: yeniIkon,
      renk: yeniRenk,
      uzmanlikAlani: yeniUzmanlik,
      sorumluModuller: yeniModuller,
      sistemPrompt: yeniPrompt || `Sen Şantiye App'in "${yeniAd.trim()}" uzman ajanısın. Görevin kendi uzmanlık alanındaki mesaj ve belgeleri analiz edip doğru taslaklar ve yanıtlar üretmek.`,
      isKurallari: yeniKurallar,
    })
    const guncelKonfig = {
      ...ajanKonfig,
      uzmanlar: [...uzmanlar, yeniAjan],
    }
    await konfigGuncelleVeKaydet(guncelKonfig, `✅ "${yeniAjan.ad}" ekibe eklendi!`)
    setYeniAd('')
    setYeniIkon('🤖')
    setYeniRenk('#0F766E')
    setYeniUzmanlik('')
    setYeniModuller([])
    setYeniPrompt('')
    setYeniKurallar('')
    setYeniFormAcik(false)
    setAcikAjanId(yeniAjan.id)
  }

  const varsayilanaSifirla = async () => {
    if (!window.confirm('Orkestracı ve tüm uzman ajan promptlarını varsayılan ayarlara sıfırlamak istediğinize emin misiniz?')) return
    await konfigGuncelleVeKaydet(VARSAYILAN_AJAN_KONFIG, '↺ Varsayılan ajanlar ve promptlar geri yüklendi')
    setAcikAjanId('orkestrator')
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Üst Bilgi & Aksiyon Barı */}
      <div style={{
        background: '#FFFFFF',
        border: '1px solid #E2E8F0',
        borderRadius: 14,
        padding: '12px 14px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
      }}>
        <div style={{ fontSize: 12.5, color: '#334155', lineHeight: 1.45, flex: '1 1 260px' }}>
          <strong>🧠 Çoklu Ajan Orkestrasyonu:</strong> Sohbette gelen her mesajı önce <strong>Orkestracı Ajan</strong> okur, ardından görev alanına göre ilgili <strong>Uzman Ajan(lar)a</strong> devreder. Aşağıdan her ajanın prompt&apos;unu ve şirket iş kurallarınızı düzenleyebilirsiniz.
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setYeniFormAcik((p) => !p)}
            style={{
              padding: '8px 13px',
              borderRadius: 10,
              border: 'none',
              background: '#0F766E',
              color: '#FFFFFF',
              fontSize: 12.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            {yeniFormAcik ? '✕ Kapat' : '+ Yeni Uzman Ajan'}
          </button>
          <button
            type="button"
            onClick={varsayilanaSifirla}
            style={{
              padding: '8px 11px',
              borderRadius: 10,
              border: '1px solid #CBD5E1',
              background: '#F8FAFC',
              color: '#475569',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            ↺ Varsayılanlar
          </button>
        </div>
      </div>

      {durumBilgi && (
        <div style={{
          background: '#ECFDF5',
          border: '1px solid #A7F3D0',
          color: '#047857',
          borderRadius: 10,
          padding: '8px 12px',
          fontSize: 12.5,
          fontWeight: 700,
        }}>
          {durumBilgi}
        </div>
      )}

      {/* YENİ UZMAN AJAN OLUŞTURMA FORMU */}
      {yeniFormAcik && (
        <form
          onSubmit={yeniAjanKaydet}
          style={{
            background: '#F0FDFA',
            border: '1.5px solid #0F766E',
            borderRadius: 16,
            padding: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F766E' }}>
            ✨ Yeni Uzman Ajan Oluştur
          </div>

          <div className="finans-form-satir-2">
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                Ajan Adı *
              </label>
              <input
                type="text"
                placeholder="Örn: Danışmanlık & Mahsup Uzmanı"
                value={yeniAd}
                onChange={(e) => setYeniAd(e.target.value)}
                style={{ width: '100%', height: 40, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                required
              />
            </div>

            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                İkon &amp; Renk
              </label>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                {IKON_SECENEKLERI.map((ik) => (
                  <button
                    key={ik}
                    type="button"
                    onClick={() => setYeniIkon(ik)}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      border: yeniIkon === ik ? '2px solid #0F766E' : '1px solid #CBD5E1',
                      background: yeniIkon === ik ? '#FFFFFF' : '#F8FAFC',
                      cursor: 'pointer',
                      fontSize: 14,
                    }}
                  >
                    {ik}
                  </button>
                ))}
                <div style={{ display: 'flex', gap: 4, marginLeft: 4 }}>
                  {RENK_SECENEKLERI.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setYeniRenk(r)}
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: r,
                        border: yeniRenk === r ? '2.5px solid #0F172A' : '1px solid #FFFFFF',
                        cursor: 'pointer',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
              Uzmanlık Alanı (Orkestracı ne zaman bu ajana yönlendirsin?) *
            </label>
            <input
              type="text"
              placeholder="Örn: Yasin Çiçen danışmanlık harcamaları, taşeron adına mahsup ve anlaşma takibi"
              value={yeniUzmanlik}
              onChange={(e) => setYeniUzmanlik(e.target.value)}
              style={{ width: '100%', height: 40, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              required
            />
          </div>

          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 5 }}>
              Sorumlu Olduğu Modüller (Boş bırakılırsa tüm modüllere erişebilir)
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {Object.entries(HEDEF_MODUL_META).map(([key, meta]) => {
                const secili = yeniModuller.includes(key)
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setYeniModuller((p) => (p.includes(key) ? p.filter((x) => x !== key) : [...p, key]))}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 999,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: secili ? `1.5px solid ${meta.renk}` : '1px solid #CBD5E1',
                      background: secili ? meta.bg : '#FFFFFF',
                      color: secili ? meta.renk : '#475569',
                    }}
                  >
                    {secili ? '✓ ' : ''}{meta.ikon} {meta.etiket}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
              Sistem Prompt&apos;u (Ajanın Rolü &amp; Detaylı Talimatları)
            </label>
            <textarea
              rows={4}
              placeholder="Bu uzman ajanın nasıl davranacağını, verileri nasıl analiz edeceğini yazın..."
              value={yeniPrompt}
              onChange={(e) => setYeniPrompt(e.target.value)}
              style={TEXTAREA_STIL}
            />
          </div>

          <div>
            <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
              Özel İş Kuralları &amp; Şirket Bilgileri (Opsiyonel)
            </label>
            <textarea
              rows={3}
              placeholder="Örn: Şirket içi kısaltmalar, varsayılan kasalar, özel istisnalar..."
              value={yeniKurallar}
              onChange={(e) => setYeniKurallar(e.target.value)}
              style={TEXTAREA_STIL}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button
              type="button"
              onClick={() => setYeniFormAcik(false)}
              style={{ padding: '8px 14px', borderRadius: 10, border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
            >
              İptal
            </button>
            <button
              type="submit"
              disabled={kaydediliyor}
              style={{ padding: '8px 18px', borderRadius: 10, border: 'none', background: '#0F766E', color: '#FFFFFF', fontWeight: 800, fontSize: 12.5, cursor: 'pointer' }}
            >
              {kaydediliyor ? 'Kaydediliyor...' : '✓ Uzman Ajanı Oluştur'}
            </button>
          </div>
        </form>
      )}

      {/* 1. BAŞ ORKESTRACI AJAN KARTI */}
      <div style={{
        background: '#FFFFFF',
        border: '1.5px solid #0F766E',
        borderRadius: 16,
        overflow: 'hidden',
        boxShadow: '0 4px 16px rgba(15, 118, 110, 0.08)',
      }}>
        <div
          onClick={() => setAcikAjanId(acikAjanId === 'orkestrator' ? null : 'orkestrator')}
          style={{
            padding: '13px 16px',
            background: '#F0FDFA',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span style={{ fontSize: 24 }}>{orkestrator.ikon || '🎯'}</span>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14.5, color: '#0F172A' }}>{orkestrator.ad}</strong>
                <span style={{ fontSize: 10.5, fontWeight: 800, padding: '2px 8px', borderRadius: 999, background: '#0F766E', color: '#FFFFFF' }}>
                  BAŞ ORKESTRACI
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                {orkestrator.aciklama}
              </div>
            </div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#0F766E', whiteSpace: 'nowrap' }}>
            {acikAjanId === 'orkestrator' ? '▲ Gizle' : '✏️ Prompt Düzenle'}
          </span>
        </div>

        {acikAjanId === 'orkestrator' && (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 12, borderTop: '1px solid #CCFBF1' }}>
            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                Orkestracı Adı
              </label>
              <input
                type="text"
                value={orkestrator.ad}
                onChange={(e) => orkestratorAlanDegistir('ad', e.target.value)}
                style={{ width: '100%', height: 40, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
              />
            </div>

            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                Orkestracı Sistem Prompt&apos;u (Sohbeti nasıl yöneteceği ve ne zaman hangi uzmana yönlendireceği)
              </label>
              <textarea
                rows={7}
                value={orkestrator.sistemPrompt}
                onChange={(e) => orkestratorAlanDegistir('sistemPrompt', e.target.value)}
                style={TEXTAREA_STIL}
              />
            </div>

            <div>
              <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                Genel İş Kurallarımız &amp; Çalışma Prensipleri (Tüm otomasyona temel kurallar)
              </label>
              <textarea
                rows={4}
                placeholder="Şirketinizin çalışma düzeni, sık kullanılan kısaltmalar, şantiye kuralları..."
                value={orkestrator.isKurallari || ''}
                onChange={(e) => orkestratorAlanDegistir('isKurallari', e.target.value)}
                style={TEXTAREA_STIL}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                disabled={kaydediliyor}
                onClick={() => konfigGuncelleVeKaydet(ajanKonfig, '✅ Orkestracı promptu kaydedildi')}
                style={{
                  padding: '9px 18px',
                  borderRadius: 10,
                  border: 'none',
                  background: '#0F766E',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: 13,
                  cursor: 'pointer',
                }}
              >
                {kaydediliyor ? 'Kaydediliyor...' : '💾 Orkestracıyı Kaydet'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2. UZMAN AJANLAR LİSTESİ */}
      <div style={{ fontSize: 13, fontWeight: 800, color: '#334155', marginTop: 4 }}>
        🤝 Uzman Ajanlar ({uzmanlar.filter((u) => u.aktif !== false).length} Aktif / {uzmanlar.length} Toplam)
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {uzmanlar.map((u) => {
          const acik = acikAjanId === u.id
          return (
            <div
              key={u.id}
              style={{
                background: '#FFFFFF',
                border: '1px solid #E2E8F0',
                borderLeft: `4px solid ${u.aktif ? (u.renk || '#0F766E') : '#94A3B8'}`,
                borderRadius: 14,
                overflow: 'hidden',
                opacity: u.aktif ? 1 : 0.72,
              }}
            >
              <div
                onClick={() => setAcikAjanId(acik ? null : u.id)}
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  background: acik ? '#F8FAFC' : '#FFFFFF',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontSize: 22 }}>{u.ikon || '🤖'}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 14, color: '#0F172A' }}>{u.ad}</strong>
                      <span style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '1px 7px',
                        borderRadius: 999,
                        background: u.aktif ? '#ECFDF5' : '#F1F5F9',
                        color: u.aktif ? '#047857' : '#64748B',
                      }}>
                        {u.aktif ? 'Aktif' : 'Pasif'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                      {u.uzmanlikAlani || 'Uzmanlık alanı belirtilmedi'}
                    </div>
                    {u.sorumluModuller?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 5 }}>
                        {u.sorumluModuller.map((mk) => {
                          const meta = HEDEF_MODUL_META[mk]
                          if (!meta) return null
                          return (
                            <span
                              key={mk}
                              style={{
                                fontSize: 10.5,
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: 6,
                                background: meta.bg,
                                color: meta.renk,
                                border: `1px solid ${meta.border}`,
                              }}
                            >
                              {meta.ikon} {meta.etiket}
                            </span>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => uzmanAktifToggle(u)}
                    style={{
                      padding: '5px 9px',
                      borderRadius: 8,
                      border: '1px solid #CBD5E1',
                      background: u.aktif ? '#FFFBEB' : '#ECFDF5',
                      color: u.aktif ? '#B45309' : '#047857',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {u.aktif ? 'Duraklat' : 'Aktif Et'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAcikAjanId(acik ? null : u.id)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: 8,
                      border: '1px solid #CBD5E1',
                      background: '#F8FAFC',
                      color: '#334155',
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {acik ? '▲ Kapat' : '✏️ Düzenle'}
                  </button>
                </div>
              </div>

              {acik && (
                <div style={{ padding: 14, borderTop: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="finans-form-satir-2">
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                        Ajan Adı
                      </label>
                      <input
                        type="text"
                        value={u.ad}
                        onChange={(e) => uzmanAlanDegistir(u.id, 'ad', e.target.value)}
                        style={{ width: '100%', height: 40, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                        Uzmanlık Alanı (Orkestracı için yönlendirme özeti)
                      </label>
                      <input
                        type="text"
                        value={u.uzmanlikAlani}
                        onChange={(e) => uzmanAlanDegistir(u.id, 'uzmanlikAlani', e.target.value)}
                        style={{ width: '100%', height: 40, padding: '8px 10px', borderRadius: 10, border: '1px solid #CBD5E1', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 5 }}>
                      Sorumlu Modüller
                    </label>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {Object.entries(HEDEF_MODUL_META).map(([key, meta]) => {
                        const secili = (u.sorumluModuller || []).includes(key)
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => uzmanModulToggle(u.id, key)}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: secili ? `1.5px solid ${meta.renk}` : '1px solid #CBD5E1',
                              background: secili ? meta.bg : '#FFFFFF',
                              color: secili ? meta.renk : '#475569',
                            }}
                          >
                            {secili ? '✓ ' : ''}{meta.ikon} {meta.etiket}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                      Sistem Prompt&apos;u (Bu uzmanın rolü ve görev tanımı)
                    </label>
                    <textarea
                      rows={5}
                      value={u.sistemPrompt}
                      onChange={(e) => uzmanAlanDegistir(u.id, 'sistemPrompt', e.target.value)}
                      style={TEXTAREA_STIL}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#334155', display: 'block', marginBottom: 4 }}>
                      İş Kurallarımız &amp; Özel Talimatlar
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Bu alandaki özel kurallarınızı, şablonlarınızı ve iş akışınızı yazın..."
                      value={u.isKurallari || ''}
                      onChange={(e) => uzmanAlanDegistir(u.id, 'isKurallari', e.target.value)}
                      style={TEXTAREA_STIL}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 4 }}>
                    <button
                      type="button"
                      onClick={() => uzmanSil(u)}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 9,
                        border: '1px solid #FECDD3',
                        background: '#FFF1F2',
                        color: '#BE123C',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      🗑️ Ajanı Sil
                    </button>
                    <button
                      type="button"
                      disabled={kaydediliyor}
                      onClick={() => konfigGuncelleVeKaydet(ajanKonfig, `✅ "${u.ad}" promptu kaydedildi`)}
                      style={{
                        padding: '8px 18px',
                        borderRadius: 10,
                        border: 'none',
                        background: u.renk || '#0F766E',
                        color: '#FFFFFF',
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {kaydediliyor ? 'Kaydediliyor...' : '💾 Değişiklikleri Kaydet'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
