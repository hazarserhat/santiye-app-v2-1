import { supabase } from './supabase'
import { paraFormatla } from './format'
import { operasyonVerisiYukle, operasyonVerisiKaydet } from './operasyonKayit'
import { KEY_VERILEN_SOZLER } from '../components/VerilenSozlerPanel'
import {
  KEY_MUHASEBE_CALISANLAR,
  KEY_MUHASEBE_FATURALAR,
  KEY_MUHASEBE_BELGELER,
  KEY_MUHASEBE_SIPARISLER,
} from '../pages/Muhasebe'
import {
  YASIN_CICEN_PROJE,
  YASIN_CICEN_CARI_SEED,
  YASIN_CICEN_IMALAT_SEED,
  YASIN_CICEN_NOTLAR_SEED,
} from '../data/yasinCicenSeed'
import { ajanKonfigYukle } from './ajanOrkestrator'

export const KEY_OTOMASYON_KUYRUK = 'otomasyon_denetim_kuyrugu_v1'
export const KEY_ASISTAN_CHAT = 'asistan_chat_gecmisi_v1'
export const KEY_GEMINI_API = 'asistan_gemini_api_key_v1'
const KEY_MAKINE_LISTESI = 'santiye_makine_kayitlari_v1'
const KEY_BINA_NO = 'yarisi_bizden_bina_no_v1'
const DANISMANLIK_STORAGE_KEY = 'danismanlik_verileri_v1'
const YARISI_BIZDEN_CARI_AD = 'Emlak Katılım - Yarısı Bizden'

const VARSAYILAN_DANISMANLIK = {
  aktifProjeId: 'yasin-cicen',
  projeler: [YASIN_CICEN_PROJE],
  cariKayitlar: { 'yasin-cicen': YASIN_CICEN_CARI_SEED },
  imalatKayitlar: { 'yasin-cicen': YASIN_CICEN_IMALAT_SEED },
  calismaNotlari: { 'yasin-cicen': YASIN_CICEN_NOTLAR_SEED },
}

