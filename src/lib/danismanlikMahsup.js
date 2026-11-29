import { paraFormatla } from './format'

export const DANISMANLIK_ODEME_KAYNAKLARI = [
  'Ruha Ziraat',
  'Ruha QNB',
  'Ruha Garanti',
  'Ruha Emlak Bank',
  'Merkez Kasa',
  'Serhat Kasa',
  'Abdullah Kasa',
  'Fuat Kasa',
  'Ziraat Kredi Kartı',
  'Garanti Kredi Kartı',
  'Qnb Kredi Kartı',
  'Elden / Nakit',
]

export function imalatAnlasmaTutariGetir(imalat) {
  if (!imalat) return 0
  const acikTutar = Number(imalat.anlasma_tutari)
  if (Number.isFinite(acikTutar) && acikTutar > 0) return acikTutar
  return 0
}

export function imalatHesapOzeti(imalat, cariKayitlar = []) {
  const anlasmaTutari = imalatAnlasmaTutariGetir(imalat)
  if (!imalat?.id) {
    return {
      anlasmaTutari: 0,
      direktOdenen: 0,
      mahsupKesinti: 0,
      toplamDusulen: 0,
      kalanBakiye: 0,
      mahsupKayitlari: [],
      direktKayitlari: [],
    }
  }

  let direktOdenen = 0
  let mahsupKesinti = 0
  const mahsupKayitlari = []
  const direktKayitlari = []

  ;(cariKayitlar || []).forEach((r) => {
    if (r.bagli_imalat_id !== imalat.id) return
    const harcama = (Number(r.resmi_harcama) || 0) + (Number(r.gayriresmi_harcama) || 0)
    if (harcama <= 0) return
    if (r.mahsup_taseron_adina) {
      mahsupKesinti += harcama
      mahsupKayitlari.push(r)
    } else {
      direktOdenen += harcama
      direktKayitlari.push(r)
    }
  })

  const toplamDusulen = direktOdenen + mahsupKesinti
  const kalanBakiye = anlasmaTutari > 0 ? anlasmaTutari - toplamDusulen : 0

  return {
    anlasmaTutari,
    direktOdenen,
    mahsupKesinti,
    toplamDusulen,
    kalanBakiye,
    mahsupKayitlari,
    direktKayitlari,
  }
}

export function mahsupWhatsappMetniOlustur({
  projeAd = 'Danışmanlık',
  kayit,
  imalat = null,
  ozet = null,
  linkDahil = true,
}) {
  if (!kayit) return ''
  const tutar = (Number(kayit.resmi_harcama) || 0) + (Number(kayit.gayriresmi_harcama) || 0)
  const tarihStr = kayit.tarih
    ? new Date(`${String(kayit.tarih).slice(0, 10)}T12:00:00`).toLocaleDateString('tr-TR')
    : '—'
  const isResmi = (Number(kayit.resmi_harcama) || 0) > 0
  const islemTurEtiket = isResmi ? 'Resmi Harcama' : 'Gayri Resmi Harcama'
  const isMahsup = Boolean(kayit.mahsup_taseron_adina)

  const imalatAd = imalat?.is_kalemi || kayit.bagli_imalat_ad || ''
  const taseronAd = imalat?.firma_kisi || kayit.bagli_taseron_ad || kayit.fiilen_odenen_kisi || ''
  const imalatEtiket = imalatAd && taseronAd && !imalatAd.toLowerCase().includes(taseronAd.toLowerCase())
    ? `${imalatAd} — ${taseronAd}`
    : (imalatAd || taseronAd || 'Belirtilmedi')

  const satirlar = [
    isMahsup
      ? '⚠️ *TAŞERON ADINA ÖDEME (MAHSUP BİLDİRİMİ)*'
      : '🔨 *ANLAŞMALI İMALAT / TAŞERON ÖDEMESİ*',
    `🏗️ *Proje:* ${projeAd} (Danışmanlık)`,
    `📌 *İşlem Türü:* ${islemTurEtiket}`,
    kayit.odeme_kaynagi ? `💳 *Ödeme Kaynağı:* ${kayit.odeme_kaynagi}` : null,
    kayit.fiilen_odenen_kisi
      ? `🏢 *${isMahsup ? 'İlgili Taşeron / Cari' : 'Ödenen Cari / Taşeron'}:* ${kayit.fiilen_odenen_kisi}`
      : null,
    isMahsup && kayit.ucuncu_kisi_bilgi
      ? `👤 *Parayı Fiilen Alan (3. Kişi):* ${kayit.ucuncu_kisi_bilgi}`
      : null,
    `💵 *Ödenen Tutar:* ${paraFormatla(tutar)} ₺`,
    `📅 *İşlem Tarihi:* ${tarihStr}`,
    kayit.gider_aciklama ? `📝 *Açıklama:* ${kayit.gider_aciklama}` : null,
    '',
    isMahsup ? '📉 *MAHSUP / ANLAŞMA ÖZETİ*' : '📋 *ANLAŞMA ÖZETİ*',
    `🔨 *${isMahsup ? 'Mahsup Edilecek İş / Taşeron' : 'İlgili İş / Taşeron'}:* ${imalatEtiket}`,
  ]

  if (ozet && ozet.anlasmaTutari > 0) {
    satirlar.push(`📋 *Toplam Anlaşma:* ${paraFormatla(ozet.anlasmaTutari)} ₺`)
    satirlar.push(`✅ *Taşerona Direkt Ödenen:* ${paraFormatla(ozet.direktOdenen)} ₺`)
    if (ozet.mahsupKesinti > 0) {
      satirlar.push(`⚡ *Taşeron Adına Kesintiler (Bu Dahil):* ${paraFormatla(ozet.mahsupKesinti)} ₺`)
    }
    satirlar.push(`💰 *Taşerona Kalan Net Bakiye:* ${paraFormatla(ozet.kalanBakiye)} ₺`)
  }

  if (isMahsup) {
    satirlar.push('')
    satirlar.push(
      `📌 *Muhasebe Notu:* Bu ${paraFormatla(tutar)} ₺ tutar ${imalatEtiket} taşeron hakedişinden/carisinden düşülecektir.`
    )
  }

  if (kayit.tabloda_gizli) {
    satirlar.push('🙈 *Not:* Anlaşma gereği ödeme olduğu için müşteri cari tablosunda gizlidir.')
  }

  if (kayit.not_metni) {
    satirlar.push(`🗒️ *Ek Not:* ${kayit.not_metni}`)
  }

  if (linkDahil && kayit.belge_url) {
    satirlar.push(`🔗 *Belge:* ${kayit.belge_url}`)
  }

  return satirlar.filter((s) => s !== null && s !== undefined).join('\n').trim()
}
