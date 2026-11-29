import { supabase } from './supabase'

export const KEY_WHATSAPP_PAYLASIM_SAYAC = 'finans_whatsapp_paylasim_sayac_v1'

const yereldenOku = () => {
  try {
    const raw = localStorage.getItem(KEY_WHATSAPP_PAYLASIM_SAYAC)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

const yereleYaz = (harita) => {
  try {
    localStorage.setItem(KEY_WHATSAPP_PAYLASIM_SAYAC, JSON.stringify(harita))
  } catch {
    // ignore storage quota errors
  }
}

const birlestir = (yerel, uzak) => {
  const sonuc = { ...uzak }
  for (const [k, v] of Object.entries(yerel || {})) {
    const yerelAdet = Number(v?.count) || 0
    const uzakAdet = Number(sonuc[k]?.count) || 0
    if (yerelAdet > uzakAdet) {
      sonuc[k] = v
    }
  }
  return sonuc
}

export async function paylasimSayaclariYukle() {
  const yerel = yereldenOku()
  try {
    const { data, error } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', KEY_WHATSAPP_PAYLASIM_SAYAC)
      .maybeSingle()

    if (!error && data?.deger) {
      const uzak = JSON.parse(data.deger) || {}
      const birlesik = birlestir(yerel, uzak)
      yereleYaz(birlesik)
      return birlesik
    }
  } catch (err) {
    console.warn('Paylaşım sayaçları yüklenemedi:', err)
  }
  return yerel
}

export async function paylasimSayacArtir(kayitKey, paylasan = '') {
  if (!kayitKey) return yereldenOku()

  const mevcut = await paylasimSayaclariYukle()
  const onceki = mevcut[kayitKey] || { count: 0 }
  const guncel = {
    ...mevcut,
    [kayitKey]: {
      count: (Number(onceki.count) || 0) + 1,
      sonPaylasim: new Date().toISOString(),
      paylasan: paylasan || onceki.paylasan || '',
    },
  }

  yereleYaz(guncel)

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

export function paylasimAdetGetir(harita, kayitKey) {
  return Number(harita?.[kayitKey]?.count) || 0
}