export const HEDEF_MODUL_META = {
  gider: { etiket: 'Finans → Giderler', ikon: '💸', renk: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
  gelir: { etiket: 'Finans → Gelirler', ikon: '💰', renk: '#15803D', bg: '#F0FDF4', border: '#BBF7D0' },
  cek: { etiket: 'Finans → Çekler', ikon: '🧾', renk: '#0369A1', bg: '#F0F9FF', border: '#BAE6FD' },
  virman: { etiket: 'Finans → Kasa Virman / Mutabakat', ikon: '🔄', renk: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' },
  planlanan_odeme: { etiket: 'Finans → Planlanan Ödemeler (Aylık / Maaş)', ikon: '📆', renk: '#059669', bg: '#ECFDF5', border: '#A7F3D0' },
  odeme_vaadi: { etiket: 'Finans → Ödeme Vaatleri', ikon: '🤝', renk: '#D97706', bg: '#FFFBEB', border: '#FDE68A' },
  danismanlik: { etiket: 'Finans → Danışmanlık', ikon: '💼', renk: '#7C3AED', bg: '#F5F3FF', border: '#DDD6FE' },
  anlasma_planlama: { etiket: 'Yönetim → Anlaşma & Planlama', ikon: '📋', renk: '#0284C7', bg: '#E0F2FE', border: '#7DD3FC' },
  mal_siparis: { etiket: 'Muhasebe → Mal Siparişleri', ikon: '📦', renk: '#6D28D9', bg: '#F5F3FF', border: '#DDD6FE' },
  makine: { etiket: 'Saha → İş Makinesi (JCB / Vinç)', ikon: '🚜', renk: '#EA580C', bg: '#FFF7ED', border: '#FED7AA' },
  muhasebe_calisan: { etiket: 'Muhasebe → Çalışanlar (SGK)', ikon: '👷', renk: '#0F766E', bg: '#F0FDFA', border: '#99F6E4' },
  muhasebe_fatura: { etiket: 'Muhasebe → Fatura İşlemleri', ikon: '🧾', renk: '#1D4ED8', bg: '#EFF6FF', border: '#BFDBFE' },
  muhasebe_belge: { etiket: 'Muhasebe → Fatura / İrsaliyeler', ikon: '📄', renk: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  soz_not: { etiket: 'Görevler → Verilen Sözler / Notlar', ikon: '🤝', renk: '#B45309', bg: '#FFFBEB', border: '#FDE68A' },
  gorev: { etiket: 'Görevler → Yeni Görev', ikon: '✅', renk: '#0284C7', bg: '#F0F9FF', border: '#BAE6FD' },
  rehber: { etiket: 'Rehber & Cari Kartlar', ikon: '📇', renk: '#0F766E', bg: '#F0FDFA', border: '#99F6E4' },
  yarisi_bizden: { etiket: 'Portföy → Yarısı Bizden', ikon: '🏛️', renk: '#4F46E5', bg: '#EEF2FF', border: '#C7D2FE' },
}

const bugun = () => new Date().toISOString().slice(0, 10)

const normTr = (s) =>
  String(s || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
    .trim()

const boolOku = (val) => {
  if (typeof val === 'boolean') return val
  const s = normTr(val)
  return s === 'true' || s === 'evet' || s === '1'
}

const sayiOku = (val) => {
  if (typeof val === 'number') return isNaN(val) ? 0 : val
  if (val === null || val === undefined || val === '') return 0
  const temiz = String(val).replace(/[^\d.,-]/g, '')
  if (!temiz) return 0
  // Hem 12.500,50 hem 12500.50 formatlarını destekle
  if (temiz.includes(',') && temiz.includes('.')) {
    return parseFloat(temiz.replace(/\./g, '').replace(',', '.')) || 0
  }
  if (temiz.includes(',')) {
    return parseFloat(temiz.replace(',', '.')) || 0
  }
  // 12.500 gibi binlik nokta kontrolü
  if (/^\d{1,3}(\.\d{3})+$/.test(temiz)) {
    return parseFloat(temiz.replace(/\./g, '')) || 0
  }
  return parseFloat(temiz) || 0
}

function hesaplaMakineTutari(saat, ilkSaatFiyati, sonrakiSaatFiyati) {
  const s = sayiOku(saat)
  const ilk = sayiOku(ilkSaatFiyati)
  const sonraki = sayiOku(sonrakiSaatFiyati)
  if (s <= 0) return 0
  if (ilk <= 0 && sonraki <= 0) return 0
  if (ilk > 0 && sonraki <= 0) return s * ilk
  if (ilk <= 0 && sonraki > 0) return s * sonraki
  if (s <= 1) return s * ilk
  return ilk + (s - 1) * sonraki
}

export async function geminiAnahtariYukle() {
  const envKey = import.meta.env?.VITE_GEMINI_API_KEY
  if (envKey) return envKey
  try {
    const local = localStorage.getItem(KEY_GEMINI_API)
    if (local) return local
  } catch { /* ignore */ }
  try {
    const { data } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', KEY_GEMINI_API)
      .maybeSingle()
    if (data?.deger) {
      try { localStorage.setItem(KEY_GEMINI_API, data.deger) } catch { /* ignore */ }
      return data.deger
    }
  } catch { /* ignore */ }
  return ''
}

export async function geminiAnahtariKaydet(key) {
  const temiz = String(key || '').trim()
  try {
    if (temiz) localStorage.setItem(KEY_GEMINI_API, temiz)
    else localStorage.removeItem(KEY_GEMINI_API)
  } catch { /* ignore */ }
  await supabase
    .from('sistem_ayarlari')
    .upsert({ anahtar: KEY_GEMINI_API, deger: temiz }, { onConflict: 'anahtar' })
}

// =========================================================
// CANLI VERİTABANI BAĞLAMI (60 SN ÖNBELLEKLİ & AKILLI HAFİF MOD)
// =========================================================
let baglamCache = { zaman: 0, temel: null, detay: null }
const KEY_GEMINI_MODEL = 'asistan_gemini_aktif_model_v1'

function soruMu(metin = '') {
  const m = normTr(metin)
  if (!m) return false
  return (
    m.includes('?') ||
    /\b(kac|nedir|neydi|kim|kimin|hangi|numara|telefon|var mi|ne kadar|toplam|ozet|rapor|liste|bina no|vade|borc|alacak|kalan|goster|sorgula|bul|cek|cekler|cekleri|ciro|emanet|bilgi|durum|neler|kimler)\b/.test(m)
  )
}

async function danismanlikVerisiYukle() {
  try {
    const { data } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', DANISMANLIK_STORAGE_KEY)
      .maybeSingle()
    if (data?.deger) {
      const parsed = JSON.parse(data.deger)
      if (parsed && Array.isArray(parsed.projeler)) return parsed
    }
  } catch { /* ignore */ }
  try {
    const local = localStorage.getItem(DANISMANLIK_STORAGE_KEY)
    if (local) {
      const parsed = JSON.parse(local)
      if (parsed && Array.isArray(parsed.projeler)) return parsed
    }
  } catch { /* ignore */ }
  return VARSAYILAN_DANISMANLIK
}

async function canliBaglamTopla(santiyeler = [], detayGerekli = false) {
  const simdi = Date.now()
  const tazeMi = simdi - baglamCache.zaman < 60000

  if (tazeMi && baglamCache.temel && (!detayGerekli || baglamCache.detay)) {
    return detayGerekli
      ? { ...baglamCache.temel, ...baglamCache.detay }
      : baglamCache.temel
  }

  const santiyeMap = {}
  santiyeler.forEach((s) => { santiyeMap[s.id] = s.ad })

  // Temel bağlam (her zaman hızlı & eksiksiz referans listeleri)
  let temel = tazeMi ? baglamCache.temel : null
  if (!temel) {
    const [taseronRes, odemeRes, katRes, bankaRes, kalemRes, anlasmaRes, anlasmaSantRes, binaRes, ybRes, malikRes, siparisList, danismanlikVeri] = await Promise.all([
      supabase.from('taseronlar').select('ad, firma, telefon').order('ad').limit(180),
      supabase.from('odeme_yontemleri').select('ad').order('ad'),
      supabase.from('masraf_kategorileri').select('ad').order('ad'),
      supabase.from('cek_bankalari').select('ad').order('ad'),
      supabase.from('planlama_kalemleri').select('id, ad').order('sira'),
      supabase.from('planlama_anlasmalar').select('id, kalem_id, tedarikci, tutar, para_birimi, fiyat_tipi, detay'),
      supabase.from('planlama_anlasma_santiyeler').select('anlasma_id, santiye_id'),
      supabase.from('sistem_ayarlari').select('deger').eq('anahtar', KEY_BINA_NO).maybeSingle(),
      supabase.from('yarisi_bizden_odemeleri').select('santiye_id, asama1_odendi, asama2_odendi, asama3_odendi, asama4_odendi'),
      supabase.from('malikler').select('ad_soyad, santiye_id').order('ad_soyad').limit(180),
      operasyonVerisiYukle(KEY_MUHASEBE_SIPARISLER, []),
      danismanlikVerisiYukle(),
    ])

    let binaMap = {}
    if (binaRes.data?.deger) {
      try { binaMap = JSON.parse(binaRes.data.deger) || {} } catch { /* ignore */ }
    }

    const kalemMap = {}
    ;(kalemRes.data || []).forEach((k) => { kalemMap[k.id] = k.ad })
    const anlasmaSantiyeMap = {}
    ;(anlasmaSantRes.data || []).forEach((row) => {
      if (!anlasmaSantiyeMap[row.anlasma_id]) anlasmaSantiyeMap[row.anlasma_id] = []
      const sAd = santiyeMap[row.santiye_id]
      if (sAd) anlasmaSantiyeMap[row.anlasma_id].push(sAd)
    })
    const mevcutAnlasmalar = (anlasmaRes.data || []).map((a) => ({
      kalem: kalemMap[a.kalem_id] || 'Bilinmiyor',
      santiyeler: anlasmaSantiyeMap[a.id] || [],
      tedarikci: a.tedarikci || '',
      tutar: a.tutar || '',
      paraBirimi: a.para_birimi || 'TL',
      fiyatTipi: a.fiyat_tipi || 'Toplam Fiyat',
      detay: String(a.detay || '').slice(0, 180),
    }))

    const acikMalSiparisleri = (Array.isArray(siparisList) ? siparisList : [])
      .filter((s) => !s.muhasebelesti && s.durum !== 'muhasebelesti')
      .slice(0, 35)
      .map((s) => ({
        id: s.id,
        tur: s.kayitTuru || 'malzeme',
        santiye: s.santiyeAd || 'Genel',
        tedarikci: s.tedarikci || '',
        malzeme: s.malzeme || '',
        betonSinifi: s.betonSinifi || '',
        betonM3: Number(s.betonMiktarM3) || 0,
        siparisTarihi: s.siparisTarihi || '',
        teslimAlindi: Boolean(s.teslimAlindi || s.durum === 'teslim_alindi'),
        tutar: Number(s.tutar) || 0,
      }))

    const ybHarita = {}
    ;(ybRes.data || []).forEach((row) => { ybHarita[row.santiye_id] = row })
    const yarisiBizdenDurumu = santiyeler.map((s) => {
      const r = ybHarita[s.id] || {}
      const odenenler = [
        r.asama1_odendi ? 'Aşama 1' : null,
        r.asama2_odendi ? 'Aşama 2' : null,
        r.asama3_odendi ? 'Aşama 3' : null,
        r.asama4_odendi ? 'Aşama 4' : null,
      ].filter(Boolean)
      const siradakiAsama = !r.asama1_odendi
        ? 'asama1_odendi'
        : !r.asama2_odendi
          ? 'asama2_odendi'
          : !r.asama3_odendi
            ? 'asama3_odendi'
            : !r.asama4_odendi
              ? 'asama4_odendi'
              : 'tamamlandi'
      return { santiye: s.ad, odenenler, siradakiAsama }
    })

    temel = {
      bugun: bugun(),
      santiyeler: santiyeler.map((s) => binaMap[s.id] ? `${s.ad} (BinaNo:${binaMap[s.id]})` : s.ad),
      odemeYontemleri: (odemeRes.data || []).map((o) => o.ad),
      masrafKategorileri: (katRes.data || []).map((k) => k.ad),
      cekBankalari: (bankaRes.data || []).map((b) => b.ad),
      planlamaKalemleri: (kalemRes.data || []).map((k) => k.ad),
      mevcutAnlasmalar,
      acikMalSiparisleri,
      danismanlikProjeleri: (danismanlikVeri?.projeler || []).map((p) => `${p.ad} (Müşteri: ${p.musteri_adi})`),
      yarisiBizdenDurumu,
      malikler: (malikRes.data || []).map((m) => `${santiyeMap[m.santiye_id] || 'Genel'}: ${m.ad_soyad}`),
      rehberAdlari: (taseronRes.data || []).map((t) => t.firma || t.ad).filter(Boolean),
      rehberDetay: (taseronRes.data || [])
        .filter((t) => t.telefon)
        .map((t) => `${t.firma || t.ad}: ${String(t.telefon).slice(0, 60)}`),
    }
    baglamCache.temel = temel
    baglamCache.zaman = simdi
    baglamCache.detay = null
  }

  if (!detayGerekli) {
    return {
      bugun: temel.bugun,
      santiyeler: temel.santiyeler,
      odemeYontemleri: temel.odemeYontemleri,
      masrafKategorileri: temel.masrafKategorileri,
      cekBankalari: temel.cekBankalari,
      planlamaKalemleri: temel.planlamaKalemleri,
      mevcutAnlasmalar: temel.mevcutAnlasmalar,
      acikMalSiparisleri: temel.acikMalSiparisleri,
      danismanlikProjeleri: temel.danismanlikProjeleri,
      yarisiBizdenDurumu: temel.yarisiBizdenDurumu,
      malikler: temel.malikler.slice(0, 120),
      rehberAdlari: temel.rehberAdlari.slice(0, 140),
    }
  }

  // Soru-cevap modunda detaylı canlı verileri çek
  if (!baglamCache.detay) {
    const [masrafRes, gelirRes, cekRes, gorevRes, sozlerList, calisanList, faturaList, belgeList, kontrolRes] = await Promise.all([
      supabase.from('masraflar').select('baslik, tutar, harcama_tarihi, santiye_id, odenen_kisi').order('harcama_tarihi', { ascending: false }).limit(50),
      supabase.from('gelirler').select('tutar, tarih, santiye_id, tahsilat_noktasi, odeme_yapan_adi').order('tarih', { ascending: false }).limit(30),
      supabase.from('cekler').select('*').order('cek_vadesi', { ascending: true }).limit(80),
      supabase.from('gorevler').select('baslik, durum, santiye_id').neq('durum', 'tamamlandi').limit(35),
      operasyonVerisiYukle(KEY_VERILEN_SOZLER, []),
      operasyonVerisiYukle(KEY_MUHASEBE_CALISANLAR, []),
      operasyonVerisiYukle(KEY_MUHASEBE_FATURALAR, []),
      operasyonVerisiYukle(KEY_MUHASEBE_BELGELER, []),
      supabase.from('sistem_ayarlari').select('deger').eq('anahtar', 'muhasebe_belge_kontrol_v1').maybeSingle(),
    ])

    let kontrolMap = {}
    if (kontrolRes.data?.deger) {
      try { kontrolMap = JSON.parse(kontrolRes.data.deger) || {} } catch { /* ignore */ }
    }

    baglamCache.detay = {
      sonMasraflar: (masrafRes.data || []).map((m) => ({
        t: m.harcama_tarihi,
        s: santiyeMap[m.santiye_id] || 'Genel',
        b: m.baslik,
        k: m.odenen_kisi || '',
        tl: m.tutar,
      })),
      sonGelirler: (gelirRes.data || []).map((g) => ({
        t: g.tarih,
        s: santiyeMap[g.santiye_id] || 'Genel',
        n: g.tahsilat_noktasi || '',
        k: g.odeme_yapan_adi || '',
        tl: g.tutar,
      })),
      cekler: (cekRes.data || []).map((c) => ({
        yon: c.yon || 'verilen',
        vade: c.cek_vadesi || '',
        tl: c.tutar || 0,
        odeyen: c.odeyen || '',
        odenen: c.odenen || '',
        banka: c.banka || '',
        seriNo: c.cek_seri_no || '',
        durum: c.durum || '',
        emanet: Boolean(c.is_emanet),
        santiye: santiyeMap[c.santiye_id] || 'Genel',
        not: c.aciklama || '',
      })),
      acikGorevler: (gorevRes.data || []).map((g) => `${santiyeMap[g.santiye_id] || 'Genel'}: ${g.baslik}`),
      acikSozlerNotlar: (Array.isArray(sozlerList) ? sozlerList : [])
        .filter((x) => !x.tamamlandi)
        .slice(0, 30)
        .map((x) => `${x.santiyeAd || 'Genel'} | ${x.kisi || ''} | ${x.terminTarihi || ''} | ${x.icerik}`),
      bekleyenSgkCalisanlar: (Array.isArray(calisanList) ? calisanList : [])
        .filter((c) => c.durum !== 'tamamlandi')
        .slice(0, 30)
        .map((c) => `${c.islemTuru === 'cikis' ? 'ÇIKIŞ' : 'GİRİŞ'} | ${c.adSoyad} | ${c.taseronAd || 'Kendi Personel'} | ${c.santiyeAd || 'Genel'} | ${c.girisTarihi || c.cikisTarihi || ''}`),
      bekleyenFaturalar: (Array.isArray(faturaList) ? faturaList : [])
        .filter((f) => f.durum !== 'tamamlandi')
        .slice(0, 30)
        .map((f) => `${f.tip === 'iade' ? 'İADE' : 'DAİRE SATIŞ/KESİLECEK'} | ${f.firmaAd} | ${f.santiyeAd || 'Genel'} | ${f.tutar || 0} TL | KDV:${f.kdvSecimi || 'belirtilmedi'}`),
      kontrolBekleyenBelgeler: (Array.isArray(belgeList) ? belgeList : [])
        .filter((b) => !kontrolMap[b.id]?.kontrolEdildi)
        .slice(0, 25)
        .map((b) => `${b.belgeTuru || 'Belge'} | ${b.santiyeAd || 'Genel'} | ${b.tedarikci || ''} | ${b.malzeme || ''} | ${b.tarih || ''}`),
    }
  }

  return { ...temel, ...baglamCache.detay }
}

function dosyaToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      const base64 = result.includes(',') ? result.split(',')[1] : result
      resolve({ mimeType: file.type || 'image/jpeg', data: base64 })
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

const MODUL_SEMA_ACIKLAMA = {
  gider: '- "gider": { baslik, kisi, tutar (sayı veya ""), tarih (YYYY-MM-DD), santiyeAd (emin değilsen ""), kategori (masrafKategorileri listesinden veya ""), odemeYontemi (odemeYontemleri listesinden veya ""), taksitSayisi ("1" veya sayı), aciklama }',
  gelir: '- "gelir": { baslik, kisi (Yarısı Bizden ise "Emlak Katılım - Yarısı Bizden", değilse ödeyen veya ""), malikAd (malikler listesinden eşleşiyorsa, Yarısı Bizden ise ""), tutar (sayı veya ""), tarih (YYYY-MM-DD), santiyeAd (emin değilsen ""), tahsilatNoktasi (Yarısı Bizden ise "Ruha Emlak Bank", değilse belirtilmediyse ""), isDevletDestegi (true/false), devletDestegiAsama ("asama1_odendi"|"asama2_odendi"|"asama3_odendi"|"asama4_odendi"|""), isVergiHarc (true/false), harcTuru ("genel"|"otopark"|""), gecmisDonem (true/false), aciklama }',
  cek: '- "cek": { yon ("verilen"|"alinan"), odemeKonusu, santiyeAd (emin değilsen ""), kisi (verilende ödenen, alınanda ödeyen; emin değilsen ""), banka (cekBankalari listesinden veya ""), cekSeriNo (""), verilisTarihi (YYYY-MM-DD), cekVadesi (YYYY-MM-DD veya ""), tutar (sayı veya ""), aciklama }',
  virman: '- "virman": { tip ("virman"|"mutabakat_arti"|"mutabakat_eksi"), cikisNoktasi (belirtilmediyse ""), girisNoktasi (belirtilmediyse ""), tutar (sayı veya ""), tarih (YYYY-MM-DD), notMetni }',
  planlanan_odeme: '- "planlanan_odeme": { baslik (ör: "Ahmet Yılmaz Aylık Bekçi Maaşı"), kisi (personel veya firma adı), gorevUnvan (ör: "Bekçi","Şantiye Şefi" veya ""), tutar (sayı), santiyeAd (""), kategori (masrafKategorileri listesinden veya ""), siklik ("aylik"|"haftalik"|"bir_kez"), odemeGunu (ayın günü 1-31 veya ""), vadeTarihi (YYYY-MM-DD ilk ödeme tarihi), iseBaslamaTarihi (YYYY-MM-DD veya ""), aylikMaasMi (true/false — maaşlı çalışansa true yap ki Muhasebe → Çalışanlar Maaş sekmesine de kaydedilsin), notMetni }',
  odeme_vaadi: '- "odeme_vaadi": { kisi (kime ödeme sözü verildi), tutar (sayı), vadeTarihi (YYYY-MM-DD söz verilen tarih), santiyeAd (emin değilsen ""), notMetni }',
  danismanlik: '- "danismanlik": { projeAd (danismanlikProjeleri listesinden veya ""), islemTuru ("resmi_harcama"|"gayriresmi_harcama"|"tahsilat_resmi"|"tahsilat_gayriresmi"), tutar (sayı veya ""), tarih (YYYY-MM-DD), evrakNo (""), aciklama, kisi (ödemenin yapıldığı cari veya ""), odemeKaynagi (belirtilmediyse ""), tablodaGizli (true/false), mahsupTaseronAdina (true/false), ucuncuKisiBilgi (taşeron adına başkasına ödendiyse bilgi veya ""), bagliImalatAd (ilgili imalat kalemi veya ""), notMetni }',
  anlasma_planlama: '- "anlasma_planlama": { santiyeAd (tek veya virgülle ayrılmış çoklu şantiye), kalemAd (planlamaKalemleri listesinden veya yeni kalem adı, ör: "Mutfak","Kapı","Dış Kapı"), tedarikci, tutar (sadece bu kalemin tutarı), paraBirimi ("TL"|"USD"|"EUR"), fiyatTipi ("Toplam Fiyat"|"Birim Fiyat"), nakliyeDurumu ("Dahil"|"Hariç"|detay), kdvDurumu ("Dahil"|"Hariç"|detay), montajDurumu ("Dahil"|"Hariç"|detay), odemeSekli (peşin/çek/vade/ön ödeme bilgisi), terminSuresi (teslim süresi), mevcutGuncelle (true/false — mevcut anlaşmanın üzerine yazmak için kullanıcı onay verdiyse true), detay (sadece bu kalemle alakalı şartlar, birim, marka, ön ödeme notları) }',
  mal_siparis: '- "mal_siparis": { mevcutSiparisId (açık bir siparişe irsaliye/teslimat ekleniyorsa acikMalSiparisleri listesindeki id, yeni siparişse ""), kayitTuru ("malzeme"|"beton"), malzeme (ne sipariş edildi), betonSinifi (betonsa "C25"|"C30"|"C35"|"C40"|"Grobeton"|"Şap"|""), betonMiktarM3 (betonsa sipariş veya irsaliyelerden toplanan gerçekleşen m³ sayısı veya ""), dokumBolgesi (betonsa döküm bölgesi veya ""), pompaBilgi (""), tedarikci (kimden), santiyeAd (hangi şantiye veya ""), neIcin (ne için / hangi imalat), siparisTarihi (YYYY-MM-DD), teslimTarihi (YYYY-MM-DD veya ""), tutar (sayı veya ""), odemeSekli (""), teslimAlindi (true/false — teslimat/beton bittiyse true), notMetni }',
  makine: '- "makine": { makineTuru (ör: "JCB","Vinç","Ekskavatör"), santiyeAd, calismaSaati (sayı), fiyatDurumu ("belirtilmedi"|"saatlik"|"nihai_toplam"), ilkSaatFiyati (saatlikse sayı, değilse ""), sonrakiSaatFiyati (saatlikse sayı, değilse ""), toplamTutar (fiyat belirtilmediyse 0, saatlikse hesaplanan toplam, nihai ise anlaşılan toplam), cariAdi (""), tarih (YYYY-MM-DD), aciklama (fiyat yoksa mutlaka "Fiyat belirtilmedi" yaz) }',
  rehber: '- "rehber": { ad, firma, telefon, hizmetAlani, adres, santiyeAd, notMetni }',
  soz_not: '- "soz_not": { tur ("soz" veya "not"), kategori ("Malik"|"Taşeron"|"Ödeme"|"Genel"), kisi, santiyeAd, terminTarihi (YYYY-MM-DD veya ""), icerik }',
  gorev: '- "gorev": { baslik, santiyeAd, oncelik ("kirmizi"|"turuncu"|"sari"|"yesil") }',
  muhasebe_calisan: '- "muhasebe_calisan": { adSoyad, tcNo, telefon, taseronAd, santiyeAd, islemTuru ("giris"|"cikis"), girisTarihi (YYYY-MM-DD), cikisTarihi, gosterilecekGun, notMetni }',
  muhasebe_fatura: '- "muhasebe_fatura": { tip ("kesilecek"|"iade" — daire satış veya iade faturası kesim bilgisi), firmaAd, vergiNo, santiyeAd, tutar (sayı veya ""), kdvSecimi ("belirtilmedi"|"dahil"|"haric"|"arti_20"|"arti_10"|"arti_1"|"arti_0"), tarih (YYYY-MM-DD), aciklama }',
  muhasebe_belge: '- "muhasebe_belge": { belgeTuru ("İrsaliye"|"Fatura"|"Beton İrsaliyesi"), santiyeAd, tedarikci, malzeme, teslimAlan, tarih (YYYY-MM-DD), notMetni }',
  yarisi_bizden: '- "yarisi_bizden": { santiyeAd, binaNo, notMetni }',
}

function sohbetGecmisiMetni(sohbetGecmisi = []) {
  if (!Array.isArray(sohbetGecmisi) || sohbetGecmisi.length === 0) return ''
  return sohbetGecmisi
    .slice(-8)
    .map((m) => {
      const kim = m.rol === 'kullanici' ? 'KULLANICI' : `ASİSTAN${m.ajanEtiket ? ` (${m.ajanEtiket})` : ''}`
      const adet = Array.isArray(m.belgeUrls) && m.belgeUrls.length > 0 ? m.belgeUrls.length : (m.belgeUrl ? 1 : 0)
      const belgeNot = adet > 0 ? ` [${adet} Ekli Görsel/Belge Var]` : ''
      return `${kim}: ${String(m.metin || '').slice(0, 450)}${belgeNot}`
    })
    .join('\n')
}

function sonBelgeUrlleriBul(sohbetGecmisi = []) {
  if (!Array.isArray(sohbetGecmisi) || sohbetGecmisi.length === 0) return []
  const sonlar = sohbetGecmisi.slice(-6)
  for (let i = sonlar.length - 1; i >= 0; i -= 1) {
    if (sonlar[i]?.rol === 'kullanici') {
      if (Array.isArray(sonlar[i].belgeUrls) && sonlar[i].belgeUrls.length > 0) return sonlar[i].belgeUrls
      if (sonlar[i].belgeUrl) return [sonlar[i].belgeUrl]
    }
  }
  return []
}

async function geminiJsonCagir({ apiKey, promptMetni, inlineDosya = null, inlineDosyalar = [], temperature = 0.15 }) {
  const parts = [{ text: promptMetni }]
  const tumInline = Array.isArray(inlineDosyalar) && inlineDosyalar.length > 0
    ? inlineDosyalar
    : (inlineDosya ? [inlineDosya] : [])
  tumInline.forEach((d) => {
    if (d?.data) {
      parts.push({ inline_data: { mime_type: d.mimeType, data: d.data } })
    }
  })

  const hizliPayload = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      thinkingConfig: { thinkingBudget: 0 },
    },
  })
  const standartPayload = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
    },
  })

  const kayitliModel = (() => {
    try { return localStorage.getItem(KEY_GEMINI_MODEL) || '' } catch { return '' }
  })()
  const adayModeller = [
    ...(kayitliModel ? [kayitliModel] : []),
    'gemini-2.5-flash-lite',
    'gemini-2.0-flash',
    'gemini-3.8-flash',
    'gemini-3.0-flash',
    'gemini-2.5-flash',
  ].filter((v, i, a) => a.indexOf(v) === i)

  const modelCagir = async (modelAdi) => {
    let r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelAdi}:generateContent?key=${encodeURIComponent(apiKey)}`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: hizliPayload }
    )
    if (r.status === 400) {
      r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelAdi}:generateContent?key=${encodeURIComponent(apiKey)}`,
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: standartPayload }
      )
    }
    return r
  }

  const geciciVeyaYok = (status) => [404, 429, 500, 502, 503, 504].includes(status)
  const gecersizModelMi = (ad) =>
    /(tts|audio|image|imagen|veo|embedding|live|robotics|computer-use)/i.test(ad)

  let res = null
  let sonHata = ''

  for (const modelAdi of adayModeller) {
    res = await modelCagir(modelAdi)
    if (res.ok) {
      try { localStorage.setItem(KEY_GEMINI_MODEL, modelAdi) } catch { /* ignore */ }
      break
    }
    sonHata = await res.text()
    if (modelAdi === kayitliModel && (geciciVeyaYok(res.status) || res.status === 400)) {
      try { localStorage.removeItem(KEY_GEMINI_MODEL) } catch { /* ignore */ }
    }
    if (!geciciVeyaYok(res.status)) break
  }

  if (!res || !res.ok) {
    if (geciciVeyaYok(res?.status)) {
      try {
        const listRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
        )
        if (listRes.ok) {
          const listJson = await listRes.json()
          const adayListesi = (listJson.models || [])
            .filter((m) => {
              const ad = String(m.name || '')
              return (
                Array.isArray(m.supportedGenerationMethods) &&
                m.supportedGenerationMethods.includes('generateContent') &&
                (ad.includes('flash') || ad.includes('gemini')) &&
                !gecersizModelMi(ad)
              )
            })
            .map((m) => String(m.name).replace(/^models\//, ''))
            .filter((ad) => !adayModeller.includes(ad))
            .slice(0, 4)

          for (const temizAd of adayListesi) {
            res = await modelCagir(temizAd)
            if (res.ok) {
              try { localStorage.setItem(KEY_GEMINI_MODEL, temizAd) } catch { /* ignore */ }
              break
            }
            sonHata = await res.text()
            if (!geciciVeyaYok(res.status)) break
          }
        }
      } catch { /* ignore */ }
    }
  }

  if (!res || !res.ok) {
    if (res?.status === 503 || res?.status === 429) {
      throw new Error('Google Gemini sunucuları şu an anlık yoğunluk yaşıyor (503). Lütfen 5-10 saniye sonra tekrar gönderin.')
    }
    throw new Error(`Gemini API hatası (${res?.status || 'ERR'}): ${sonHata.slice(0, 220)}`)
  }

  const json = await res.json()
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || ''
  try {
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim()
    return { parsed: JSON.parse(cleaned), rawText }
  } catch {
    return { parsed: null, rawText }
  }
}

