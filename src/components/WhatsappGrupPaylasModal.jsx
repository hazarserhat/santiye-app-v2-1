import { useState } from 'react'
import {
  VARSAYILAN_WP_GRUPLAR,
  paylasimAdetGetir,
  wpGrupEkle,
  wpGrupSil,
} from '../lib/paylasimSayac'

const IKON_SECENEKLERI = ['📊', '🏗️', '💼', '🧾', '👥', '💬', '👤']

/**
 * WhatsApp paylaşımında hedef grubu seçtiren, seçilen grubun sayacını ayrı tutan
 * ve kullanıcıya kendi WhatsApp gruplarını ekleyip yönetme imkanı veren modal.
 */
export default function WhatsappGrupPaylasModal({
  acik,
  onKapat,
  kayitKey,
  kayitBaslik = '',
  gruplar = VARSAYILAN_WP_GRUPLAR,
  onGruplarDegisti,
  paylasimSayaclari = {},
  onGrupSecildi,
  ekAksiyonlar = null, // Opsiyonel: { onTelegram, onEposta, onKopyala, kopyalandi }
}) {
  const [yeniGrupAcik, setYeniGrupAcik] = useState(false)
  const [yeniGrupAd, setYeniGrupAd] = useState('')
  const [yeniGrupIkon, setYeniGrupIkon] = useState('📊')
  const [yeniGrupMuhasebe, setYeniGrupMuhasebe] = useState(true)
  const [isleniyor, setIsleniyor] = useState(false)

  if (!acik) return null

  const aktifGruplar = Array.isArray(gruplar) && gruplar.length > 0 ? gruplar : VARSAYILAN_WP_GRUPLAR

  const grupKaydet = async (e) => {
    e.preventDefault()
    if (!yeniGrupAd.trim()) return
    setIsleniyor(true)
    const guncel = await wpGrupEkle({
      ad: yeniGrupAd.trim(),
      ikon: yeniGrupIkon,
      muhasebeSayar: yeniGrupMuhasebe,
    })
    onGruplarDegisti?.(guncel)
    setYeniGrupAd('')
    setYeniGrupAcik(false)
    setIsleniyor(false)
  }

  const grupKaldir = async (e, grup) => {
    e.stopPropagation()
    if (grup.sabit || grup.id === 'muhasebe') return
    if (!window.confirm(`"${grup.ad}" grubunu paylaşım listesinden kaldırmak istiyor musunuz?`)) return
    setIsleniyor(true)
    const guncel = await wpGrupSil(grup.id)
    onGruplarDegisti?.(guncel)
    setIsleniyor(false)
  }

  return (
    <div
      onClick={onKapat}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.62)',
        zIndex: 10002,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#FFFFFF',
          borderRadius: 18,
          padding: 16,
          boxShadow: '0 22px 50px rgba(15, 23, 42, 0.28)',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {/* Başlık */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 800, color: '#0F172A' }}>
              💬 Hangi WhatsApp Grubuna Paylaşılacak?
            </div>
            {kayitBaslik && (
              <div style={{ fontSize: 12, color: '#64748B', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {kayitBaslik}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onKapat}
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: 8,
              padding: '5px 10px',
              fontSize: 13,
              fontWeight: 700,
              color: '#475569',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ fontSize: 12, color: '#475569', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '8px 10px', lineHeight: 1.45 }}>
          Hedef grubu seçin; WhatsApp açılacak ve <strong>sadece seçtiğiniz grubun sayacı</strong> artacaktır.
          <strong> Muhasebe</strong> işaretli gruplara paylaşılınca kayıt otomatik <strong>✅ Paylaşıldı</strong> olur.
        </div>

        {/* Grup Butonları */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {aktifGruplar.map((grup) => {
            const adet = paylasimAdetGetir(paylasimSayaclari, kayitKey, grup.id)
            return (
              <div
                key={grup.id}
                style={{ display: 'flex', alignItems: 'stretch', gap: 6 }}
              >
                <button
                  type="button"
                  onClick={() => onGrupSecildi?.(grup)}
                  style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '11px 12px',
                    borderRadius: 12,
                    border: grup.muhasebeSayar ? '1.5px solid #25D366' : '1px solid #CBD5E1',
                    background: grup.muhasebeSayar ? '#F0FDF4' : '#FFFFFF',
                    color: '#0F172A',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{grup.ikon || '💬'}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: grup.muhasebeSayar ? '#14532D' : '#0F172A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {grup.ad}
                      </div>
                      <div style={{ fontSize: 11, color: grup.muhasebeSayar ? '#15803D' : '#64748B', marginTop: 1 }}>
                        {grup.muhasebeSayar ? '✅ Muhasebe paylaşımı sayar' : 'Sadece kendi grubunda sayar'}
                      </div>
                    </div>
                  </div>

                  <span
                    style={{
                      flexShrink: 0,
                      fontSize: 11.5,
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: adet > 0 ? '#25D366' : '#F1F5F9',
                      color: adet > 0 ? '#FFFFFF' : '#64748B',
                    }}
                  >
                    {adet > 0 ? `${adet}x` : '0'}
                  </span>
                </button>

                {!grup.sabit && grup.id !== 'muhasebe' && (
                  <button
                    type="button"
                    disabled={isleniyor}
                    onClick={(e) => grupKaldir(e, grup)}
                    title="Grubu listeden kaldır"
                    style={{
                      width: 34,
                      borderRadius: 10,
                      border: '1px solid #FECDD3',
                      background: '#FFF1F2',
                      color: '#E11D48',
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      flexShrink: 0,
                    }}
                  >
                    🗑️
                  </button>
                )}
              </div>
            )
          })}
        </div>

        {/* Yeni Grup Ekleme Bölümü */}
        {!yeniGrupAcik ? (
          <button
            type="button"
            onClick={() => setYeniGrupAcik(true)}
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              border: '1px dashed #94A3B8',
              background: '#F8FAFC',
              color: '#334155',
              fontSize: 12.5,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            + Yeni WhatsApp Grubu Tanımla
          </button>
        ) : (
          <form
            onSubmit={grupKaydet}
            style={{
              background: '#F8FAFC',
              border: '1px solid #CBD5E1',
              borderRadius: 12,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: '#0F172A' }}>Yeni WhatsApp Grubu Ekle</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {IKON_SECENEKLERI.map((ik) => (
                <button
                  key={ik}
                  type="button"
                  onClick={() => setYeniGrupIkon(ik)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    border: yeniGrupIkon === ik ? '2px solid #0F766E' : '1px solid #CBD5E1',
                    background: yeniGrupIkon === ik ? '#F0FDFA' : '#FFFFFF',
                    fontSize: 15,
                    cursor: 'pointer',
                  }}
                >
                  {ik}
                </button>
              ))}
            </div>
            <input
              type="text"
              placeholder="Örn: Ruha Muhasebe Grubu, Ortaklar..."
              value={yeniGrupAd}
              onChange={(e) => setYeniGrupAd(e.target.value)}
              style={{
                width: '100%',
                height: 38,
                padding: '6px 10px',
                borderRadius: 9,
                border: '1px solid #CBD5E1',
                fontSize: 13,
                boxSizing: 'border-box',
              }}
              required
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, fontWeight: 600, color: '#14532D', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={yeniGrupMuhasebe}
                onChange={(e) => setYeniGrupMuhasebe(e.target.checked)}
                style={{ width: 15, height: 15, accentColor: '#16A34A' }}
              />
              Bu grupta paylaşılınca "Paylaşıldı" say (Muhasebe grubu)
            </label>
            <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => { setYeniGrupAcik(false); setYeniGrupAd('') }}
                style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#FFFFFF', color: '#475569', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                İptal
              </button>
              <button
                type="submit"
                disabled={isleniyor || !yeniGrupAd.trim()}
                style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: '#0F766E', color: '#FFFFFF', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                {isleniyor ? 'Ekleniyor...' : '✓ Grubu Ekle'}
              </button>
            </div>
          </form>
        )}

        {/* Diğer Paylaşım Kanalları (Finans sayfası için opsiyonel) */}
        {ekAksiyonlar && (
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: 10, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {ekAksiyonlar.onTelegram && (
              <button
                type="button"
                onClick={ekAksiyonlar.onTelegram}
                style={{ flex: '1 1 95px', padding: '7px 10px', borderRadius: 9, border: '1px solid #BFDBFE', background: '#EFF6FF', color: '#1D4ED8', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ✈️ Telegram
              </button>
            )}
            {ekAksiyonlar.onEposta && (
              <button
                type="button"
                onClick={ekAksiyonlar.onEposta}
                style={{ flex: '1 1 95px', padding: '7px 10px', borderRadius: 9, border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
              >
                ✉️ E-posta
              </button>
            )}
            {ekAksiyonlar.onKopyala && (
              <button
                type="button"
                onClick={ekAksiyonlar.onKopyala}
                style={{
                  flex: '1 1 110px',
                  padding: '7px 10px',
                  borderRadius: 9,
                  border: '1px solid #CBD5E1',
                  background: ekAksiyonlar.kopyalandi ? '#DCFCE7' : '#F8FAFC',
                  color: ekAksiyonlar.kopyalandi ? '#166534' : '#334155',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {ekAksiyonlar.kopyalandi ? '✓ Kopyalandı' : '📋 Metni Kopyala'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
