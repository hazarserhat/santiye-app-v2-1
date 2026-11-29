import { supabase } from './supabase'

export const KEY_WHATSAPP_PAYLASIM_SAYAC = 'finans_whatsapp_paylasim_sayac_v1'
export const KEY_WHATSAPP_GRUPLAR = 'finans_whatsapp_gruplar_v1'

export const VARSAYILAN_WP_GRUPLAR = [
  { id: 'muhasebe', ad: 'Muhasebe Grubu', ikon: '📊', muhasebeSayar: true, sabit: true },
  { id: 'santiye', ad: 'Şantiye / Yönetim Grubu', ikon: '🏗️', muhasebeSayar: false, sabit: false },
  { id: 'diger', ad: 'Diğer / Kişisel', ikon: '👤', muhasebeSayar: false, sabit: false },
]

const yereldenOku = (anahtar, varsayilan) => {
  try {
    const raw = localStorage.getItem(anahtar)
    if (!raw) return varsayilan
    const parsed = JSON.parse(raw)
    if (Array.isArray(varsayilan)) {
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : varsayilan
    }
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : varsayilan
  } catch {
    return varsayilan
  }
}

const yereleYaz = (anahtar, veri) => {
  try {
    localStorage.setItem(anahtar, JSON.stringify(veri))
  } catch {
    // ignore storage quota errors
  }
}

const gruplariNormalizeEt = (liste) => {
  const gecerli = Array.isArray(liste) ? liste.filter((g) => g && g.id && g.ad) : []
  const muhasebeVar = gecerli.some((g) => g.id === 'muhasebe')
  if (!muhasebeVar) {
    return [VARSAYILAN_WP_GRUPLAR[0], ...gecerli]
  }
  return gecerli.map((g) => (g.id === 'muhasebe' ? { ...g, sabit: true } : g))
}

export async function wpGruplariYukle() {
  const yerel = gruplariNormalizeEt(yereldenOku(KEY_WHATSAPP_GRUPLAR, VARSAYILAN_WP_GRUPLAR))
  try {
    const { data, error } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', KEY_WHATSAPP_GRUPLAR)
      .maybeSingle()

    if (!error && data?.deger) {
      const uzak = gruplariNormalizeEt(JSON.parse(data.deger))
      yereleYaz(KEY_WHATSAPP_GRUPLAR, uzak)
      return uzak
    }
  } catch (err) {
    console.warn('WhatsApp grupları yüklenemedi:', err)
  }
  return yerel
}

export async function wpGruplariKaydet(yeniListe) {
  const temiz = gruplariNormalizeEt(yeniListe)
  yereleYaz(KEY_WHATSAPP_GRUPLAR, temiz)
  try {
    await supabase
      .from('sistem_ayarlari')
      .upsert(
        { anahtar: KEY_WHATSAPP_GRUPLAR, deger: JSON.stringify(temiz) },
        { onConflict: 'anahtar' }
      )
  } catch (err) {
    console.warn('WhatsApp grupları Supabase\'e yazılamadı:', err)
  }
  return temiz
}

export async function wpGrupEkle({ ad, ikon = '💬', muhasebeSayar = false }) {
  const temizAd = (ad || '').trim()
  if (!temizAd) return wpGruplariYukle()
  const mevcut = await wpGruplariYukle()
  const slug = temizAd
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  const yeniId = `${slug || 'grup'}-${Date.now().toString(36).slice(-4)}`
  const yeniGrup = {
    id: yeniId,
    ad: temizAd,
    ikon: ikon || '💬',
    muhasebeSayar: Boolean(muhasebeSayar),
    sabit: false,
  }
  return wpGruplariKaydet([...mevcut, yeniGrup])
}

export async function wpGrupSil(grupId) {
  if (!grupId || grupId === 'muhasebe') return wpGruplariYukle()
  const mevcut = await wpGruplariYukle()
  return wpGruplariKaydet(mevcut.filter((g) => g.id !== grupId))
}

const kayitBirlestir = (a, b) => {
  if (!a) return b
  if (!b) return a

  const grupHarita = {}
  const aGruplar = a.gruplar || (Number(a.count) > 0 ? { muhasebe: { count: Number(a.count), sonPaylasim: a.sonPaylasim, paylasan: a.paylasan } } : {})
  const bGruplar = b.gruplar || (Number(b.count) > 0 ? { muhasebe: { count: Number(b.count), sonPaylasim: b.sonPaylasim, paylasan: b.paylasan } } : {})

  const tumGrupIdler = new Set([...Object.keys(aGruplar), ...Object.keys(bGruplar)])
  let toplam = 0
  for (const gid of tumGrupIdler) {
    const ga = aGruplar[gid]
    const gb = bGruplar[gid]
    const adetA = Number(ga?.count) || 0
    const adetB = Number(gb?.count) || 0
    const kazanan = adetA >= adetB ? ga : gb
    if (kazanan && (Number(kazanan.count) || 0) > 0) {
      grupHarita[gid] = kazanan
      toplam += Number(kazanan.count) || 0
    }
  }

  const maxToplam = Math.max(toplam, Number(a.count) || 0, Number(b.count) || 0)
  const son = (a.sonPaylasim || '') >= (b.sonPaylasim || '') ? a : b

  return {
    count: maxToplam,
    sonPaylasim: son.sonPaylasim || '',
    paylasan: son.paylasan || '',
    gruplar: grupHarita,
  }
}