async function uzmanAjanCalistir({
  apiKey,
  uzman,
  metin,
  inlineDosyalar = [],
  belgeUrls = [],
  gecmisBelgeUrls = [],
  baglam,
  gecmisMetni,
  yonlendirmeNotu,
}) {
  const izinliModuller = Array.isArray(uzman.sorumluModuller) && uzman.sorumluModuller.length > 0
    ? uzman.sorumluModuller.filter((m) => MODUL_SEMA_ACIKLAMA[m])
    : Object.keys(MODUL_SEMA_ACIKLAMA)

  const semaSatirlari = izinliModuller.map((m) => MODUL_SEMA_ACIKLAMA[m]).join('\n')

  const uzmanPrompt = `${uzman.sistemPrompt || `Sen "${uzman.ad}" adlı uzman asistansın.`}
${uzman.isKurallari ? `\nÖZEL İŞ KURALLARIN:\n${uzman.isKurallari}\n` : ''}
Bugünün tarihi: ${baglam.bugun}.
${yonlendirmeNotu ? `\nORKESTRACIDAN GELEN GÖREV NOTU:\n${yonlendirmeNotu}\n` : ''}
${inlineDosyalar.length > 1 ? `\nNOT: Kullanıcı bu mesajda ${inlineDosyalar.length} ADET görsel/belge (indeksler 0..${inlineDosyalar.length - 1}) gönderdi. Eğer her fotoğraf farklı bir kişiye/kayda aitse (ör. birden fazla kimlik) her taslakta ilgili fotoğraf sırasını "belgeIndeksi" olarak yaz; hepsi tek bir siparişe/işleme aitse (ör. 5-6 beton irsaliyesi) "belgeIndeksi" boş bırak ki tüm görseller birlikte bağlansın.\n` : ''}
${belgeUrls.length === 0 && gecmisBelgeUrls.length > 0 ? `\nNOT: Kullanıcının bugünkü sohbet geçmişinde gönderdiği ${gecmisBelgeUrls.length} adet görsel/belge mevcut. Eğer bu konuşmanın devamı olarak taslak oluşturuyorsan "oncekiBelgeyiEkle": true yaz ki aynı Drive görsel(ler)i tüm taslaklara otomatik bağlansın.\n` : ''}
GÖREVİN:
1. Eğer kullanıcı bir SORU soruyorsa, CANLI VERİTABANI BAĞLAMI'na bakarak net, kısa, rakamları doğru Türkçe yanıt ver ("mod": "soru_cevap", "taslaklar": []).
2. Eğer iş kuralların gereği KAYDETMEDEN ÖNCE kullanıcıya sorman gereken zorunlu eksik bilgi varsa, TASLAK OLUŞTURMA ("taslaklar": []) ve "mod": "netlestirme" ile net soruyu sor.
3. Eğer kayıt için hazırsa, sorumlu olduğun hedef modül(ler) için onay taslağı oluştur ("mod": "islem_taslagi"). Tek mesajda/görselde birden fazla işlem veya kalem varsa HER BİRİ İÇİN AYRI TASLAK oluştur.

SORUMLU OLDUĞUN "hedefModul" DEĞERLERİ VE "veri" ALANLARI:
${semaSatirlari}

ZORUNLU GENEL KURALLAR:
- Şantiye adlarını, ödeme yöntemlerini, kategorileri, bankaları, danışmanlık projelerini ve carileri mümkün olduğunca CANLI VERİTABANI BAĞLAMI'ndaki mevcut listelerle birebir eşleştir.
- KESİNLİKLE UYDURMA: Mesajda, görselde veya sohbet geçmişinde açıkça belirtilmeyen veya emin olmadığın alanları BOŞ STRING ("") bırak (kullanıcı Denetim ekranında doldurur).
- SADECE geçerli bir JSON objesi döndür (markdown kod bloğu koyma):
{
  "mod": "soru_cevap" | "islem_taslagi" | "netlestirme",
  "cevap": "Kullanıcıya gösterilecek net ve sıcak Türkçe yanıt veya netleştirme sorusu",
  "taslaklar": [
    {
      "hedefModul": "${izinliModuller[0] || 'soz_not'}",
      "ozet": "Kısa 1 satırlık özet",
      "guven": 95,
      "oncekiBelgeyiEkle": false,
      "belgeIndeksi": null,
      "veri": { }
    }
  ]
}

CANLI VERİTABANI BAĞLAMI:
${JSON.stringify(baglam)}
${gecmisMetni ? `\nBUGÜNKÜ SOHBET GEÇMİŞİ:\n${gecmisMetni}` : ''}

KULLANICI MESAJI:
${metin || '(Sadece görsel/belge gönderildi, görselleri analiz edip kurallarına göre yanıtla veya taslak oluştur.)'}`

  const { parsed, rawText } = await geminiJsonCagir({
    apiKey,
    promptMetni: uzmanPrompt,
    inlineDosyalar,
    temperature: 0.15,
  })

  if (!parsed) {
    return {
      mod: 'soru_cevap',
      cevap: rawText || 'Yanıt çözümlenemedi, lütfen tekrar deneyin.',
      taslaklar: [],
      ajan: { id: uzman.id, ad: uzman.ad, ikon: uzman.ikon, renk: uzman.renk },
    }
  }

  const taslaklar = Array.isArray(parsed.taslaklar)
    ? parsed.taslaklar.map((t, idx) => {
        const hedefModul = HEDEF_MODUL_META[t.hedefModul] ? t.hedefModul : (izinliModuller[0] || 'soz_not')
        const kaynakUrls = belgeUrls.length > 0
          ? belgeUrls
          : ((t.oncekiBelgeyiEkle || hedefModul === 'anlasma_planlama') ? gecmisBelgeUrls : [])

        let seciliUrls = kaynakUrls
        if (
          typeof t.belgeIndeksi === 'number' &&
          Number.isInteger(t.belgeIndeksi) &&
          t.belgeIndeksi >= 0 &&
          t.belgeIndeksi < kaynakUrls.length
        ) {
          seciliUrls = [kaynakUrls[t.belgeIndeksi]]
        }

        return {
          id: `oto-${Date.now()}-${uzman.id}-${idx}`,
          durum: 'bekliyor',
          hedefModul,
          ozet: t.ozet || 'Yeni otomasyon taslağı',
          guven: Number(t.guven) || 90,
          veri: t.veri || {},
          belgeUrl: seciliUrls[0] || '',
          belgeUrls: seciliUrls,
          orijinalMesaj: metin || `(${inlineDosyalar.length || 1} Görsel/Belge)`,
          ajanId: uzman.id,
          ajanAd: uzman.ad,
          ajanIkon: uzman.ikon || '🤖',
          ajanRenk: uzman.renk || '#0F766E',
          olusturmaTarihi: new Date().toISOString(),
        }
      })
    : []

  return {
    mod: taslaklar.length > 0 ? 'islem_taslagi' : (parsed.mod || 'soru_cevap'),
    cevap: parsed.cevap || (taslaklar.length > 0 ? `${taslaklar.length} işlem taslağı Otomasyon Denetim'e gönderildi.` : 'İşlem tamamlandı.'),
    taslaklar,
    ajan: { id: uzman.id, ad: uzman.ad, ikon: uzman.ikon, renk: uzman.renk },
  }
}

// =========================================================
// GEMINI AI — ORKESTRACI + UZMAN AJANLAR YÖNLENDİRME MOTORU
// =========================================================
export async function asistanMesajAnalizEt({
  metin,
  dosya,
  dosyalar = [],
  belgeUrl,
  belgeUrls = [],
  santiyeler,
  sohbetGecmisi = [],
  ajanKonfig = null,
  manuelAjanId = 'otomatik',
}) {
  const apiKey = await geminiAnahtariYukle()
  if (!apiKey) {
    return {
      mod: 'anahtar_yok',
      cevap: 'Yapay zeka asistanının fiş/kartvizit okuyup sorularınızı yanıtlayabilmesi için sağ üstteki **"🔑 AI Ayarları"** butonundan ücretsiz Gemini API anahtarınızı 1 kez girmeniz yeterli.',
      taslaklar: [],
      calisanAjanlar: [],
    }
  }

  const konfig = ajanKonfig || (await ajanKonfigYukle())
  const orkestrator = konfig.orkestrator
  const aktifUzmanlar = (konfig.uzmanlar || []).filter((u) => u.aktif !== false)
  const gecmisMetni = sohbetGecmisiMetni(sohbetGecmisi)
  const dosyaListesi = Array.isArray(dosyalar) && dosyalar.length > 0 ? dosyalar : (dosya ? [dosya] : [])
  const aktifBelgeUrls = Array.isArray(belgeUrls) && belgeUrls.length > 0 ? belgeUrls : (belgeUrl ? [belgeUrl] : [])
  const gecmisBelgeUrls = aktifBelgeUrls.length > 0 ? [] : sonBelgeUrlleriBul(sohbetGecmisi)
  const inlineDosyalar = dosyaListesi.length > 0
    ? await Promise.all(dosyaListesi.map((f) => dosyaToBase64(f)))
    : []
  const detayGerekli = dosyaListesi.length === 0 && soruMu(metin)

  // 1) KULLANICI MANUEL OLARAK BELİRLİ BİR UZMANI SEÇTİYSE DOĞRUDAN ÇALIŞTIR
  if (manuelAjanId && manuelAjanId !== 'otomatik') {
    const seciliUzman = aktifUzmanlar.find((u) => u.id === manuelAjanId)
    if (seciliUzman) {
      const baglam = await canliBaglamTopla(santiyeler, detayGerekli)
      const sonuc = await uzmanAjanCalistir({
        apiKey,
        uzman: seciliUzman,
        metin,
        inlineDosyalar,
        belgeUrls: aktifBelgeUrls,
        gecmisBelgeUrls,
        baglam,
        gecmisMetni,
        yonlendirmeNotu: '',
      })
      return {
        mod: sonuc.mod,
        cevap: sonuc.cevap,
        taslaklar: sonuc.taslaklar,
        calisanAjanlar: [sonuc.ajan],
        orkestratorKullandi: false,
      }
    }
  }

  // 2) ORKESTRACI AJAN — SOHBETİ YÖNET VE UZMAN AJAN(LAR)I SEÇ
  let secilenUzmanlar = []
  let yonlendirmeNotu = ''

  if (aktifUzmanlar.length > 0) {
    const uzmanKatalogu = aktifUzmanlar.map((u) => ({
      id: u.id,
      ad: u.ad,
      uzmanlikAlani: u.uzmanlikAlani,
      sorumluModuller: u.sorumluModuller,
    }))

    const orkestratorPrompt = `${orkestrator.sistemPrompt}
${orkestrator.isKurallari ? `\nORKESTRACININ ÖZEL İŞ KURALLARI:\n${orkestrator.isKurallari}\n` : ''}
Bugünün tarihi: ${bugun()}.
Mevcut Şantiyeler: ${(santiyeler || []).map((s) => s.ad).join(', ') || 'Genel'}
${inlineDosyalar.length > 1 ? `Bu mesajda ${inlineDosyalar.length} adet fotoğraf/belge birlikte gönderildi.` : ''}

EKİBİNDEKİ AKTİF UZMAN AJANLAR:
${JSON.stringify(uzmanKatalogu, null, 2)}

KARAR FORMATI — SADECE geçerli bir JSON döndür (markdown kod bloğu koyma):
{
  "aksiyon": "uzmana_yonlendir" | "dogrudan_cevapla" | "netlestir",
  "hedefAjanIdler": ["uzman_id"],
  "yonlendirmeNotu": "Uzman ajana verilecek net görev özeti (sohbet geçmişinden birleştirilen bilgiler dahil)",
  "cevap": "Sadece aksiyon 'dogrudan_cevapla' veya 'netlestir' ise kullanıcıya verilecek Türkçe mesaj"
}

${gecmisMetni ? `BUGÜNKÜ SOHBET GEÇMİŞİ:\n${gecmisMetni}\n` : ''}
KULLANICI SON MESAJI:
${metin || `(Kullanıcı ${inlineDosyalar.length || 1} adet belge/fotoğraf gönderdi; görselleri inceleyip doğru uzman ajana yönlendir.)`}`

    const { parsed: orkKarar } = await geminiJsonCagir({
      apiKey,
      promptMetni: orkestratorPrompt,
      inlineDosyalar: inlineDosyalar.slice(0, 2), // Orkestracı yönlendirme için ilk 1-2 görseli hızlıca görsün
      temperature: 0.1,
    })

    if (orkKarar) {
      if ((orkKarar.aksiyon === 'dogrudan_cevapla' || orkKarar.aksiyon === 'netlestir') && orkKarar.cevap) {
        return {
          mod: orkKarar.aksiyon === 'netlestir' ? 'netlestirme' : 'soru_cevap',
          cevap: orkKarar.cevap,
          taslaklar: [],
          calisanAjanlar: [{
            id: 'orkestrator',
            ad: orkestrator.ad,
            ikon: orkestrator.ikon || '🎯',
            renk: orkestrator.renk || '#0F766E',
          }],
          orkestratorKullandi: true,
        }
      }

      yonlendirmeNotu = orkKarar.yonlendirmeNotu || ''
      const istenenIdler = Array.isArray(orkKarar.hedefAjanIdler) ? orkKarar.hedefAjanIdler : []
      secilenUzmanlar = istenenIdler
        .map((id) => aktifUzmanlar.find((u) => u.id === id))
        .filter(Boolean)
    }
  }

  // Fallback: Orkestracı ajan seçemediyse ilk aktif uzmanı kullan
  if (secilenUzmanlar.length === 0 && aktifUzmanlar.length > 0) {
    secilenUzmanlar = [aktifUzmanlar[0]]
  }

  if (secilenUzmanlar.length === 0) {
    return {
      mod: 'soru_cevap',
      cevap: '⚠️ Şu an aktif uzman ajan bulunmuyor. "🧠 Ajanlar & Promptlar" sekmesinden en az bir uzman ajanı aktif edin.',
      taslaklar: [],
      calisanAjanlar: [],
      orkestratorKullandi: true,
    }
  }

  // 3) SEÇİLEN UZMAN AJAN(LAR)I PARALEL ÇALIŞTIR
  const baglam = await canliBaglamTopla(santiyeler, detayGerekli)
  const uzmanSonuclari = await Promise.all(
    secilenUzmanlar.map((uzman) =>
      uzmanAjanCalistir({
        apiKey,
        uzman,
        metin,
        inlineDosyalar,
        belgeUrls: aktifBelgeUrls,
        gecmisBelgeUrls,
        baglam,
        gecmisMetni,
        yonlendirmeNotu,
      })
    )
  )

  const tumTaslaklar = uzmanSonuclari.flatMap((s) => s.taslaklar || [])
  const birlesikCevap = uzmanSonuclari.length === 1
    ? uzmanSonuclari[0].cevap
    : uzmanSonuclari
        .map((s) => `${s.ajan.ikon} **${s.ajan.ad}:**\n${s.cevap}`)
        .join('\n\n')

  return {
    mod: tumTaslaklar.length > 0 ? 'islem_taslagi' : (uzmanSonuclari[0]?.mod || 'soru_cevap'),
    cevap: birlesikCevap,
    taslaklar: tumTaslaklar,
    calisanAjanlar: uzmanSonuclari.map((s) => s.ajan),
    orkestratorNotu: yonlendirmeNotu,
    orkestratorKullandi: true,
  }
}

// =========================================================
// ONAY MOTORU: ONAYLANAN TASLAĞI İLGİLİ MODÜLE İŞLE
// =========================================================
function santiyeBul(santiyeler, ad) {
  if (!ad) return null
  const hedef = normTr(ad)
  return (
    santiyeler.find((s) => normTr(s.ad) === hedef) ||
    santiyeler.find((s) => normTr(s.ad).includes(hedef) || hedef.includes(normTr(s.ad))) ||
    null
  )
}

function santiyeleriBul(santiyeler, metin) {
  if (!metin) return []
  const parcalar = String(metin)
    .split(/[,;\n/]+|\s+ve\s+/i)
    .map((x) => x.trim())
    .filter(Boolean)
  const bulunanlar = []
  const idSet = new Set()
  for (const p of parcalar) {
    const s = santiyeBul(santiyeler, p)
    if (s && !idSet.has(s.id)) {
      idSet.add(s.id)
      bulunanlar.push(s)
    }
  }
  if (bulunanlar.length === 0) {
    const tek = santiyeBul(santiyeler, metin)
    if (tek) bulunanlar.push(tek)
  }
  return bulunanlar
}