const birlestir = (yerel, uzak) => {
  const sonuc = { ...(uzak || {}) }
  for (const [k, v] of Object.entries(yerel || {})) {
    sonuc[k] = kayitBirlestir(v, sonuc[k])
  }
  return sonuc
}

export async function paylasimSayaclariYukle() {
  const yerel = yereldenOku(KEY_WHATSAPP_PAYLASIM_SAYAC, {})
  try {
    const { data, error } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', KEY_WHATSAPP_PAYLASIM_SAYAC)
      .maybeSingle()

    if (!error && data?.deger) {
      const uzak = JSON.parse(data.deger) || {}
      const birlesik = birlestir(yerel, uzak)
      yereleYaz(KEY_WHATSAPP_PAYLASIM_SAYAC, birlesik)
      return birlesik
    }
  } catch (err) {
    console.warn('Paylaşım sayaçları yüklenemedi:', err)
  }
  return yerel
}

export async function paylasimSayacArtir(kayitKey, paylasan = '', grupId = 'muhasebe') {
  if (!kayitKey) return yereldenOku(KEY_WHATSAPP_PAYLASIM_SAYAC, {})

  const hedefGrupId = grupId || 'muhasebe'
  const simdi = new Date().toISOString()
  const mevcut = await paylasimSayaclariYukle()
  const onceki = mevcut[kayitKey] || { count: 0 }

  // Eski formatta (gruplar alanı olmadan) kaydedilmiş sayaçları 'muhasebe' grubuna taşı
  const mevcutGruplar = onceki.gruplar
    ? { ...onceki.gruplar }
    : (Number(onceki.count) > 0
      ? { muhasebe: { count: Number(onceki.count), sonPaylasim: onceki.sonPaylasim || '', paylasan: onceki.paylasan || '' } }
      : {})

  const oncekiGrup = mevcutGruplar[hedefGrupId] || { count: 0 }
  mevcutGruplar[hedefGrupId] = {
    count: (Number(oncekiGrup.count) || 0) + 1,
    sonPaylasim: simdi,
    paylasan: paylasan || oncekiGrup.paylasan || '',
  }

  const yeniToplam = Object.values(mevcutGruplar).reduce((t, g) => t + (Number(g?.count) || 0), 0)

  const guncel = {
    ...mevcut,
    [kayitKey]: {
      count: Math.max(yeniToplam, (Number(onceki.count) || 0) + 1),
      sonPaylasim: simdi,
      paylasan: paylasan || onceki.paylasan || '',
      gruplar: mevcutGruplar,
    },
  }

  yereleYaz(KEY_WHATSAPP_PAYLASIM_SAYAC, guncel)

  try {
    await supabase
      .from('sistem_ayarlari')
      .upsert(
        { anahtar: KEY_WHATSAPP_PAYLASIM_SAYAC, deger: JSON.stringify(guncel) },
        { onConflict: 'anahtar' }
      )
  } catch (err) {
    console.warn('Paylaşım sayacı Supabase\'e yazılamadı:', err)
  }

  return guncel
}

export function paylasimAdetGetir(harita, kayitKey, grupId = null) {
  const kayit = harita?.[kayitKey]
  if (!kayit) return 0
  if (!grupId) return Number(kayit.count) || 0
  if (kayit.gruplar && typeof kayit.gruplar === 'object') {
    return Number(kayit.gruplar[grupId]?.count) || 0
  }
  // Eski (grupsuz) kayıtları varsayılan olarak muhasebe grubunda say
  return grupId === 'muhasebe' ? (Number(kayit.count) || 0) : 0
}

export function muhasebeGrupSayisiGetir(harita, kayitKey, gruplar = VARSAYILAN_WP_GRUPLAR) {
  const kayit = harita?.[kayitKey]
  if (!kayit) return 0
  const liste = Array.isArray(gruplar) && gruplar.length > 0 ? gruplar : VARSAYILAN_WP_GRUPLAR
  const muhasebeIdler = liste.filter((g) => g.muhasebeSayar).map((g) => g.id)
  if (muhasebeIdler.length === 0) muhasebeIdler.push('muhasebe')

  if (kayit.gruplar && typeof kayit.gruplar === 'object') {
    return muhasebeIdler.reduce((toplam, gid) => toplam + (Number(kayit.gruplar[gid]?.count) || 0), 0)
  }
  return Number(kayit.count) || 0
}

export function paylasimGrupOzetGetir(harita, kayitKey, gruplar = VARSAYILAN_WP_GRUPLAR) {
  const kayit = harita?.[kayitKey]
  if (!kayit) return []
  const liste = Array.isArray(gruplar) && gruplar.length > 0 ? gruplar : VARSAYILAN_WP_GRUPLAR

  const sonuc = []
  const islenenIdler = new Set()

  for (const g of liste) {
    const adet = paylasimAdetGetir(harita, kayitKey, g.id)
    if (adet > 0) {
      sonuc.push({ ...g, count: adet })
      islenenIdler.add(g.id)
    }
  }

  // Silinmiş bir gruptan kalan geçmiş paylaşım varsa onu da koru
  if (kayit.gruplar && typeof kayit.gruplar === 'object') {
    for (const [gid, bilgi] of Object.entries(kayit.gruplar)) {
      if (!islenenIdler.has(gid) && (Number(bilgi?.count) || 0) > 0) {
        sonuc.push({ id: gid, ad: gid, ikon: '💬', muhasebeSayar: false, count: Number(bilgi.count) })
      }
    }
  }

  return sonuc
}