async function cariBulVeyaOlustur(isim, kategoriVarsayilan = 'Taşeronlar') {
  const temiz = String(isim || '').trim()
  if (!temiz) return null
  try {
    const { data: cariler } = await supabase.from('taseronlar').select('id, ad, firma')
    const hedef = normTr(temiz)
    const tamEslesen = (cariler || []).find(
      (c) => normTr(c.ad) === hedef || normTr(c.firma) === hedef
    )
    if (tamEslesen?.id) return tamEslesen.id
    const kismiEslesen = (cariler || []).find(
      (c) => normTr(c.firma || c.ad).includes(hedef) || hedef.includes(normTr(c.firma || c.ad))
    )
    if (kismiEslesen?.id) return kismiEslesen.id

    const { data: yeniC } = await supabase
      .from('taseronlar')
      .insert({
        ad: temiz,
        firma: temiz,
        kategori: temiz === YARISI_BIZDEN_CARI_AD ? 'Resmi Kurumlar' : kategoriVarsayilan,
        sef_gorunur: true,
      })
      .select('id')
      .single()
    return yeniC?.id || null
  } catch {
    return null
  }
}

export async function denetimKaydiniIsle(kayit, { santiyeler = [], profile = null }) {
  const v = kayit.veri || {}
  const hedef = kayit.hedefModul
  const santiye = santiyeBul(santiyeler, v.santiyeAd)
  const ekleyen = profile?.ad_soyad || 'Serhat Hazar'

  // 1) GİDER
  if (hedef === 'gider') {
    let odemeId = null
    if (v.odemeYontemi) {
      const { data: yontemler } = await supabase.from('odeme_yontemleri').select('id, ad')
      const eslesen = (yontemler || []).find(
        (o) => normTr(o.ad) === normTr(v.odemeYontemi) || normTr(o.ad).includes(normTr(v.odemeYontemi)) || normTr(v.odemeYontemi).includes(normTr(o.ad))
      )
      if (eslesen) odemeId = eslesen.id
    }
    let kategoriId = null
    if (v.kategori) {
      const { data: katlar } = await supabase.from('masraf_kategorileri').select('id, ad')
      const eslesen = (katlar || []).find(
        (k) => normTr(k.ad) === normTr(v.kategori) || normTr(k.ad).includes(normTr(v.kategori)) || normTr(v.kategori).includes(normTr(k.ad))
      )
      if (eslesen) kategoriId = eslesen.id
    }
    const cariId = v.kisi ? await cariBulVeyaOlustur(v.kisi) : null
    const taksit = Math.max(1, parseInt(v.taksitSayisi, 10) || 1)
    const tutarSayi = sayiOku(v.tutar)

    const { data, error } = await supabase
      .from('masraflar')
      .insert({
        santiye_id: santiye?.id || null,
        kategori_id: kategoriId,
        baslik: v.baslik || kayit.ozet || 'Harcama',
        odenen_kisi: v.kisi || '',
        cari_id: cariId,
        tutar: tutarSayi,
        taksit_sayisi: taksit,
        harcama_tarihi: v.tarih || bugun(),
        kayit_tarihi: new Date().toISOString(),
        odeme_yontemi_id: odemeId,
        aciklama: v.aciklama || '',
        fotograf_url: kayit.belgeUrl || null,
        ekleyen: profile?.id || null,
      })
      .select('id')
      .single()
    if (error) throw error
    return { mesaj: `Finans → Giderler tablosuna işlendi (${paraFormatla(tutarSayi)} ₺)`, kayitId: data?.id }
  }

  // 2) GELİR
  if (hedef === 'gelir') {
    const isDevletDestegi = boolOku(v.isDevletDestegi)
    const isVergiHarc = boolOku(v.isVergiHarc)
    const gecmisDonem = boolOku(v.gecmisDonem)
    const harcTuru = isVergiHarc ? (v.harcTuru === 'otopark' ? 'otopark' : 'genel') : null
    const odemeYapan = isDevletDestegi ? YARISI_BIZDEN_CARI_AD : (v.kisi || v.malikAd || v.baslik || '')
    const cariId = odemeYapan
      ? await cariBulVeyaOlustur(odemeYapan, isDevletDestegi ? 'Resmi Kurumlar' : 'Taşeronlar')
      : null
    let malikId = null
    if (!isDevletDestegi && (v.malikAd || v.kisi)) {
      try {
        const q = supabase.from('malikler').select('id, ad_soyad, santiye_id')
        const { data: maliklerData } = santiye?.id ? await q.eq('santiye_id', santiye.id) : await q
        const arananMalik = normTr(v.malikAd || v.kisi)
        const eslesenMalik = (maliklerData || []).find(
          (m) => normTr(m.ad_soyad) === arananMalik || normTr(m.ad_soyad).includes(arananMalik)
        )
        if (eslesenMalik?.id) malikId = eslesenMalik.id
      } catch { /* ignore */ }
    }
    const tahsilatNoktasi = gecmisDonem
      ? 'Geçmiş Dönem (Devir)'
      : (v.tahsilatNoktasi || (isDevletDestegi ? 'Ruha Emlak Bank' : ''))
    const tutarSayi = sayiOku(v.tutar)
    let notMetni = [v.baslik, v.aciklama].filter(Boolean).join(' — ')
    if (isVergiHarc && harcTuru === 'otopark' && !notMetni.includes('[Otopark Harcı]')) {
      notMetni = notMetni ? `${notMetni} [Otopark Harcı]` : '[Otopark Harcı]'
    }

    const gelirPayload = {
      santiye_id: santiye?.id || null,
      malik_id: malikId,
      tutar: tutarSayi,
      tarih: v.tarih || bugun(),
      kayit_tarihi: new Date().toISOString(),
      tahsilat_noktasi: tahsilatNoktasi,
      odeme_yapan_adi: odemeYapan,
      not_metni: notMetni,
      cari_id: cariId,
      belge_url: kayit.belgeUrl || null,
      ekleyen: profile?.id || null,
      is_vergi_harc: isVergiHarc,
      is_otopark_harci: isVergiHarc && harcTuru === 'otopark',
      harc_turu: harcTuru,
      is_devlet_destegi: isDevletDestegi,
      devlet_destegi_asama: isDevletDestegi ? (v.devletDestegiAsama || null) : null,
    }

    let data = null
    let error = null
    for (let deneme = 0; deneme < 6; deneme += 1) {
      const res = await supabase.from('gelirler').insert(gelirPayload).select('id').single()
      data = res.data
      error = res.error
      if (!error) break
      const eslesme = error.message?.match(/Could not find the '([^']+)' column/i)
      if (eslesme && eslesme[1] && Object.prototype.hasOwnProperty.call(gelirPayload, eslesme[1])) {
        delete gelirPayload[eslesme[1]]
        continue
      }
      break
    }
    if (error) throw error

    if (isDevletDestegi && v.devletDestegiAsama && santiye?.id) {
      try {
        const { data: ybRow } = await supabase
          .from('yarisi_bizden_odemeleri')
          .select('*')
          .eq('santiye_id', santiye.id)
          .maybeSingle()
        if (ybRow) {
          await supabase.from('yarisi_bizden_odemeleri').update({ [v.devletDestegiAsama]: true }).eq('id', ybRow.id)
        } else {
          await supabase.from('yarisi_bizden_odemeleri').insert({ santiye_id: santiye.id, [v.devletDestegiAsama]: true })
        }
      } catch { /* ignore */ }
    }

    return { mesaj: `Finans → Gelirler tablosuna işlendi (${paraFormatla(tutarSayi)} ₺)`, kayitId: data?.id }
  }

  // 3) ÇEKLER (ALINAN / VERİLEN)
  if (hedef === 'cek') {
    const yon = normTr(v.yon) === 'alinan' ? 'alinan' : 'verilen'
    const kisiTemiz = String(v.kisi || '').trim()
    const cariId = kisiTemiz ? await cariBulVeyaOlustur(kisiTemiz) : null
    const tutarSayi = sayiOku(v.tutar)
    if (tutarSayi <= 0) {
      throw new Error('Çek tutarı eksik; lütfen Denetim ekranında tutarı doldurup tekrar onaylayın.')
    }

    const cekPayload = {
      yon,
      odeme_konusu: v.odemeKonusu || kayit.ozet || 'Çek İşlemi',
      santiye_id: santiye?.id || null,
      odeyen: yon === 'alinan' ? kisiTemiz : '',
      odenen: yon === 'verilen' ? kisiTemiz : '',
      cari_id: cariId,
      banka: v.banka || '',
      cek_seri_no: v.cekSeriNo || '',
      verilis_tarihi: v.verilisTarihi || bugun(),
      cek_vadesi: v.cekVadesi || null,
      tutar: tutarSayi,
      aciklama: v.aciklama || '',
      ...(kayit.belgeUrl ? { belge_url: kayit.belgeUrl } : {}),
      ekleyen: profile?.id || null,
    }
    const { data, error } = await supabase.from('cekler').insert(cekPayload).select('id').single()
    if (error) throw error
    return {
      mesaj: `Finans → ${yon === 'alinan' ? 'Alınan' : 'Verilen'} Çek kaydedildi (${paraFormatla(tutarSayi)} ₺)`,
      kayitId: data?.id,
    }
  }

  // 4) KASA VİRMAN / MUTABAKAT
  if (hedef === 'virman') {
    const tutarSayi = sayiOku(v.tutar)
    if (tutarSayi <= 0) {
      throw new Error('Virman tutarı eksik; lütfen Denetim ekranında tutarı doldurun.')
    }
    const tip = ['virman', 'mutabakat_arti', 'mutabakat_eksi'].includes(v.tip) ? v.tip : 'virman'
    if (tip === 'virman' && (!v.cikisNoktasi || !v.girisNoktasi)) {
      throw new Error('Virman için Çıkış Kasası ve Giriş Kasası zorunludur; lütfen boş alanları doldurun.')
    }
    if (tip === 'virman' && v.cikisNoktasi === v.girisNoktasi) {
      throw new Error('Çıkış ve giriş kasası aynı olamaz.')
    }
    const { data, error } = await supabase
      .from('kasa_islemleri')
      .insert({
        tip,
        cikis_noktasi: tip === 'mutabakat_arti' ? null : (v.cikisNoktasi || null),
        giris_noktasi: tip === 'mutabakat_eksi' ? null : (v.girisNoktasi || null),
        tutar: tutarSayi,
        tarih: v.tarih || bugun(),
        kayit_tarihi: new Date().toISOString(),
        not_metni: v.notMetni || kayit.ozet || '',
        ekleyen: profile?.id || null,
      })
      .select('id')
      .single()
    if (error) throw error
    return { mesaj: `Finans → Kasa Virman / Mutabakat kaydedildi (${paraFormatla(tutarSayi)} ₺)`, kayitId: data?.id }
  }

  // 4B) PLANLANAN ÖDEME (AYLIK DÜZENLİ ÖDEME / PERSONEL MAAŞI)
  if (hedef === 'planlanan_odeme') {
    const tutarSayi = sayiOku(v.tutar)
    if (tutarSayi <= 0) {
      throw new Error('Planlanan ödeme tutarı eksik; lütfen tutarı doldurup onaylayın.')
    }
    const kisiTemiz = String(v.kisi || '').trim()
    const cariId = kisiTemiz ? await cariBulVeyaOlustur(kisiTemiz) : null
    let kategoriId = null
    if (v.kategori) {
      const { data: katlar } = await supabase.from('masraf_kategorileri').select('id, ad')
      const eslesen = (katlar || []).find(
        (k) => normTr(k.ad) === normTr(v.kategori) || normTr(k.ad).includes(normTr(v.kategori)) || normTr(v.kategori).includes(normTr(k.ad))
      )
      if (eslesen) kategoriId = eslesen.id
    }
    const siklik = ['aylik', 'haftalik', 'bir_kez'].includes(v.siklik) ? v.siklik : 'aylik'
    let vadeTarihi = String(v.vadeTarihi || '').trim()
    const odemeGunu = parseInt(v.odemeGunu, 10)
    if (!vadeTarihi && odemeGunu >= 1 && odemeGunu <= 31) {
      const simdi = new Date()
      let yil = simdi.getFullYear()
      let ay = simdi.getMonth()
      if (simdi.getDate() > odemeGunu) {
        ay += 1
        if (ay > 11) { ay = 0; yil += 1 }
      }
      const sonGun = new Date(yil, ay + 1, 0).getDate()
      const gun = Math.min(odemeGunu, sonGun)
      vadeTarihi = `${yil}-${String(ay + 1).padStart(2, '0')}-${String(gun).padStart(2, '0')}`
    }
    if (!vadeTarihi) vadeTarihi = bugun()

    const baslik = String(v.baslik || `${kisiTemiz || 'Personel'} ${v.gorevUnvan || 'Aylık Ödeme'}`).trim()
    const notParcalari = [
      v.iseBaslamaTarihi ? `İşe Başlama: ${v.iseBaslamaTarihi}` : '',
      odemeGunu >= 1 && odemeGunu <= 31 ? `Her ayın ${odemeGunu}. günü` : '',
      v.notMetni || '',
    ].filter(Boolean)

    const { data, error } = await supabase
      .from('planlanan_odemeler')
      .insert({
        santiye_id: santiye?.id || null,
        baslik,
        tutar: tutarSayi,
        vade_tarihi: vadeTarihi,
        kategori_id: kategoriId,
        siklik,
        not_metni: notParcalari.join(' • '),
        cari_id: cariId,
        durum: 'bekliyor',
        ekleyen: profile?.id || null,
      })
      .select('id')
      .single()
    if (error) throw error

    // Maaşlı personel ise aynı zamanda Muhasebe → Çalışanlar (Aylık Maaşlar) sekmesine de kaydet
    const maasMi =
      boolOku(v.aylikMaasMi) ||
      /\b(maas|bekci|personel|calisan|sef)\b/.test(normTr(`${baslik} ${v.gorevUnvan || ''}`))
    let maasNotu = ''
    if (maasMi && kisiTemiz) {
      const mevcutCalisanlar = await operasyonVerisiYukle(KEY_MUHASEBE_CALISANLAR, [])
      const liste = Array.isArray(mevcutCalisanlar) ? mevcutCalisanlar : []
      const mevcutIdx = liste.findIndex((c) => normTr(c.adSoyad) === normTr(kisiTemiz))
      const yeniMaasGun = odemeGunu >= 1 && odemeGunu <= 31 ? String(odemeGunu) : vadeTarihi.slice(8, 10)
      if (mevcutIdx >= 0) {
        liste[mevcutIdx] = {
          ...liste[mevcutIdx],
          gorevUnvan: v.gorevUnvan || liste[mevcutIdx].gorevUnvan || '',
          aylikMaas: tutarSayi,
          maasGunu: yeniMaasGun,
          santiyeId: santiye?.id || liste[mevcutIdx].santiyeId || '',
          santiyeAd: santiye?.ad || liste[mevcutIdx].santiyeAd || 'Genel',
          girisTarihi: v.iseBaslamaTarihi || liste[mevcutIdx].girisTarihi || bugun(),
        }
        await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, liste)
      } else {
        const yeniCalisan = {
          id: `cal-${Date.now()}`,
          adSoyad: kisiTemiz,
          gorevUnvan: String(v.gorevUnvan || '').trim(),
          tcNo: '',
          telefon: '',
          taseronAd: '',
          santiyeId: santiye?.id || '',
          santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
          islemTuru: 'giris',
          girisTarihi: v.iseBaslamaTarihi || bugun(),
          cikisTarihi: '',
          gosterilecekGun: '30',
          aylikMaas: tutarSayi,
          maasGunu: yeniMaasGun,
          notMetni: notParcalari.join(' • '),
          belgeler: kayit.belgeUrl ? [{ url: kayit.belgeUrl, ad: 'Personel Evrakı' }] : [],
          durum: 'bekliyor',
          ekleyen,
          olusturmaTarihi: new Date().toISOString(),
        }
        await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, [yeniCalisan, ...liste])
      }
      maasNotu = ' + Muhasebe → Çalışanlar (Aylık Maaşlar) sekmesine eklendi'
    }

    return {
      mesaj: `Finans → Planlanan Ödemeler'e (${siklik === 'aylik' ? 'Aylık' : siklik}) kaydedildi (${paraFormatla(tutarSayi)} ₺)${maasNotu}`,
      kayitId: data?.id,
    }
  }

  // 4C) TEK SEFERLİK ÖDEME VAADİ
  if (hedef === 'odeme_vaadi') {
    const tutarSayi = sayiOku(v.tutar)
    const kisiTemiz = String(v.kisi || v.baslik || '').trim()
    if (!kisiTemiz || tutarSayi <= 0) {
      throw new Error('Ödeme vaadi için kime söz verildiği ve tutar zorunludur.')
    }
    const cariId = await cariBulVeyaOlustur(kisiTemiz)
    const { data, error } = await supabase
      .from('planlanan_odemeler')
      .insert({
        baslik: kisiTemiz,
        tutar: tutarSayi,
        vade_tarihi: v.vadeTarihi || bugun(),
        siklik: 'vaat',
        durum: 'bekliyor',
        not_metni: String(v.notMetni || '').trim() || null,
        santiye_id: santiye?.id || null,
        cari_id: cariId,
        ekleyen: profile?.id || null,
      })
      .select('id')
      .single()
    if (error) throw error
    return {
      mesaj: `Finans → Ödeme Vaatleri'ne eklendi (${kisiTemiz} — ${paraFormatla(tutarSayi)} ₺)`,
      kayitId: data?.id,
    }
  }

  // 5) DANIŞMANLIK
  if (hedef === 'danismanlik') {
    const tutarSayi = sayiOku(v.tutar)
    if (tutarSayi <= 0) {
      throw new Error('Danışmanlık işlem tutarı eksik; lütfen tutarı doldurun.')
    }
    const danismanlikVeri = await danismanlikVerisiYukle()
    const projeler = danismanlikVeri.projeler || [YASIN_CICEN_PROJE]
    const projeHedef = normTr(v.projeAd)
    const seciliProje =
      projeler.find((p) => projeHedef && (normTr(p.ad).includes(projeHedef) || projeHedef.includes(normTr(p.ad)) || normTr(p.musteri_adi).includes(projeHedef))) ||
      projeler.find((p) => p.id === danismanlikVeri.aktifProjeId) ||
      projeler[0]

    const islemTuru = ['resmi_harcama', 'gayriresmi_harcama', 'tahsilat_resmi', 'tahsilat_gayriresmi'].includes(v.islemTuru)
      ? v.islemTuru
      : 'resmi_harcama'
    const isHarcama = islemTuru === 'resmi_harcama' || islemTuru === 'gayriresmi_harcama'
    const aciklama = (v.aciklama || kayit.ozet || '').trim()
    const kisiTemiz = String(v.kisi || '').trim()
    const cariId = isHarcama && kisiTemiz ? await cariBulVeyaOlustur(kisiTemiz) : null
    const tablodaGizli = isHarcama && boolOku(v.tablodaGizli)
    const mahsupMu = tablodaGizli && (boolOku(v.mahsupTaseronAdina) || Boolean(v.ucuncuKisiBilgi || v.bagliImalatAd))

    const mevcutListe = danismanlikVeri?.cariKayitlar?.[seciliProje.id] || []
    const yeniKayit = {
      id: `yc-cari-${Date.now()}`,
      sira: mevcutListe.length + 1,
      tarih: v.tarih || bugun(),
      islem_turu: islemTuru,
      evrak_no: String(v.evrakNo || '').trim(),
      gider_aciklama: isHarcama ? aciklama : '',
      resmi_harcama: islemTuru === 'resmi_harcama' ? tutarSayi : 0,
      gayriresmi_harcama: islemTuru === 'gayriresmi_harcama' ? tutarSayi : 0,
      tarih_tahsilat: v.tarih || bugun(),
      gelir_aciklama: !isHarcama ? aciklama : '',
      tahsilat_resmi: islemTuru === 'tahsilat_resmi' ? tutarSayi : 0,
      tahsilat_elden: islemTuru === 'tahsilat_gayriresmi' ? tutarSayi : 0,
      not_metni: String(v.notMetni || '').trim(),
      belge_url: kayit.belgeUrl || '',
      odeme_kaynagi: isHarcama ? String(v.odemeKaynagi || '').trim() : '',
      bagli_imalat_id: '',
      bagli_imalat_ad: tablodaGizli ? String(v.bagliImalatAd || '').trim() : '',
      bagli_taseron_ad: '',
      mahsup_taseron_adina: mahsupMu,
      fiilen_odenen_kisi: isHarcama ? kisiTemiz : '',
      ucuncu_kisi_bilgi: mahsupMu ? String(v.ucuncuKisiBilgi || '').trim() : '',
      cari_id: cariId,
      tabloda_gizli: tablodaGizli,
      kayit_tarihi: new Date().toISOString(),
    }

    const guncelVeri = {
      ...danismanlikVeri,
      cariKayitlar: {
        ...(danismanlikVeri.cariKayitlar || {}),
        [seciliProje.id]: [...mevcutListe, yeniKayit],
      },
    }
    const jsonStr = JSON.stringify(guncelVeri)
    try { localStorage.setItem(DANISMANLIK_STORAGE_KEY, jsonStr) } catch { /* ignore */ }
    await supabase
      .from('sistem_ayarlari')
      .upsert({ anahtar: DANISMANLIK_STORAGE_KEY, deger: jsonStr }, { onConflict: 'anahtar' })

    return {
      mesaj: `Danışmanlık (${seciliProje.ad}) cari tablosuna işlendi (${paraFormatla(tutarSayi)} ₺)`,
      kayitId: yeniKayit.id,
    }
  }

  // 6) ANLAŞMA & PLANLAMA (ÇOKLU ŞANTİYE + MEVCUT ANLAŞMA ÇAKIŞMA KORUMASI)
  if (hedef === 'anlasma_planlama') {
    const kalemAd = String(v.kalemAd || '').trim()
    const tedarikci = String(v.tedarikci || '').trim()
    if (!kalemAd || !tedarikci) {
      throw new Error('Anlaşma & Planlama için İmalat Kalemi ve Tedarikçi zorunludur; lütfen doldurup onaylayın.')
    }

    const hedefSantiyeler = santiyeleriBul(santiyeler, v.santiyeAd)
    if (hedefSantiyeler.length === 0) {
      throw new Error('Lütfen en az bir geçerli şantiye adı seçin/yazın.')
    }

    // Kalemi bul veya oluştur
    const { data: mevcutKalemler, error: kErr } = await supabase
      .from('planlama_kalemleri')
      .select('*')
      .order('sira')
    if (kErr) throw kErr

    const kalemHedef = normTr(kalemAd)
    let seciliKalem = (mevcutKalemler || []).find((k) => normTr(k.ad) === kalemHedef)

    if (!seciliKalem) {
      const maxSira = (mevcutKalemler || []).reduce((mx, k) => Math.max(mx, Number(k.sira) || 0), 0)
      const { data: yeniKalem, error: ykErr } = await supabase
        .from('planlama_kalemleri')
        .insert({ ad: kalemAd, sira: maxSira + 1 })
        .select()
        .single()
      if (ykErr) throw ykErr
      seciliKalem = yeniKalem
    }

    // Mevcut anlaşma çakışma kontrolü (onaysız üzerine yazma yasağı!)
    const { data: kalemAnlasmalari } = await supabase
      .from('planlama_anlasmalar')
      .select('*')
      .eq('kalem_id', seciliKalem.id)
    const kalemAnlasmaIdler = (kalemAnlasmalari || []).map((a) => a.id)
    let cakisanAnlasma = null
    let cakisanSantiyeAd = ''
    if (kalemAnlasmaIdler.length > 0) {
      const { data: iliskiler } = await supabase
        .from('planlama_anlasma_santiyeler')
        .select('*')
        .in('anlasma_id', kalemAnlasmaIdler)
      for (const hs of hedefSantiyeler) {
        const eslesenIliski = (iliskiler || []).find((il) => il.santiye_id === hs.id)
        if (eslesenIliski) {
          cakisanAnlasma = (kalemAnlasmalari || []).find((a) => a.id === eslesenIliski.anlasma_id)
          cakisanSantiyeAd = hs.ad
          break
        }
      }
    }

    const guncelleOnayli = boolOku(v.mevcutGuncelle)
    if (cakisanAnlasma && !guncelleOnayli) {
      throw new Error(
        `⚠️ ${cakisanSantiyeAd} şantiyesinde "${seciliKalem.ad}" kalemi için zaten "${cakisanAnlasma.tedarikci}" anlaşması kayıtlı! Üzerine yazmak için karttaki "Mevcut Anlaşmayı Güncelle" kutucuğunu işaretleyip tekrar onaylayın.`
      )
    }

    // Nakliye, KDV, Montaj, Ödeme Şekli ve Termin bilgilerini açıklamaya eksiksiz işle
    const sartSatirlari = []
    const hamDetay = String(v.detay || '').trim()
    const hamNorm = normTr(hamDetay)
    if (v.nakliyeDurumu && !hamNorm.includes('nakliye')) {
      sartSatirlari.push(`Nakliye: ${v.nakliyeDurumu}`)
    }
    if (v.kdvDurumu && !hamNorm.includes('kdv')) {
      sartSatirlari.push(`KDV: ${v.kdvDurumu}`)
    }
    if (v.montajDurumu && !hamNorm.includes('montaj')) {
      sartSatirlari.push(`Montaj: ${v.montajDurumu}`)
    }
    if (v.odemeSekli && !hamNorm.includes('odeme')) {
      sartSatirlari.push(`Ödeme Şekli: ${v.odemeSekli}`)
    }
    if (v.terminSuresi && !hamNorm.includes('termin') && !hamNorm.includes('teslim')) {
      sartSatirlari.push(`Termin / Teslim: ${v.terminSuresi}`)
    }
    const finalDetay = [...sartSatirlari, hamDetay].filter(Boolean).join('\n')

    const paraBirimi = ['TL', 'USD', 'EUR'].includes(String(v.paraBirimi || '').toUpperCase())
      ? String(v.paraBirimi).toUpperCase()
      : 'TL'
    const fiyatTipi = String(v.fiyatTipi || '').toLowerCase().includes('birim') ? 'Birim Fiyat' : 'Toplam Fiyat'
    const tutarStr = v.tutar !== undefined && v.tutar !== null && String(v.tutar).trim() !== ''
      ? String(sayiOku(v.tutar) || v.tutar)
      : ''

    let hedefAnlasmaId = null
    if (cakisanAnlasma && guncelleOnayli) {
      const { error: updErr } = await supabase
        .from('planlama_anlasmalar')
        .update({
          tedarikci,
          tutar: tutarStr,
          para_birimi: paraBirimi,
          fiyat_tipi: fiyatTipi,
          detay: finalDetay,
        })
        .eq('id', cakisanAnlasma.id)
      if (updErr) throw updErr
      hedefAnlasmaId = cakisanAnlasma.id

      const { data: mevcutBaglar } = await supabase
        .from('planlama_anlasma_santiyeler')
        .select('santiye_id')
        .eq('anlasma_id', hedefAnlasmaId)
      const mevcutSIdSet = new Set((mevcutBaglar || []).map((x) => x.santiye_id))
      const yeniBaglar = hedefSantiyeler
        .filter((s) => !mevcutSIdSet.has(s.id))
        .map((s) => ({ anlasma_id: hedefAnlasmaId, santiye_id: s.id }))
      if (yeniBaglar.length > 0) {
        await supabase.from('planlama_anlasma_santiyeler').insert(yeniBaglar)
      }
    } else {
      const { data: yeniAnlasma, error: anErr } = await supabase
        .from('planlama_anlasmalar')
        .insert({
          kalem_id: seciliKalem.id,
          tedarikci,
          tutar: tutarStr,
          para_birimi: paraBirimi,
          fiyat_tipi: fiyatTipi,
          detay: finalDetay,
          olusturan: profile?.id || null,
        })
        .select()
        .single()
      if (anErr) throw anErr
      hedefAnlasmaId = yeniAnlasma?.id

      if (hedefAnlasmaId) {
        await supabase.from('planlama_anlasma_santiyeler').insert(
          hedefSantiyeler.map((s) => ({ anlasma_id: hedefAnlasmaId, santiye_id: s.id }))
        )
      }
    }

    const kayitUrls = Array.from(
      new Set([
        ...(Array.isArray(kayit.belgeUrls) ? kayit.belgeUrls : []),
        ...(kayit.belgeUrl ? [kayit.belgeUrl] : []),
      ].filter(Boolean))
    )

    if (kayitUrls.length > 0 && hedefAnlasmaId) {
      await supabase.from('planlama_dosyalari').insert(
        kayitUrls.map((url) => ({ anlasma_id: hedefAnlasmaId, url }))
      )
    }

    // Önbelleği sıfırla ki yeni eklenen kalem ve anlaşma anında sonraki sohbetlerde görünsün
    baglamCache.zaman = 0

    const santiyeMetni = hedefSantiyeler.map((s) => s.ad).join(', ')
    return {
      mesaj: `Anlaşma & Planlama → "${seciliKalem.ad}" (${tedarikci} • ${santiyeMetni}) ${cakisanAnlasma ? 'güncellendi' : 'kaydedildi'}${kayitUrls.length > 0 ? ` + ${kayitUrls.length} görsel eklendi` : ''}`,
      kayitId: hedefAnlasmaId,
    }
  }

  // 7) MAL SİPARİŞİ & SEVKİYAT + AÇIK SİPARİŞE ÇOKLU İRSALİYE / BETON m³ GÜNCELLEME
  if (hedef === 'mal_siparis') {
    const mevcutListe = await operasyonVerisiYukle(KEY_MUHASEBE_SIPARISLER, [])
    const liste = Array.isArray(mevcutListe) ? mevcutListe : []
    const kayitUrls = Array.from(
      new Set([
        ...(Array.isArray(kayit.belgeUrls) ? kayit.belgeUrls : []),
        ...(kayit.belgeUrl ? [kayit.belgeUrl] : []),
      ].filter(Boolean))
    )
    const yeniBelgeler = kayitUrls.map((url, idx) => ({
      url,
      ad: `İrsaliye / Belge ${idx + 1}`,
    }))

    const hedefSiparisId = String(v.mevcutSiparisId || '').trim()
    const mevcutIdx = hedefSiparisId ? liste.findIndex((s) => s.id === hedefSiparisId) : -1

    // A) AÇIK SİPARİŞE İRSALİYE / BETON m³ / TESLİMAT EKLEME
    if (mevcutIdx >= 0) {
      const eski = liste[mevcutIdx]
      const eskiBelgeler = Array.isArray(eski.belgeler) ? eski.belgeler : []
      const mevcutUrlSet = new Set(eskiBelgeler.map((b) => b.url))
      const eklenecekBelgeler = yeniBelgeler
        .filter((b) => !mevcutUrlSet.has(b.url))
        .map((b, i) => ({ ...b, ad: `İrsaliye ${eskiBelgeler.length + i + 1}` }))

      const yeniM3 = sayiOku(v.betonMiktarM3)
      const guncelM3 = yeniM3 > 0 ? yeniM3 : (Number(eski.betonMiktarM3) || 0)
      const betonMu = eski.kayitTuru === 'beton' || v.kayitTuru === 'beton' || normTr(eski.malzeme).includes('beton')
      const guncelSinif = v.betonSinifi || eski.betonSinifi || ''
      const guncelBolge = v.dokumBolgesi || eski.dokumBolgesi || ''
      const guncelMalzeme = betonMu && guncelM3 > 0
        ? ['Beton Dökümü', guncelSinif || 'C30', `${guncelM3} m³`, guncelBolge].filter(Boolean).join(' • ')
        : (String(v.malzeme || '').trim() || eski.malzeme)

      const teslimAlindi = boolOku(v.teslimAlindi) || Boolean(eski.teslimAlindi)
      const guncelTutar = sayiOku(v.tutar) > 0 ? sayiOku(v.tutar) : (Number(eski.tutar) || 0)
      const notlar = [
        eski.notMetni || '',
        (yeniM3 > 0 && eski.betonMiktarM3 > 0 && yeniM3 !== eski.betonMiktarM3)
          ? `Sipariş: ${eski.betonMiktarM3} m³ → Gerçekleşen: ${yeniM3} m³`
          : '',
        String(v.notMetni || '').trim(),
      ].filter((x, i, a) => x && a.indexOf(x) === i)

      liste[mevcutIdx] = {
        ...eski,
        kayitTuru: betonMu ? 'beton' : eski.kayitTuru,
        malzeme: guncelMalzeme,
        betonSinifi: guncelSinif,
        betonMiktarM3: guncelM3,
        dokumBolgesi: guncelBolge,
        pompaBilgi: v.pompaBilgi || eski.pompaBilgi || '',
        tedarikci: (v.tedarikci && v.tedarikci !== 'Belirtilmedi') ? v.tedarikci : eski.tedarikci,
        tutar: guncelTutar,
        odemeSekli: v.odemeSekli || eski.odemeSekli || '',
        teslimAlindi,
        teslimAlan: teslimAlindi ? (eski.teslimAlan || ekleyen) : eski.teslimAlan,
        teslimTarihi: teslimAlindi ? (v.teslimTarihi || eski.teslimTarihi || bugun()) : (v.teslimTarihi || eski.teslimTarihi || ''),
        durum: eski.muhasebelesti ? 'muhasebelesti' : (teslimAlindi ? 'teslim_alindi' : 'bekliyor'),
        notMetni: notlar.join(' • '),
        belgeler: [...eskiBelgeler, ...eklenecekBelgeler],
        guncellemeTarihi: new Date().toISOString(),
      }
      await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, liste)
      baglamCache.zaman = 0
      return {
        mesaj: `Açık sipariş güncellendi (${guncelMalzeme})${eklenecekBelgeler.length > 0 ? ` + ${eklenecekBelgeler.length} irsaliye eklendi` : ''}${teslimAlindi ? ' • 🚚 Teslim Alındı' : ''}`,
        kayitId: eski.id,
      }
    }

    // B) YENİ SİPARİŞ / BETON DÖKÜMÜ KAYDI
    const malzemeHam = String(v.malzeme || kayit.ozet || '').trim()
    const betonMu = v.kayitTuru === 'beton' || normTr(malzemeHam).includes('beton') || Boolean(v.betonSinifi || v.betonMiktarM3)
    const betonM3 = sayiOku(v.betonMiktarM3)
    const malzemeMetin = betonMu && (v.betonSinifi || betonM3 > 0 || v.dokumBolgesi)
      ? ['Beton Dökümü', v.betonSinifi || 'C30', betonM3 > 0 ? `${betonM3} m³` : '', String(v.dokumBolgesi || v.neIcin || '').trim()].filter(Boolean).join(' • ')
      : malzemeHam
    const teslimAlindi = boolOku(v.teslimAlindi)

    const yeni = {
      id: `${betonMu ? 'beton' : 'sip'}-${Date.now()}`,
      kayitTuru: betonMu ? 'beton' : 'malzeme',
      malzeme: malzemeMetin,
      betonSinifi: betonMu ? (v.betonSinifi || 'C30') : '',
      betonMiktarM3: betonMu ? betonM3 : 0,
      dokumBolgesi: betonMu ? String(v.dokumBolgesi || v.neIcin || '').trim() : '',
      pompaBilgi: betonMu ? String(v.pompaBilgi || '').trim() : '',
      tedarikci: String(v.tedarikci || 'Belirtilmedi').trim(),
      santiyeId: santiye?.id || '',
      santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
      neIcin: String(v.neIcin || v.dokumBolgesi || '').trim(),
      siparisTarihi: v.siparisTarihi || bugun(),
      teslimTarihi: v.teslimTarihi || (teslimAlindi ? bugun() : ''),
      tutar: sayiOku(v.tutar),
      odemeSekli: String(v.odemeSekli || '').trim(),
      notMetni: String(v.notMetni || '').trim(),
      siparisVerildi: true,
      teslimAlindi,
      teslimAlan: teslimAlindi ? ekleyen : '',
      muhasebelesti: false,
      teslimEksikVar: false,
      teslimEksikDetay: '',
      belgeler: yeniBelgeler,
      durum: teslimAlindi ? 'teslim_alindi' : 'bekliyor',
      ekleyen,
      olusturmaTarihi: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, [yeni, ...liste])
    baglamCache.zaman = 0
    return {
      mesaj: `Muhasebe → Sipariş & Sevkiyat listesine eklendi (${yeni.malzeme} — ${yeni.tedarikci})${yeniBelgeler.length > 0 ? ` + ${yeniBelgeler.length} belge` : ''}`,
      kayitId: yeni.id,
    }
  }

  // 8) REHBER
  if (hedef === 'rehber') {
    const ad = (v.firma || v.ad || 'Yeni Cari').trim()
    const { data, error } = await supabase
      .from('taseronlar')
      .insert({
        ad,
        firma: v.firma || ad,
        telefon: v.telefon || '',
        sifat: v.hizmetAlani || '',
        kategori: v.hizmetAlani || 'Taşeronlar',
        adres: v.adres || '',
        sef_gorunur: true,
        puantajda_goster: true,
        ikincil: false,
      })
      .select('id')
      .single()
    if (error) throw error
    if (santiye?.id && data?.id) {
      await supabase.from('taseron_santiyeler').insert({ taseron_id: data.id, santiye_id: santiye.id })
    }
    return { mesaj: `Rehber'e "${ad}" eklendi`, kayitId: data?.id }
  }

  // 9) VERİLEN SÖZLER / NOTLAR
  if (hedef === 'soz_not') {
    const mevcut = await operasyonVerisiYukle(KEY_VERILEN_SOZLER, [])
    const yeni = {
      id: `soz-${Date.now()}`,
      tur: v.tur === 'not' ? 'not' : 'soz',
      kategori: v.kategori || 'Malik',
      kisi: v.kisi || '',
      santiyeId: santiye?.id || '',
      santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
      terminTarihi: v.terminTarihi || '',
      icerik: v.icerik || kayit.ozet,
      tamamlandi: false,
      ekleyen,
      olusturmaTarihi: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_VERILEN_SOZLER, [yeni, ...(Array.isArray(mevcut) ? mevcut : [])])
    return { mesaj: 'Görevler → Verilen Sözler / Notlar alanına eklendi', kayitId: yeni.id }
  }

  // 10) GÖREV
  if (hedef === 'gorev') {
    const { data, error } = await supabase
      .from('gorevler')
      .insert({
        baslik: v.baslik || kayit.ozet,
        santiye_id: santiye?.id || null,
        olusturan: profile?.id || null,
        aciklama: kayit.belgeUrl ? `IMAGE_URL:${kayit.belgeUrl}` : null,
      })
      .select('id')
      .single()
    if (error) throw error
    if (data?.id) {
      await supabase.from('gorev_etiketleri').insert({
        gorev_id: data.id,
        etiket_turu: 'oncelik',
        deger: ['kirmizi', 'turuncu', 'sari', 'yesil'].includes(v.oncelik) ? v.oncelik : 'sari',
      })
      if (kayit.belgeUrl) {
        await supabase.from('gorev_etiketleri').insert({
          gorev_id: data.id,
          etiket_turu: 'fotograf',
          deger: kayit.belgeUrl,
        })
      }
    }
    return { mesaj: 'Görevler sayfasına eklendi', kayitId: data?.id }
  }

  // 11) İŞ MAKİNELERİ (3 FİYAT MODU: BELİRTİLMEDİ / SAATLİK / NİHAİ TOPLAM)
  if (hedef === 'makine') {
    const mevcut = await operasyonVerisiYukle(KEY_MAKINE_LISTESI, [])
    const saat = sayiOku(v.calismaSaati) || 1
    const ilkSaat = sayiOku(v.ilkSaatFiyati)
    const sonrakiSaat = sayiOku(v.sonrakiSaatFiyati)
    const girilenToplam = sayiOku(v.toplamTutar)
    const durumHam = normTr(v.fiyatDurumu)

    let fiyatDurumu = 'belirtilmedi'
    if (durumHam === 'nihai_toplam' || (ilkSaat <= 0 && sonrakiSaat <= 0 && girilenToplam > 0)) {
      fiyatDurumu = 'nihai_toplam'
    } else if (durumHam === 'saatlik' || ilkSaat > 0 || sonrakiSaat > 0) {
      fiyatDurumu = 'saatlik'
    }

    let finalIlk = 0
    let finalSonraki = 0
    let finalToplam = 0
    let aciklama = String(v.aciklama || '').trim()

    if (fiyatDurumu === 'belirtilmedi') {
      finalIlk = 0
      finalSonraki = 0
      finalToplam = 0
      if (!normTr(aciklama).includes('fiyat belirtilmedi')) {
        aciklama = aciklama ? `${aciklama} • Fiyat belirtilmedi` : 'Fiyat belirtilmedi'
      }
    } else if (fiyatDurumu === 'nihai_toplam') {
      finalIlk = 0
      finalSonraki = 0
      finalToplam = girilenToplam
      if (!normTr(aciklama).includes('nihai')) {
        aciklama = aciklama ? `${aciklama} • Nihai anlaşma fiyatı` : 'Nihai anlaşma fiyatı'
      }
    } else {
      finalIlk = ilkSaat || sonrakiSaat
      finalSonraki = sonrakiSaat || ilkSaat
      finalToplam = hesaplaMakineTutari(saat, finalIlk, finalSonraki) || girilenToplam
    }

    const cariAdi = String(v.cariAdi || '').trim()
    const cariId = cariAdi ? await cariBulVeyaOlustur(cariAdi, 'İş Makinesi & Hafriyat') : null

    const yeni = {
      id: `mak-${Date.now()}`,
      tarih: v.tarih || bugun(),
      santiyeId: santiye?.id || '',
      santiyeAdi: santiye?.ad || v.santiyeAd || 'Genel',
      makineTuru: v.makineTuru || 'JCB',
      calismaSaati: saat,
      fiyatDurumu,
      ilkSaatFiyati: finalIlk,
      sonrakiSaatFiyati: finalSonraki,
      toplamTutar: finalToplam,
      cariAdi,
      cariId,
      aciklama: aciklama || kayit.ozet || '',
      mutabakat: false,
      gorseller: kayit.belgeUrl ? [{ url: kayit.belgeUrl, ad: 'Makine Belgesi' }] : [],
      ekleyen,
      olusturulduAt: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_MAKINE_LISTESI, [yeni, ...(Array.isArray(mevcut) ? mevcut : [])])
    const fiyatOzeti =
      fiyatDurumu === 'belirtilmedi'
        ? 'Fiyat belirtilmedi'
        : fiyatDurumu === 'nihai_toplam'
          ? `Nihai: ${paraFormatla(finalToplam)} ₺`
          : `${paraFormatla(finalToplam)} ₺ (1.sa: ${paraFormatla(finalIlk)} ₺, +sa: ${paraFormatla(finalSonraki)} ₺)`
    return { mesaj: `Saha Operasyon → İş Makineleri listesine eklendi (${saat} sa • ${fiyatOzeti})`, kayitId: yeni.id }
  }

  // 12) MUHASEBE ÇALIŞAN (SGK)
  if (hedef === 'muhasebe_calisan') {
    const mevcut = await operasyonVerisiYukle(KEY_MUHASEBE_CALISANLAR, [])
    const kayitUrls = Array.from(
      new Set([...(Array.isArray(kayit.belgeUrls) ? kayit.belgeUrls : []), ...(kayit.belgeUrl ? [kayit.belgeUrl] : [])].filter(Boolean))
    )
    const yeni = {
      id: `cal-${Date.now()}`,
      adSoyad: v.adSoyad || kayit.ozet,
      tcNo: v.tcNo || '',
      telefon: v.telefon || '',
      taseronAd: v.taseronAd || '',
      santiyeId: santiye?.id || '',
      santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
      islemTuru: v.islemTuru === 'cikis' ? 'cikis' : 'giris',
      girisTarihi: v.girisTarihi || bugun(),
      cikisTarihi: v.cikisTarihi || '',
      gosterilecekGun: String(v.gosterilecekGun || '30'),
      aylikMaas: v.taseronAd ? 0 : (sayiOku(v.aylikMaas) || 0),
      maasGunu: v.taseronAd ? '' : (v.maasGunu || ''),
      notMetni: v.notMetni || '',
      belgeler: kayitUrls.map((url, idx) => ({ url, ad: `Kimlik / Evrak ${idx + 1}` })),
      durum: 'bekliyor',
      ekleyen,
      olusturmaTarihi: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, [yeni, ...(Array.isArray(mevcut) ? mevcut : [])])
    return { mesaj: 'Muhasebe → Çalışanlar (SGK) sayfasına eklendi', kayitId: yeni.id }
  }

  // 13) MUHASEBE FATURA
  if (hedef === 'muhasebe_fatura') {
    const mevcut = await operasyonVerisiYukle(KEY_MUHASEBE_FATURALAR, [])
    const kayitUrls = Array.from(
      new Set([...(Array.isArray(kayit.belgeUrls) ? kayit.belgeUrls : []), ...(kayit.belgeUrl ? [kayit.belgeUrl] : [])].filter(Boolean))
    )
    const gecerliKdvler = ['belirtilmedi', 'dahil', 'haric', 'arti_20', 'arti_10', 'arti_1', 'arti_0']
    let kdvSecimi = gecerliKdvler.includes(v.kdvSecimi) ? v.kdvSecimi : ''
    if (!kdvSecimi) {
      if (v.kdvDurum === 'dahil') kdvSecimi = 'dahil'
      else if (v.kdvDurum === 'haric' && ['20', '10', '1', '0'].includes(String(v.kdvOrani))) kdvSecimi = `arti_${v.kdvOrani}`
      else if (v.kdvDurum === 'haric') kdvSecimi = 'haric'
      else kdvSecimi = 'belirtilmedi'
    }
    const yeni = {
      id: `fat-${Date.now()}`,
      tip: v.tip === 'iade' ? 'iade' : 'kesilecek',
      firmaAd: v.firmaAd || kayit.ozet,
      vergiNo: v.vergiNo || '',
      santiyeId: santiye?.id || '',
      santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
      tutar: sayiOku(v.tutar),
      kdvSecimi,
      tarih: v.tarih || bugun(),
      aciklama: v.aciklama || '',
      belgeler: kayitUrls.map((url, idx) => ({ url, ad: `Fatura Belgesi ${idx + 1}` })),
      durum: 'bekliyor',
      ekleyen,
      olusturmaTarihi: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_MUHASEBE_FATURALAR, [yeni, ...(Array.isArray(mevcut) ? mevcut : [])])
    return { mesaj: `Muhasebe → Fatura İşlemleri (${yeni.tip === 'iade' ? 'İade' : 'Daire Satış / Kesilecek'}) sekmesine eklendi`, kayitId: yeni.id }
  }

  // 14) MUHASEBE BELGE / İRSALİYE
  if (hedef === 'muhasebe_belge') {
    const mevcut = await operasyonVerisiYukle(KEY_MUHASEBE_BELGELER, [])
    const kayitUrls = Array.from(
      new Set([...(Array.isArray(kayit.belgeUrls) ? kayit.belgeUrls : []), ...(kayit.belgeUrl ? [kayit.belgeUrl] : [])].filter(Boolean))
    )
    const yeni = {
      id: `blg-${Date.now()}`,
      belgeTuru: v.belgeTuru || 'İrsaliye',
      santiyeId: santiye?.id || '',
      santiyeAd: santiye?.ad || v.santiyeAd || 'Genel',
      tedarikci: v.tedarikci || 'Belirtilmemiş',
      malzeme: v.malzeme || kayit.ozet,
      teslimAlan: v.teslimAlan || ekleyen,
      tarih: v.tarih || bugun(),
      notMetni: v.notMetni || '',
      belgeler: kayitUrls.map((url, idx) => ({ url, ad: `Belge ${idx + 1}` })),
      ekleyen,
      olusturmaTarihi: new Date().toISOString(),
    }
    await operasyonVerisiKaydet(KEY_MUHASEBE_BELGELER, [yeni, ...(Array.isArray(mevcut) ? mevcut : [])])
    return { mesaj: `Muhasebe → Fatura / İrsaliyeler sayfasına eklendi${kayitUrls.length > 1 ? ` (${kayitUrls.length} belge)` : ''}`, kayitId: yeni.id }
  }

  // 15) YARISI BİZDEN BİNA NO
  if (hedef === 'yarisi_bizden' && santiye?.id && v.binaNo) {
    const { data: mevcutAyar } = await supabase
      .from('sistem_ayarlari')
      .select('deger')
      .eq('anahtar', KEY_BINA_NO)
      .maybeSingle()
    let harita = {}
    if (mevcutAyar?.deger) {
      try { harita = JSON.parse(mevcutAyar.deger) || {} } catch { /* ignore */ }
    }
    harita[santiye.id] = String(v.binaNo).trim()
    await supabase
      .from('sistem_ayarlari')
      .upsert({ anahtar: KEY_BINA_NO, deger: JSON.stringify(harita) }, { onConflict: 'anahtar' })
    return { mesaj: `Yarısı Bizden → ${santiye.ad} Bina No (${v.binaNo}) güncellendi`, kayitId: santiye.id }
  }

  throw new Error('Bu taslak türü için hedef şantiye veya alan eksik; lütfen düzenleyip tekrar onaylayın.')
}
