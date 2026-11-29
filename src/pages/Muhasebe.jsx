import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSite } from '../context/SiteContext'
import { useAuth } from '../context/AuthContext'
import { paraFormatla } from '../lib/format'
import {
  uploadToGoogleDrive,
  moveToSilinenler,
  getGoogleDriveInlineImageUrl,
  getGoogleDriveViewUrl,
} from '../lib/googleDrive'
import { operasyonVerisiYukle, operasyonVerisiKaydet } from '../lib/operasyonKayit'

const LEGACY_SEVKIYAT_PLAN_KEY = 'santiye_sevkiyat_planlari_v1'
const BETON_SINIFLARI = ['C25', 'C30', 'C35', 'C40', 'Grobeton', 'Şap', 'Diğer']
const AY_ISIMLERI = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

export const KEY_MUHASEBE_CALISANLAR = 'muhasebe_calisanlar_v1'
export const KEY_MUHASEBE_FATURALAR = 'muhasebe_fatura_islemleri_v1'
export const KEY_MUHASEBE_BELGELER = 'muhasebe_gelen_belgeler_v1'
export const KEY_MUHASEBE_BELGE_KONTROL = 'muhasebe_belge_kontrol_v1'
export const KEY_MUHASEBE_SIPARISLER = 'muhasebe_mal_siparisleri_v1'

export const FATURA_KDV_SECENEKLERI = [
  { deger: 'belirtilmedi', etiket: 'KDV Belirtilmedi' },
  { deger: 'dahil', etiket: 'KDV Dahil' },
  { deger: 'haric', etiket: 'KDV Dahil Değil' },
  { deger: 'arti_20', etiket: '+%20' },
  { deger: 'arti_10', etiket: '+%10' },
  { deger: 'arti_1', etiket: '+%1' },
  { deger: 'arti_0', etiket: '+%0' },
]

const faturaKdvSecimiGetir = (f) => {
  if (f?.kdvSecimi) return f.kdvSecimi
  if (!f?.kdvDurum && !f?.kdvOrani) return 'belirtilmedi'
  if (f.kdvDurum === 'dahil') return 'dahil'
  if (f.kdvDurum === 'haric') {
    if (['20', '10', '1', '0'].includes(String(f.kdvOrani))) return `arti_${f.kdvOrani}`
    return 'haric'
  }
  return 'belirtilmedi'
}

const faturaKdvEtiketi = (f) => {
  const secim = faturaKdvSecimiGetir(f)
  return FATURA_KDV_SECENEKLERI.find((x) => x.deger === secim)?.etiket || 'KDV Belirtilmedi'
}

const bugun = () => new Date().toISOString().slice(0, 10)

const tarihTR = (str) => {
  if (!str) return '—'
  const parts = String(str).slice(0, 10).split('-')
  if (parts.length === 3) return `${parts[2]}.${parts[1]}.${parts[0]}`
  return str
}

const isBelgeUrl = (url, ad = '') => {
  const s = `${url || ''} ${ad || ''}`.toLowerCase()
  return s.includes('.pdf') || s.includes('.doc') || s.includes('.xls') || s.includes('.xlsx')
}

const siparisNormalizeEt = (s) => {
  const siparisVerildi = s.siparisVerildi !== undefined ? Boolean(s.siparisVerildi) : true
  const teslimAlindi = s.teslimAlindi !== undefined
    ? Boolean(s.teslimAlindi)
    : (s.durum === 'teslim_alindi' || s.durum === 'muhasebelesti')
  const muhasebelesti = s.muhasebelesti !== undefined
    ? Boolean(s.muhasebelesti)
    : s.durum === 'muhasebelesti'
  const durum = muhasebelesti ? 'muhasebelesti' : teslimAlindi ? 'teslim_alindi' : 'bekliyor'
  return {
    ...s,
    kayitTuru: s.kayitTuru === 'beton' ? 'beton' : 'malzeme',
    siparisVerildi,
    teslimAlindi,
    muhasebelesti,
    teslimEksikVar: Boolean(s.teslimEksikVar),
    teslimEksikDetay: s.teslimEksikDetay || '',
    teslimAlan: s.teslimAlan || '',
    teslimNotu: s.teslimNotu || '',
    betonSinifi: s.betonSinifi || '',
    betonMiktarM3: Number(s.betonMiktarM3) || 0,
    dokumBolgesi: s.dokumBolgesi || '',
    pompaBilgi: s.pompaBilgi || '',
    durum,
    belgeler: Array.isArray(s.belgeler) ? s.belgeler : [],
  }
}

const eskiSevkiyatToSiparis = (p, santiyeAdiBulFn) => {
  const fotoListesi = p.fotograflar?.length ? p.fotograflar : (p.irsaliyeFoto ? [p.irsaliyeFoto] : [])
  const teslimAlindi = p.durum === 'teslim_alindi'
  const betonMu = p.kayitTuru === 'beton' || (p.malzeme || '').toLocaleLowerCase('tr-TR').includes('beton')
  return siparisNormalizeEt({
    id: `sevk-mig-${p.id}`,
    kaynakSevkiyatId: p.id,
    kayitTuru: betonMu ? 'beton' : 'malzeme',
    malzeme: p.malzeme || 'Malzeme Sevkiyatı',
    tedarikci: p.tedarikci || 'Belirtilmedi',
    santiyeId: p.santiyeId || '',
    santiyeAd: p.santiyeAdi || santiyeAdiBulFn(p.santiyeId),
    neIcin: p.dokumBolgesi || '',
    betonSinifi: p.betonSinifi || '',
    betonMiktarM3: Number(p.betonMiktarM3) || 0,
    dokumBolgesi: p.dokumBolgesi || '',
    pompaBilgi: p.pompaBilgi || '',
    siparisTarihi: (p.tarih || bugun()).slice(0, 10),
    teslimTarihi: teslimAlindi ? (p.teslimTarihi || p.tarih || '').slice(0, 10) : '',
    tutar: 0,
    odemeSekli: '',
    notMetni: p.sahaNotu || '',
    teslimNotu: p.teslimNotu || p.kabulNotu || '',
    teslimAlan: p.teslimAlan || '',
    teslimEksikVar: Boolean(p.teslimEksikVar),
    teslimEksikDetay: p.teslimEksikDetay || '',
    siparisVerildi: true,
    teslimAlindi,
    muhasebelesti: false,
    belgeler: fotoListesi.map((url, idx) => ({
      url,
      ad: p.dosyaMeta?.[url]?.ad || `Belge ${idx + 1}`,
      isBelge: Boolean(p.dosyaMeta?.[url]?.isBelge) || isBelgeUrl(url),
    })),
    ekleyen: p.planlayan || p.teslimAlan || 'Saha',
    olusturmaTarihi: p.olusturulduAt || new Date().toISOString(),
  })
}

export default function Muhasebe() {
  const { santiyeler, aktifSantiye } = useSite()
  const { profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()

  const baslangicSekme = searchParams.get('sekme')
  const [aktifSekme, setAktifSekme] = useState(
    ['calisanlar', 'fatura', 'irsaliye', 'siparis'].includes(baslangicSekme) ? baslangicSekme : 'calisanlar'
  )

  const [taseronlar, setTaseronlar] = useState([])
  const [yukleniyor, setYukleniyor] = useState(true)
  const [belgeYukleniyor, setBelgeYukleniyor] = useState(false)
  const [onizlemeUrl, setOnizlemeUrl] = useState(null)

  // =========================================================
  // 1. ÇALIŞANLAR (SGK GİRİŞ / ÇIKIŞ & AYLIK MAAŞLAR) STATE
  // =========================================================
  const [calisanlar, setCalisanlar] = useState([])
  const [calisanAltSekme, setCalisanAltSekme] = useState('sgk') // 'sgk' | 'maas'
  const [calisanFormAcik, setCalisanFormAcik] = useState(false)
  const [duzenlenenCalisanId, setDuzenlenenCalisanId] = useState(null)
  const [calisanFiltreDurum, setCalisanFiltreDurum] = useState('hepsi') // 'hepsi' | 'bekliyor' | 'tamamlandi'
  const [calisanFiltreSantiye, setCalisanFiltreSantiye] = useState('hepsi')
  const [calisanArama, setCalisanArama] = useState('')

  const [cForm, setCForm] = useState({
    adSoyad: '',
    gorevUnvan: '',
    tcNo: '',
    telefon: '',
    taseronAd: '',
    santiyeId: '',
    islemTuru: 'giris', // 'giris' | 'cikis'
    girisTarihi: bugun(),
    cikisTarihi: '',
    gosterilecekGun: '30',
    aylikMaas: '',
    maasGunu: '',
    notMetni: '',
    belgeler: [], // [{ url, ad }]
  })

  // =========================================================
  // 2. FATURA İŞLEMLERİ (KESİLECEK / İADE / TAMAMLANAN) STATE
  // =========================================================
  const [faturalar, setFaturalar] = useState([])
  const [faturaAltSekme, setFaturaAltSekme] = useState('kesilecek') // 'kesilecek' | 'iade' | 'tamamlanan'
  const [faturaFormAcik, setFaturaFormAcik] = useState(false)
  const [duzenlenenFaturaId, setDuzenlenenFaturaId] = useState(null)
  const [faturaArama, setFaturaArama] = useState('')

  const [fForm, setFForm] = useState({
    tip: 'kesilecek', // 'kesilecek' | 'iade'
    firmaAd: '',
    vergiNo: '',
    santiyeId: '',
    tutar: '',
    kdvSecimi: 'belirtilmedi', // 'belirtilmedi' | 'dahil' | 'haric' | 'arti_20' | 'arti_10' | 'arti_1' | 'arti_0'
    tarih: bugun(),
    aciklama: '',
    belgeler: [],
  })

  // =========================================================
  // 3. FATURA / İRSALİYELER (SAHADAN GELEN BELGELER) STATE
  // =========================================================
  const [manuelBelgeler, setManuelBelgeler] = useState([])
  const [sevkiyatPlanlari, setSevkiyatPlanlari] = useState([])
  const [kontrolHaritasi, setKontrolHaritasi] = useState({}) // { [id]: { kontrolEdildi, tarih, eden } }
  const [belgeFormAcik, setBelgeFormAcik] = useState(false)
  const [belgeFiltreSantiye, setBelgeFiltreSantiye] = useState('hepsi')
  const [belgeFiltreDurum, setBelgeFiltreDurum] = useState('hepsi') // 'hepsi' | 'bekliyor' | 'kontrol_edildi'
  const [belgeArama, setBelgeArama] = useState('')

  const [bForm, setBForm] = useState({
    belgeTuru: 'İrsaliye', // 'İrsaliye' | 'Fatura' | 'Beton İrsaliyesi'
    santiyeId: '',
    tedarikci: '',
    malzeme: '',
    teslimAlan: '',
    tarih: bugun(),
    notMetni: '',
    belgeler: [],
  })

  // =========================================================
  // 4. MAL SİPARİŞLERİ & SEVKİYAT KABUL STATE (BİRLEŞİK MODÜL)
  // =========================================================
  const [siparisler, setSiparisler] = useState([])
  const [siparisFormAcik, setSiparisFormAcik] = useState(false)
  const [duzenlenenSiparisId, setDuzenlenenSiparisId] = useState(null)
  const [siparisFiltreDurum, setSiparisFiltreDurum] = useState('hepsi') // 'hepsi' | 'bekliyor' | 'teslim_alindi' | 'eksik' | 'beton' | 'muhasebelesti'
  const [siparisFiltreSantiye, setSiparisFiltreSantiye] = useState('hepsi')
  const [siparisArama, setSiparisArama] = useState('')
  const [siparisTakvimAcik, setSiparisTakvimAcik] = useState(false)
  const [siparisSeciliTarih, setSiparisSeciliTarih] = useState('')
  const [siparisMatrisYil, setSiparisMatrisYil] = useState(() => new Date().getFullYear())
  const [siparisMatrisAy, setSiparisMatrisAy] = useState(() => new Date().getMonth())
  const [sForm, setSForm] = useState({
    kayitTuru: 'malzeme', // 'malzeme' | 'beton'
    malzeme: '',
    betonSinifi: 'C30',
    betonMiktarM3: '',
    dokumBolgesi: '',
    pompaBilgi: '',
    tedarikci: '',
    santiyeId: '',
    neIcin: '',
    siparisTarihi: bugun(),
    teslimTarihi: '',
    tutar: '',
    odemeSekli: '',
    notMetni: '',
    siparisVerildi: true,
    teslimAlindi: false,
    muhasebelesti: false,
    teslimAlan: '',
    teslimNotu: '',
    teslimEksikVar: false,
    teslimEksikDetay: '',
    belgeler: [],
  })

  useEffect(() => {
    const sekmeParam = searchParams.get('sekme')
    if (['calisanlar', 'fatura', 'irsaliye', 'siparis'].includes(sekmeParam)) {
      setAktifSekme(sekmeParam)
    }
  }, [searchParams])

  const sekmeDegistir = (yeni) => {
    setAktifSekme(yeni)
    setSearchParams({ sekme: yeni }, { replace: true })
  }

  useEffect(() => {
    if (aktifSantiye?.id) {
      setCForm((p) => (p.santiyeId ? p : { ...p, santiyeId: aktifSantiye.id }))
      setFForm((p) => (p.santiyeId ? p : { ...p, santiyeId: aktifSantiye.id }))
      setBForm((p) => (p.santiyeId ? p : { ...p, santiyeId: aktifSantiye.id }))
      setSForm((p) => (p.santiyeId ? p : { ...p, santiyeId: aktifSantiye.id }))
    }
  }, [aktifSantiye])

  useEffect(() => {
    if (profile?.ad_soyad) {
      setBForm((p) => (p.teslimAlan ? p : { ...p, teslimAlan: profile.ad_soyad }))
    }
  }, [profile])

  const tumVerileriYukle = async () => {
    setYukleniyor(true)
    try {
      const [cList, fList, bList, sList, sipList, tRes, kRes] = await Promise.all([
        operasyonVerisiYukle(KEY_MUHASEBE_CALISANLAR, []),
        operasyonVerisiYukle(KEY_MUHASEBE_FATURALAR, []),
        operasyonVerisiYukle(KEY_MUHASEBE_BELGELER, []),
        operasyonVerisiYukle(LEGACY_SEVKIYAT_PLAN_KEY, []),
        operasyonVerisiYukle(KEY_MUHASEBE_SIPARISLER, []),
        supabase.from('taseronlar').select('id, ad, firma').order('ad'),
        supabase.from('sistem_ayarlari').select('deger').eq('anahtar', KEY_MUHASEBE_BELGE_KONTROL).maybeSingle(),
      ])

      const mevcutSiparisler = (Array.isArray(sipList) ? sipList : []).map(siparisNormalizeEt)
      const eskiSevkiyatlar = Array.isArray(sList) ? sList : []
      const mevcutKaynakIdler = new Set(mevcutSiparisler.map((x) => x.kaynakSevkiyatId).filter(Boolean))
      const mevcutIdler = new Set(mevcutSiparisler.map((x) => x.id))
      const aktarilacaklar = eskiSevkiyatlar
        .filter((p) => !mevcutKaynakIdler.has(p.id) && !mevcutIdler.has(`sevk-mig-${p.id}`))
        .map((p) => eskiSevkiyatToSiparis(p, santiyeAdiBul))

      let sonSiparisler = mevcutSiparisler
      if (aktarilacaklar.length > 0) {
        sonSiparisler = [...mevcutSiparisler, ...aktarilacaklar].sort((a, b) =>
          String(b.siparisTarihi || b.olusturmaTarihi || '').localeCompare(String(a.siparisTarihi || a.olusturmaTarihi || ''))
        )
        operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, sonSiparisler).catch(() => {})
      }

      setCalisanlar(Array.isArray(cList) ? cList : [])
      setFaturalar(Array.isArray(fList) ? fList : [])
      setManuelBelgeler(Array.isArray(bList) ? bList : [])
      setSevkiyatPlanlari(eskiSevkiyatlar)
      setSiparisler(sonSiparisler)
      setTaseronlar(tRes.data || [])

      if (kRes.data?.deger) {
        try {
          setKontrolHaritasi(JSON.parse(kRes.data.deger) || {})
        } catch {
          setKontrolHaritasi({})
        }
      }
    } catch (err) {
      console.error('Muhasebe verileri yüklenemedi:', err)
    } finally {
      setYukleniyor(false)
    }
  }

  useEffect(() => {
    tumVerileriYukle()
  }, [])

  const santiyeAdiBul = (id) => santiyeler.find((s) => s.id === id)?.ad || 'Genel'

  // =========================================================
  // ORTAK GOOGLE DRIVE DOSYA YÜKLEME YARDIMCISI (AGENTS.md)
  // =========================================================
  const driveYukleCoklu = async (files, folderName, adSoyad) => {
    const liste = Array.from(files || [])
    if (liste.length === 0) return []
    setBelgeYukleniyor(true)
    const yuklenenler = []
    try {
      for (const file of liste) {
        const isGorsel = String(file.type || '').startsWith('image/')
        const res = await uploadToGoogleDrive({
          file,
          folderName,
          adSoyad: adSoyad || profile?.ad_soyad || 'Muhasebe',
          date: bugun(),
          compress: isGorsel,
        })
        if (res?.url) {
          yuklenenler.push({ url: res.url, ad: file.name || 'Belge', isBelge: !isGorsel })
        }
      }
    } catch (err) {
      alert('Belge Google Drive\'a yüklenemedi: ' + (err.message || err))
    } finally {
      setBelgeYukleniyor(false)
    }
    return yuklenenler
  }

  // =========================================================
  // 1. ÇALIŞANLAR (SGK) İŞLEMLERİ
  // =========================================================
  const calisanFormSifirla = () => {
    setDuzenlenenCalisanId(null)
    setCForm({
      adSoyad: '',
      gorevUnvan: '',
      tcNo: '',
      telefon: '',
      taseronAd: '',
      santiyeId: aktifSantiye?.id || '',
      islemTuru: 'giris',
      girisTarihi: bugun(),
      cikisTarihi: '',
      gosterilecekGun: '30',
      aylikMaas: '',
      maasGunu: '',
      notMetni: '',
      belgeler: [],
    })
  }

  const calisanKaydet = async (e) => {
    e.preventDefault()
    if (!cForm.adSoyad.trim()) {
      alert('Lütfen çalışan adını ve soyadını yazın.')
      return
    }
    const maasSayi = parseFloat(String(cForm.aylikMaas || '0').replace(/\./g, '').replace(',', '.')) || 0
    const kayit = {
      id: duzenlenenCalisanId || `cal-${Date.now()}`,
      adSoyad: cForm.adSoyad.trim(),
      gorevUnvan: cForm.gorevUnvan.trim(),
      tcNo: cForm.tcNo.trim(),
      telefon: cForm.telefon.trim(),
      taseronAd: cForm.taseronAd.trim(),
      santiyeId: cForm.santiyeId || '',
      santiyeAd: cForm.santiyeId ? santiyeAdiBul(cForm.santiyeId) : 'Genel',
      islemTuru: cForm.islemTuru,
      girisTarihi: cForm.girisTarihi,
      cikisTarihi: cForm.cikisTarihi,
      gosterilecekGun: cForm.gosterilecekGun,
      aylikMaas: maasSayi,
      maasGunu: cForm.maasGunu ? String(cForm.maasGunu).trim() : '',
      notMetni: cForm.notMetni.trim(),
      belgeler: cForm.belgeler || [],
      durum: duzenlenenCalisanId
        ? (calisanlar.find((c) => c.id === duzenlenenCalisanId)?.durum || 'bekliyor')
        : 'bekliyor',
      ekleyen: profile?.ad_soyad || 'Yönetici',
      olusturmaTarihi: duzenlenenCalisanId
        ? (calisanlar.find((c) => c.id === duzenlenenCalisanId)?.olusturmaTarihi || new Date().toISOString())
        : new Date().toISOString(),
    }

    const guncel = duzenlenenCalisanId
      ? calisanlar.map((c) => (c.id === duzenlenenCalisanId ? kayit : c))
      : [kayit, ...calisanlar]

    setCalisanlar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, guncel)
    calisanFormSifirla()
    setCalisanFormAcik(false)
  }

  const calisanDurumToggle = async (id) => {
    const guncel = calisanlar.map((c) => {
      if (c.id !== id) return c
      const yeniDurum = c.durum === 'tamamlandi' ? 'bekliyor' : 'tamamlandi'
      return {
        ...c,
        durum: yeniDurum,
        tamamlayan: yeniDurum === 'tamamlandi' ? (profile?.ad_soyad || 'Muhasebe') : '',
        tamamlanmaTarihi: yeniDurum === 'tamamlandi' ? new Date().toISOString() : '',
      }
    })
    setCalisanlar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, guncel)
  }

  const calisanSil = async (kayit) => {
    if (!window.confirm(`"${kayit.adSoyad}" çalışan kaydını silmek istiyor musunuz?`)) return
    for (const b of kayit.belgeler || []) {
      if (b?.url) {
        try {
          await moveToSilinenler(b.url, `Muhasebe/Calisanlar/${kayit.adSoyad || 'Genel'}`)
        } catch (err) {
          console.warn(err)
        }
      }
    }
    const guncel = calisanlar.filter((c) => c.id !== kayit.id)
    setCalisanlar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_CALISANLAR, guncel)
  }

  const calisanPaylas = (c) => {
    const turYazi = c.islemTuru === 'cikis' ? 'SGK ÇIKIŞ' : 'SGK GİRİŞ'
    const satirlar = [
      `👷 *${turYazi} BİLDİRİMİ*`,
      `• Ad Soyad: ${c.adSoyad}`,
      c.tcNo ? `• T.C. No: ${c.tcNo}` : null,
      c.telefon ? `• Telefon: ${c.telefon}` : null,
      c.taseronAd ? `• Taşeron: ${c.taseronAd}` : null,
      `• Şantiye: ${c.santiyeAd || 'Genel'}`,
      c.girisTarihi ? `• Giriş Tarihi: ${tarihTR(c.girisTarihi)}` : null,
      c.cikisTarihi ? `• Çıkış Tarihi: ${tarihTR(c.cikisTarihi)}` : null,
      c.gosterilecekGun ? `• Gösterilecek Gün: ${c.gosterilecekGun} gün` : null,
      Number(c.aylikMaas) > 0 ? `• Aylık Maaş: ${paraFormatla(c.aylikMaas)} ₺${c.maasGunu ? ` (Her ayın ${c.maasGunu}. günü)` : ''}` : null,
      c.notMetni ? `• Not: ${c.notMetni}` : null,
      ...(c.belgeler || []).map((b, i) => `• Kimlik/Evrak ${i + 1}: ${b.url}`),
    ].filter(Boolean)
    window.open('https://wa.me/?text=' + encodeURIComponent(satirlar.join('\n')), '_blank')
  }

  const maasliCalisanlar = useMemo(
    () => calisanlar.filter((c) => Number(c.aylikMaas) > 0),
    [calisanlar]
  )
  const toplamAylikMaas = useMemo(
    () => maasliCalisanlar.reduce((t, c) => t + (Number(c.aylikMaas) || 0), 0),
    [maasliCalisanlar]
  )

  const filtreliCalisanlar = useMemo(() => {
    const kaynak = calisanAltSekme === 'maas' ? maasliCalisanlar : calisanlar
    return kaynak.filter((c) => {
      if (calisanAltSekme === 'sgk' && calisanFiltreDurum !== 'hepsi' && c.durum !== calisanFiltreDurum) return false
      if (calisanFiltreSantiye !== 'hepsi' && c.santiyeId !== calisanFiltreSantiye) return false
      if (calisanArama.trim()) {
        const q = calisanArama.toLocaleLowerCase('tr-TR')
        const metin = `${c.adSoyad} ${c.gorevUnvan || ''} ${c.taseronAd} ${c.santiyeAd} ${c.tcNo} ${c.notMetni}`.toLocaleLowerCase('tr-TR')
        if (!metin.includes(q)) return false
      }
      return true
    })
  }, [calisanlar, maasliCalisanlar, calisanAltSekme, calisanFiltreDurum, calisanFiltreSantiye, calisanArama])

  // =========================================================
  // 2. FATURA İŞLEMLERİ (KESİLECEK / İADE / TAMAMLANAN)
  // =========================================================
  const faturaFormSifirla = (varsayilanTip = faturaAltSekme === 'iade' ? 'iade' : 'kesilecek') => {
    setDuzenlenenFaturaId(null)
    setFForm({
      tip: varsayilanTip,
      firmaAd: '',
      vergiNo: '',
      santiyeId: aktifSantiye?.id || '',
      tutar: '',
      kdvSecimi: 'belirtilmedi',
      tarih: bugun(),
      aciklama: '',
      belgeler: [],
    })
  }

  const faturaKaydet = async (e) => {
    e.preventDefault()
    if (!fForm.firmaAd.trim()) {
      alert('Lütfen fatura kesilecek firma / kişi adını yazın.')
      return
    }
    const mevcut = duzenlenenFaturaId ? faturalar.find((f) => f.id === duzenlenenFaturaId) : null
    const kayit = {
      id: duzenlenenFaturaId || `fat-${Date.now()}`,
      tip: fForm.tip, // 'kesilecek' | 'iade'
      firmaAd: fForm.firmaAd.trim(),
      vergiNo: fForm.vergiNo.trim(),
      santiyeId: fForm.santiyeId || '',
      santiyeAd: fForm.santiyeId ? santiyeAdiBul(fForm.santiyeId) : 'Genel',
      tutar: Number(String(fForm.tutar || '0').replace(',', '.')) || 0,
      kdvSecimi: fForm.kdvSecimi || 'belirtilmedi',
      tarih: fForm.tarih || bugun(),
      aciklama: fForm.aciklama.trim(),
      belgeler: fForm.belgeler || [],
      durum: mevcut?.durum || 'bekliyor',
      ekleyen: mevcut?.ekleyen || profile?.ad_soyad || 'Yönetici',
      olusturmaTarihi: mevcut?.olusturmaTarihi || new Date().toISOString(),
      tamamlayan: mevcut?.tamamlayan || '',
      tamamlanmaTarihi: mevcut?.tamamlanmaTarihi || '',
    }

    const guncel = duzenlenenFaturaId
      ? faturalar.map((f) => (f.id === duzenlenenFaturaId ? kayit : f))
      : [kayit, ...faturalar]

    setFaturalar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_FATURALAR, guncel)
    faturaFormSifirla()
    setFaturaFormAcik(false)
  }

  const faturaDurumDegistir = async (id, yeniDurum) => {
    const guncel = faturalar.map((f) => {
      if (f.id !== id) return f
      return {
        ...f,
        durum: yeniDurum,
        tamamlayan: yeniDurum === 'tamamlandi' ? (profile?.ad_soyad || 'Muhasebe') : '',
        tamamlanmaTarihi: yeniDurum === 'tamamlandi' ? new Date().toISOString() : '',
      }
    })
    setFaturalar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_FATURALAR, guncel)
  }

  const faturaSil = async (kayit) => {
    if (!window.confirm(`"${kayit.firmaAd}" fatura talimatını silmek istiyor musunuz?`)) return
    for (const b of kayit.belgeler || []) {
      if (b?.url) {
        try {
          await moveToSilinenler(b.url, `Muhasebe/FaturaIslemleri/${kayit.santiyeAd || 'Genel'}`)
        } catch (err) {
          console.warn(err)
        }
      }
    }
    const guncel = faturalar.filter((f) => f.id !== kayit.id)
    setFaturalar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_FATURALAR, guncel)
  }

  const faturayaSonradanBelgeEkle = async (kayit, files) => {
    const yuklenenler = await driveYukleCoklu(
      files,
      `Muhasebe/FaturaIslemleri/${kayit.santiyeAd || 'Genel'}`,
      kayit.firmaAd
    )
    if (yuklenenler.length === 0) return
    const guncel = faturalar.map((f) =>
      f.id === kayit.id ? { ...f, belgeler: [...(f.belgeler || []), ...yuklenenler] } : f
    )
    setFaturalar(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_FATURALAR, guncel)
  }

  const kesilecekSayisi = faturalar.filter((f) => f.tip === 'kesilecek' && f.durum !== 'tamamlandi').length
  const iadeSayisi = faturalar.filter((f) => f.tip === 'iade' && f.durum !== 'tamamlandi').length
  const tamamlananFaturaSayisi = faturalar.filter((f) => f.durum === 'tamamlandi').length

  const filtreliFaturalar = useMemo(() => {
    return faturalar.filter((f) => {
      if (faturaAltSekme === 'kesilecek' && !(f.tip === 'kesilecek' && f.durum !== 'tamamlandi')) return false
      if (faturaAltSekme === 'iade' && !(f.tip === 'iade' && f.durum !== 'tamamlandi')) return false
      if (faturaAltSekme === 'tamamlanan' && f.durum !== 'tamamlandi') return false
      if (faturaArama.trim()) {
        const q = faturaArama.toLocaleLowerCase('tr-TR')
        const metin = `${f.firmaAd} ${f.vergiNo} ${f.santiyeAd} ${f.aciklama}`.toLocaleLowerCase('tr-TR')
        if (!metin.includes(q)) return false
      }
      return true
    })
  }, [faturalar, faturaAltSekme, faturaArama])

  // =========================================================
  // 3. FATURA / İRSALİYELER (SAHADAN GELENLER + SİPARİŞ/SEVKİYAT KABUL KÖPRÜSÜ)
  // =========================================================
  const birlesikGelenBelgeler = useMemo(() => {
    const siparisBelgeleri = (siparisler || [])
      .filter((s) => s.teslimAlindi || (s.belgeler && s.belgeler.length > 0))
      .map((s) => ({
        id: s.kaynakSevkiyatId ? `sevk-${s.kaynakSevkiyatId}` : `sip-blg-${s.id}`,
        kaynak: 'sevkiyat',
        belgeTuru: (s.kayitTuru === 'beton' || (s.malzeme || '').toLocaleLowerCase('tr-TR').includes('beton'))
          ? 'Beton İrsaliyesi'
          : 'İrsaliye',
        santiyeId: s.santiyeId || '',
        santiyeAd: s.santiyeAd || santiyeAdiBul(s.santiyeId),
        tedarikci: s.tedarikci || 'Belirtilmemiş',
        malzeme: s.malzeme || 'Malzeme Teslimatı',
        teslimAlan: s.teslimAlan || s.ekleyen || 'Belirtilmemiş',
        tarih: (s.teslimTarihi || s.siparisTarihi || '').slice(0, 10),
        notMetni: [s.teslimNotu, s.teslimEksikVar && s.teslimEksikDetay ? `⚠️ Eksik/Hasar: ${s.teslimEksikDetay}` : '', s.notMetni].filter(Boolean).join(' • '),
        belgeler: (s.belgeler || []).map((b, idx) => ({
          url: b.url,
          ad: b.ad || `İrsaliye / Belge ${idx + 1}`,
        })),
      }))

    const manuelList = (manuelBelgeler || []).map((b) => ({
      ...b,
      kaynak: 'manuel',
    }))

    return [...manuelList, ...siparisBelgeleri].sort((a, b) =>
      String(b.tarih || '').localeCompare(String(a.tarih || ''))
    )
  }, [manuelBelgeler, siparisler, santiyeler])

  const belgeKontrolToggle = async (belgeId) => {
    const mevcut = kontrolHaritasi[belgeId]?.kontrolEdildi
    const guncel = {
      ...kontrolHaritasi,
      [belgeId]: {
        kontrolEdildi: !mevcut,
        tarih: new Date().toISOString(),
        eden: profile?.ad_soyad || 'Muhasebe',
      },
    }
    setKontrolHaritasi(guncel)
    await supabase
      .from('sistem_ayarlari')
      .upsert({ anahtar: KEY_MUHASEBE_BELGE_KONTROL, deger: JSON.stringify(guncel) }, { onConflict: 'anahtar' })
  }

  const manuelBelgeKaydet = async (e) => {
    e.preventDefault()
    if (!bForm.tedarikci.trim() && !bForm.malzeme.trim()) {
      alert('Lütfen en azından tedarikçi veya ürün/malzeme bilgisini yazın.')
      return
    }
    const yeni = {
      id: `blg-${Date.now()}`,
      belgeTuru: bForm.belgeTuru,
      santiyeId: bForm.santiyeId || '',
      santiyeAd: bForm.santiyeId ? santiyeAdiBul(bForm.santiyeId) : 'Genel',
      tedarikci: bForm.tedarikci.trim() || 'Belirtilmemiş',
      malzeme: bForm.malzeme.trim() || 'Sahadan Gelen Belge',
      teslimAlan: bForm.teslimAlan.trim() || profile?.ad_soyad || 'Belirtilmemiş',
      tarih: bForm.tarih || bugun(),
      notMetni: bForm.notMetni.trim(),
      belgeler: bForm.belgeler || [],
      ekleyen: profile?.ad_soyad || 'Yönetici',
      olusturmaTarihi: new Date().toISOString(),
    }
    const guncel = [yeni, ...manuelBelgeler]
    setManuelBelgeler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_BELGELER, guncel)
    setBForm({
      belgeTuru: 'İrsaliye',
      santiyeId: aktifSantiye?.id || '',
      tedarikci: '',
      malzeme: '',
      teslimAlan: profile?.ad_soyad || '',
      tarih: bugun(),
      notMetni: '',
      belgeler: [],
    })
    setBelgeFormAcik(false)
  }

  const manuelBelgeSil = async (kayit) => {
    if (!window.confirm('Bu belge kaydını silmek istiyor musunuz?')) return
    for (const b of kayit.belgeler || []) {
      if (b?.url) {
        try {
          await moveToSilinenler(b.url, `Muhasebe/GelenBelgeler/${kayit.santiyeAd || 'Genel'}`)
        } catch (err) {
          console.warn(err)
        }
      }
    }
    const guncel = manuelBelgeler.filter((x) => x.id !== kayit.id)
    setManuelBelgeler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_BELGELER, guncel)
  }

  const filtreliGelenBelgeler = useMemo(() => {
    return birlesikGelenBelgeler.filter((b) => {
      if (belgeFiltreSantiye !== 'hepsi' && b.santiyeId !== belgeFiltreSantiye) return false
      const kontrol = Boolean(kontrolHaritasi[b.id]?.kontrolEdildi)
      if (belgeFiltreDurum === 'bekliyor' && kontrol) return false
      if (belgeFiltreDurum === 'kontrol_edildi' && !kontrol) return false
      if (belgeArama.trim()) {
        const q = belgeArama.toLocaleLowerCase('tr-TR')
        const metin = `${b.tedarikci} ${b.malzeme} ${b.teslimAlan} ${b.santiyeAd} ${b.belgeTuru} ${b.notMetni}`.toLocaleLowerCase('tr-TR')
        if (!metin.includes(q)) return false
      }
      return true
    })
  }, [birlesikGelenBelgeler, belgeFiltreSantiye, belgeFiltreDurum, belgeArama, kontrolHaritasi])

  // =========================================================
  // 4. MAL SİPARİŞLERİ & SEVKİYAT KABUL İŞLEMLERİ (BİRLEŞİK)
  // =========================================================
  const siparisFormSifirla = (tur = 'malzeme') => {
    setDuzenlenenSiparisId(null)
    setSForm({
      kayitTuru: tur,
      malzeme: '',
      betonSinifi: 'C30',
      betonMiktarM3: '',
      dokumBolgesi: '',
      pompaBilgi: '',
      tedarikci: '',
      santiyeId: aktifSantiye?.id || '',
      neIcin: '',
      siparisTarihi: siparisSeciliTarih || bugun(),
      teslimTarihi: '',
      tutar: '',
      odemeSekli: '',
      notMetni: '',
      siparisVerildi: true,
      teslimAlindi: false,
      muhasebelesti: false,
      teslimAlan: profile?.ad_soyad || '',
      teslimNotu: '',
      teslimEksikVar: false,
      teslimEksikDetay: '',
      belgeler: [],
    })
  }

  const siparisKaydet = async (e) => {
    e.preventDefault()
    const betonMu = sForm.kayitTuru === 'beton'
    const olusanMalzeme = betonMu
      ? [
          'Beton Dökümü',
          sForm.betonSinifi || 'C30',
          sForm.betonMiktarM3 ? `${sForm.betonMiktarM3} m³` : '',
          sForm.dokumBolgesi.trim(),
        ].filter(Boolean).join(' • ')
      : sForm.malzeme.trim()

    if (!olusanMalzeme) {
      alert(betonMu ? 'Lütfen döküm bölgesini yazın.' : 'Sipariş edilen malzeme zorunludur.')
      return
    }
    const mevcutKayit = duzenlenenSiparisId ? siparisler.find((x) => x.id === duzenlenenSiparisId) : null
    const teslimAlindi = Boolean(sForm.teslimAlindi)
    const muhasebelesti = Boolean(sForm.muhasebelesti)
    const kayit = siparisNormalizeEt({
      ...(mevcutKayit || {}),
      id: duzenlenenSiparisId || (betonMu ? `beton-${Date.now()}` : `sip-${Date.now()}`),
      kayitTuru: betonMu ? 'beton' : 'malzeme',
      malzeme: olusanMalzeme,
      betonSinifi: betonMu ? (sForm.betonSinifi || 'C30') : '',
      betonMiktarM3: betonMu ? (parseFloat(String(sForm.betonMiktarM3 || '').replace(',', '.')) || 0) : 0,
      dokumBolgesi: betonMu ? sForm.dokumBolgesi.trim() : '',
      pompaBilgi: betonMu ? sForm.pompaBilgi.trim() : '',
      tedarikci: sForm.tedarikci.trim() || 'Belirtilmedi',
      santiyeId: sForm.santiyeId || '',
      santiyeAd: sForm.santiyeId ? santiyeAdiBul(sForm.santiyeId) : 'Genel',
      neIcin: betonMu ? (sForm.dokumBolgesi.trim() || sForm.neIcin.trim()) : sForm.neIcin.trim(),
      siparisTarihi: sForm.siparisTarihi || bugun(),
      teslimTarihi: sForm.teslimTarihi || (teslimAlindi ? bugun() : ''),
      tutar: parseFloat(String(sForm.tutar || '0').replace(/\./g, '').replace(',', '.')) || 0,
      odemeSekli: sForm.odemeSekli.trim(),
      notMetni: sForm.notMetni.trim(),
      siparisVerildi: Boolean(sForm.siparisVerildi),
      teslimAlindi,
      muhasebelesti,
      teslimAlan: teslimAlindi ? (sForm.teslimAlan.trim() || profile?.ad_soyad || 'Kullanıcı') : '',
      teslimNotu: teslimAlindi ? sForm.teslimNotu.trim() : '',
      teslimEksikVar: teslimAlindi && Boolean(sForm.teslimEksikVar),
      teslimEksikDetay: teslimAlindi && sForm.teslimEksikVar ? sForm.teslimEksikDetay.trim() : '',
      belgeler: sForm.belgeler || [],
      ekleyen: mevcutKayit?.ekleyen || profile?.ad_soyad || 'Yönetici',
      olusturmaTarihi: mevcutKayit?.olusturmaTarihi || new Date().toISOString(),
    })
    const guncel = duzenlenenSiparisId
      ? siparisler.map((x) => (x.id === duzenlenenSiparisId ? kayit : x))
      : [kayit, ...siparisler]
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
    siparisFormSifirla()
    setSiparisFormAcik(false)
  }

  const siparisCheckboxDegistir = async (id, alan, deger) => {
    const guncel = siparisler.map((s) => {
      if (s.id !== id) return s
      const guncellenen = {
        ...s,
        [alan]: deger,
        guncellemeTarihi: new Date().toISOString(),
        guncelleyen: profile?.ad_soyad || 'Kullanıcı',
      }
      if (alan === 'teslimAlindi' && deger) {
        if (!guncellenen.teslimAlan) guncellenen.teslimAlan = profile?.ad_soyad || 'Kullanıcı'
        if (!guncellenen.teslimTarihi) guncellenen.teslimTarihi = bugun()
      }
      if (alan === 'teslimAlindi' && !deger) {
        guncellenen.teslimEksikVar = false
        guncellenen.teslimEksikDetay = ''
      }
      if (alan === 'teslimEksikVar' && !deger) {
        guncellenen.teslimEksikDetay = ''
      }
      return siparisNormalizeEt(guncellenen)
    })
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
  }

  const siparisEksikDetayGuncelle = async (id, detay) => {
    const guncel = siparisler.map((s) => (s.id === id ? { ...s, teslimEksikDetay: detay } : s))
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
  }

  const sipariseSonradanBelgeEkle = async (kayit, files) => {
    const klasor = kayit.kayitTuru === 'beton'
      ? `BetonDokumu/${kayit.santiyeAd || 'Genel'}`
      : `Muhasebe/MalSiparisleri/${kayit.santiyeAd || 'Genel'}`
    const yuklenenler = await driveYukleCoklu(files, klasor, kayit.tedarikci || kayit.malzeme || 'Siparis')
    if (yuklenenler.length === 0) return
    const guncel = siparisler.map((x) =>
      x.id === kayit.id ? { ...x, belgeler: [...(x.belgeler || []), ...yuklenenler] } : x
    )
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
  }

  const siparisTekilBelgeSil = async (kayit, belgeIndex) => {
    if (!window.confirm('Bu görseli / belgeyi silmek istiyor musunuz?')) return
    const silinecek = (kayit.belgeler || [])[belgeIndex]
    const klasor = kayit.kayitTuru === 'beton'
      ? `BetonDokumu/${kayit.santiyeAd || 'Genel'}`
      : `Muhasebe/MalSiparisleri/${kayit.santiyeAd || 'Genel'}`
    if (silinecek?.url) {
      try { await moveToSilinenler(silinecek.url, klasor) } catch (err) { console.warn(err) }
    }
    const guncel = siparisler.map((x) =>
      x.id === kayit.id ? { ...x, belgeler: (x.belgeler || []).filter((_, i) => i !== belgeIndex) } : x
    )
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
  }

  const siparisSil = async (kayit) => {
    if (!window.confirm(`"${kayit.malzeme}" kaydını silmek istiyor musunuz?`)) return
    const klasor = kayit.kayitTuru === 'beton'
      ? `BetonDokumu/${kayit.santiyeAd || 'Genel'}`
      : `Muhasebe/MalSiparisleri/${kayit.santiyeAd || 'Genel'}`
    for (const b of kayit.belgeler || []) {
      if (b?.url) {
        try {
          await moveToSilinenler(b.url, klasor)
        } catch (err) {
          console.warn(err)
        }
      }
    }
    const guncel = siparisler.filter((x) => x.id !== kayit.id)
    setSiparisler(guncel)
    await operasyonVerisiKaydet(KEY_MUHASEBE_SIPARISLER, guncel)
  }

  const siparisPaylas = (s) => {
    const durumlar = [
      s.siparisVerildi ? '☑️ Sipariş Verildi' : null,
      s.teslimAlindi ? (s.teslimEksikVar ? '⚠️ Eksik/Hasarlı Teslim Alındı' : '☑️ Teslim Alındı') : null,
      s.muhasebelesti ? '✅ Muhasebeleşti' : null,
    ].filter(Boolean).join(' • ')
    const satirlar = [
      s.kayitTuru === 'beton' ? '🏗️ *BETON DÖKÜMÜ / SİPARİŞ BİLDİRİMİ*' : '📦 *MAL SİPARİŞ & SEVKİYAT BİLDİRİMİ*',
      `• Kayıt: ${s.malzeme}`,
      `• ${s.kayitTuru === 'beton' ? 'Beton Santrali' : 'Tedarikçi'}: ${s.tedarikci}`,
      `• Şantiye: ${s.santiyeAd || 'Genel'}`,
      s.neIcin ? `• Ne İçin / Bölge: ${s.neIcin}` : null,
      s.pompaBilgi ? `• Pompa / Mikser: ${s.pompaBilgi}` : null,
      `• Sipariş Tarihi: ${tarihTR(s.siparisTarihi)}`,
      s.teslimTarihi ? `• Teslim Tarihi: ${tarihTR(s.teslimTarihi)}` : null,
      s.teslimAlan ? `• Teslim Alan: ${s.teslimAlan}` : null,
      Number(s.tutar) > 0 ? `• Tutar: ${paraFormatla(s.tutar)} ₺` : null,
      s.odemeSekli ? `• Ödeme Şekli: ${s.odemeSekli}` : null,
      durumlar ? `• Durum: ${durumlar}` : null,
      s.teslimEksikVar && s.teslimEksikDetay ? `• ⚠️ Eksik / Hasar: ${s.teslimEksikDetay}` : null,
      s.teslimNotu ? `• Kabul Notu: ${s.teslimNotu}` : null,
      s.notMetni ? `• Not: ${s.notMetni}` : null,
      ...(s.belgeler || []).map((b, i) => `• Belge ${i + 1}: ${b.url}`),
    ].filter(Boolean)
    window.open('https://wa.me/?text=' + encodeURIComponent(satirlar.join('\n')), '_blank')
  }

  const siparisMatrisGunleri = useMemo(() => {
    const gunler = []
    const ayinIlkGunu = new Date(siparisMatrisYil, siparisMatrisAy, 1)
    const ayinSonGunu = new Date(siparisMatrisYil, siparisMatrisAy + 1, 0)
    const toplamGun = ayinSonGunu.getDate()
    let ilkIndeks = ayinIlkGunu.getDay() - 1
    if (ilkIndeks === -1) ilkIndeks = 6
    for (let i = 0; i < ilkIndeks; i += 1) gunler.push({ bosluk: true, id: `sb-${i}` })
    for (let g = 1; g <= toplamGun; g += 1) {
      const tarihKey = `${siparisMatrisYil}-${String(siparisMatrisAy + 1).padStart(2, '0')}-${String(g).padStart(2, '0')}`
      const gunKayitlari = siparisler.filter((s) => {
        if (siparisFiltreSantiye !== 'hepsi' && s.santiyeId !== siparisFiltreSantiye) return false
        return s.siparisTarihi === tarihKey || s.teslimTarihi === tarihKey
      })
      gunler.push({ bosluk: false, gunNo: g, tarihKey, adet: gunKayitlari.length, betonVar: gunKayitlari.some((x) => x.kayitTuru === 'beton') })
    }
    return gunler
  }, [siparisMatrisYil, siparisMatrisAy, siparisler, siparisFiltreSantiye])

  const filtreliSiparisler = useMemo(() => {
    return siparisler.filter((s) => {
      if (siparisFiltreDurum === 'bekliyor' && (s.teslimAlindi || s.muhasebelesti)) return false
      if (siparisFiltreDurum === 'teslim_alindi' && !s.teslimAlindi) return false
      if (siparisFiltreDurum === 'eksik' && !s.teslimEksikVar) return false
      if (siparisFiltreDurum === 'beton' && s.kayitTuru !== 'beton') return false
      if (siparisFiltreDurum === 'muhasebelesti' && !s.muhasebelesti) return false
      if (siparisFiltreSantiye !== 'hepsi' && s.santiyeId !== siparisFiltreSantiye) return false
      if (siparisSeciliTarih && s.siparisTarihi !== siparisSeciliTarih && s.teslimTarihi !== siparisSeciliTarih) return false
      if (siparisArama.trim()) {
        const q = siparisArama.toLocaleLowerCase('tr-TR')
        const metin = `${s.malzeme} ${s.tedarikci} ${s.santiyeAd} ${s.neIcin} ${s.odemeSekli} ${s.notMetni} ${s.teslimAlan} ${s.teslimNotu} ${s.pompaBilgi}`.toLocaleLowerCase('tr-TR')
        if (!metin.includes(q)) return false
      }
      return true
    })
  }, [siparisler, siparisFiltreDurum, siparisFiltreSantiye, siparisSeciliTarih, siparisArama])

  const bekleyenCalisanSayisi = calisanlar.filter((c) => c.durum !== 'tamamlandi').length
  const bekleyenFaturaToplam = kesilecekSayisi + iadeSayisi
  const bekleyenSiparisSayisi = siparisler.filter((s) => !s.muhasebelesti).length

  return (
    <div className="sayfa" style={{ maxWidth: 1120, margin: '0 auto', paddingBottom: 96 }}>
      {/* ÜST BAŞLIK */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#0F172A' }}>
            🧾 Muhasebe Merkezi
          </h2>
          <p style={{ margin: '2px 0 0', fontSize: 12.5, color: '#64748B' }}>
            SGK çalışan bildirimleri, kesilecek/iade fatura talimatları, gelen irsaliyeler ve verilen mal siparişleri
          </p>
        </div>
      </div>

      {/* ANA 4 SEKME */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: 8,
        marginBottom: 16,
      }}>
        <button
          type="button"
          onClick={() => sekmeDegistir('calisanlar')}
          style={{
            padding: '11px 10px',
            borderRadius: 12,
            border: aktifSekme === 'calisanlar' ? '1.5px solid #0F766E' : '1px solid #E2E8F0',
            background: aktifSekme === 'calisanlar' ? '#F0FDFA' : '#FFFFFF',
            color: aktifSekme === 'calisanlar' ? '#0F766E' : '#475569',
            fontWeight: 800,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            boxShadow: aktifSekme === 'calisanlar' ? '0 2px 8px rgba(15,118,110,0.12)' : 'none',
          }}
        >
          <span>👷</span>
          <span>Çalışanlar</span>
          {bekleyenCalisanSayisi > 0 && (
            <span style={{ fontSize: 11, background: '#0F766E', color: '#fff', borderRadius: 999, padding: '1px 7px' }}>
              {bekleyenCalisanSayisi}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => sekmeDegistir('fatura')}
          style={{
            padding: '11px 10px',
            borderRadius: 12,
            border: aktifSekme === 'fatura' ? '1.5px solid #1D4ED8' : '1px solid #E2E8F0',
            background: aktifSekme === 'fatura' ? '#EFF6FF' : '#FFFFFF',
            color: aktifSekme === 'fatura' ? '#1D4ED8' : '#475569',
            fontWeight: 800,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            boxShadow: aktifSekme === 'fatura' ? '0 2px 8px rgba(29,78,216,0.12)' : 'none',
          }}
        >
          <span>🧾</span>
          <span>Fatura İşlemleri</span>
          {bekleyenFaturaToplam > 0 && (
            <span style={{ fontSize: 11, background: '#1D4ED8', color: '#fff', borderRadius: 999, padding: '1px 7px' }}>
              {bekleyenFaturaToplam}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => sekmeDegistir('irsaliye')}
          style={{
            padding: '11px 10px',
            borderRadius: 12,
            border: aktifSekme === 'irsaliye' ? '1.5px solid #B45309' : '1px solid #E2E8F0',
            background: aktifSekme === 'irsaliye' ? '#FFFBEB' : '#FFFFFF',
            color: aktifSekme === 'irsaliye' ? '#B45309' : '#475569',
            fontWeight: 800,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            boxShadow: aktifSekme === 'irsaliye' ? '0 2px 8px rgba(180,83,9,0.12)' : 'none',
          }}
        >
          <span>📄</span>
          <span>Fatura / İrsaliyeler</span>
          <span style={{ fontSize: 11, background: '#FEF3C7', color: '#92400E', borderRadius: 999, padding: '1px 7px' }}>
            {birlesikGelenBelgeler.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => sekmeDegistir('siparis')}
          style={{
            padding: '11px 10px',
            borderRadius: 12,
            border: aktifSekme === 'siparis' ? '1.5px solid #7C3AED' : '1px solid #E2E8F0',
            background: aktifSekme === 'siparis' ? '#F5F3FF' : '#FFFFFF',
            color: aktifSekme === 'siparis' ? '#6D28D9' : '#475569',
            fontWeight: 800,
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            boxShadow: aktifSekme === 'siparis' ? '0 2px 8px rgba(124,58,237,0.12)' : 'none',
          }}
        >
          <span>📦</span>
          <span>Sipariş &amp; Sevkiyat</span>
          {bekleyenSiparisSayisi > 0 && (
            <span style={{ fontSize: 11, background: '#7C3AED', color: '#fff', borderRadius: 999, padding: '1px 7px' }}>
              {bekleyenSiparisSayisi}
            </span>
          )}
        </button>
      </div>

      {yukleniyor ? (
        <p className="bos-mesaj">Muhasebe verileri yükleniyor...</p>
      ) : (
        <>
          {/* ========================================================= */}
          {/* SEKME 1: ÇALIŞANLAR (SGK GİRİŞ / ÇIKIŞ)                   */}
          {/* ========================================================= */}
          {aktifSekme === 'calisanlar' && (
            <div>
              {/* Alt Sekmeler: SGK Bildirimleri & Aylık Maaşlar */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <button
                  type="button"
                  onClick={() => setCalisanAltSekme('sgk')}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 10,
                    border: calisanAltSekme === 'sgk' ? '1.5px solid #0F766E' : '1px solid #CBD5E1',
                    background: calisanAltSekme === 'sgk' ? '#0F766E' : '#FFFFFF',
                    color: calisanAltSekme === 'sgk' ? '#FFFFFF' : '#334155',
                    fontSize: 12.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  👷 SGK Giriş / Çıkış ({calisanlar.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCalisanAltSekme('maas')}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 10,
                    border: calisanAltSekme === 'maas' ? '1.5px solid #059669' : '1px solid #CBD5E1',
                    background: calisanAltSekme === 'maas' ? '#059669' : '#FFFFFF',
                    color: calisanAltSekme === 'maas' ? '#FFFFFF' : '#334155',
                    fontSize: 12.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}
                >
                  💵 Aylık Maaşlar ({maasliCalisanlar.length})
                </button>
              </div>

              {calisanAltSekme === 'maas' && (
                <div style={{
                  background: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  borderRadius: 12,
                  padding: '10px 14px',
                  marginBottom: 12,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 8,
                }}>
                  <span style={{ fontSize: 12.5, color: '#065F46', fontWeight: 700 }}>
                    💵 Aylık Maaşlı Personel: <strong>{maasliCalisanlar.length} kişi</strong>
                  </span>
                  <span style={{ fontSize: 14, color: '#047857', fontWeight: 900 }}>
                    Aylık Toplam Maaş: {paraFormatla(toplamAylikMaas)} ₺
                  </span>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                {calisanAltSekme === 'sgk' ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {[
                      { id: 'hepsi', ad: `Tümü (${calisanlar.length})` },
                      { id: 'bekliyor', ad: `⏳ Bekleyen (${bekleyenCalisanSayisi})` },
                      { id: 'tamamlandi', ad: `✅ Tamamlanan (${calisanlar.length - bekleyenCalisanSayisi})` },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setCalisanFiltreDurum(f.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: 999,
                          border: calisanFiltreDurum === f.id ? '1.5px solid #0F766E' : '1px solid #CBD5E1',
                          background: calisanFiltreDurum === f.id ? '#0F766E' : '#FFFFFF',
                          color: calisanFiltreDurum === f.id ? '#FFFFFF' : '#334155',
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {f.ad}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>
                    Asistandan girilen aylık maaşlı bekçi/personeller otomatik olarak buraya ve Planlanan Ödemelere kaydedilir.
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (calisanFormAcik) {
                      setCalisanFormAcik(false)
                      calisanFormSifirla()
                    } else {
                      calisanFormSifirla()
                      setCalisanFormAcik(true)
                    }
                  }}
                  style={{
                    padding: '9px 15px',
                    borderRadius: 10,
                    border: 'none',
                    background: calisanAltSekme === 'maas' ? '#059669' : '#0F766E',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {calisanFormAcik ? '✕ Formu Kapat' : calisanAltSekme === 'maas' ? '+ Maaşlı Çalışan Ekle' : '+ Çalışan / SGK Bildirimi Ekle'}
                </button>
              </div>

              {calisanFormAcik && (
                <form onSubmit={calisanKaydet} style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 14, padding: 16, marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                    {duzenlenenCalisanId ? '✏️ Çalışan Kaydını Düzenle' : '👷 Yeni Çalışan / SGK Giriş-Çıkış Bildirimi'}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>İşlem Türü</label>
                      <select value={cForm.islemTuru} onChange={(e) => setCForm({ ...cForm, islemTuru: e.target.value })} style={{ width: '100%' }}>
                        <option value="giris">🟢 SGK Giriş Başlat</option>
                        <option value="cikis">🔴 SGK Çıkış Yap</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Ad Soyad *</label>
                      <input type="text" placeholder="Örn: Ahmet Yılmaz" value={cForm.adSoyad} onChange={(e) => setCForm({ ...cForm, adSoyad: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} required />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Görev / Pozisyon</label>
                      <input type="text" placeholder="Örn: Bekçi, Şantiye Şefi, Usta..." value={cForm.gorevUnvan} onChange={(e) => setCForm({ ...cForm, gorevUnvan: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>T.C. Kimlik No (Opsiyonel)</label>
                      <input type="text" placeholder="11 haneli T.C." value={cForm.tcNo} onChange={(e) => setCForm({ ...cForm, tcNo: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Telefon (Opsiyonel)</label>
                      <input type="tel" placeholder="05xx..." value={cForm.telefon} onChange={(e) => setCForm({ ...cForm, telefon: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Bağlı Olduğu Taşeron</label>
                      <input
                        type="text"
                        list="muhasebe-taseron-listesi"
                        placeholder="Taşeron seçin veya yazın"
                        value={cForm.taseronAd}
                        onChange={(e) => setCForm({ ...cForm, taseronAd: e.target.value })}
                        style={{ width: '100%', boxSizing: 'border-box' }}
                      />
                      <datalist id="muhasebe-taseron-listesi">
                        {taseronlar.map((t) => (
                          <option key={t.id} value={t.firma || t.ad} />
                        ))}
                      </datalist>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Şantiye</label>
                      <select value={cForm.santiyeId} onChange={(e) => setCForm({ ...cForm, santiyeId: e.target.value })} style={{ width: '100%' }}>
                        <option value="">Genel / Tüm Şantiyeler</option>
                        {santiyeler.map((s) => (
                          <option key={s.id} value={s.id}>{s.ad}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>SGK Giriş Tarihi</label>
                      <input type="date" value={cForm.girisTarihi} onChange={(e) => setCForm({ ...cForm, girisTarihi: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>SGK Çıkış Tarihi</label>
                      <input type="date" value={cForm.cikisTarihi} onChange={(e) => setCForm({ ...cForm, cikisTarihi: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Gösterilecek Gün Sayısı</label>
                      <input type="number" min="0" max="31" placeholder="Örn: 15 veya 30" value={cForm.gosterilecekGun} onChange={(e) => setCForm({ ...cForm, gosterilecekGun: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#047857', display: 'block', marginBottom: 4 }}>💵 Aylık Maaş (₺)</label>
                      <input type="text" inputMode="decimal" placeholder="Örn: 25000" value={cForm.aylikMaas} onChange={(e) => setCForm({ ...cForm, aylikMaas: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#047857', display: 'block', marginBottom: 4 }}>📅 Maaş Ödeme Günü (Ayın)</label>
                      <input type="number" min="1" max="31" placeholder="Örn: 10" value={cForm.maasGunu} onChange={(e) => setCForm({ ...cForm, maasGunu: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Not / Açıklama</label>
                    <input type="text" placeholder="Örn: Kimlik ön-arka eklendi, ay sonu çıkışı yapılacak..." value={cForm.notMetni} onChange={(e) => setCForm({ ...cForm, notMetni: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label style={{ padding: '8px 13px', borderRadius: 9, border: '1px dashed #0F766E', background: '#F0FDFA', color: '#0F766E', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      {belgeYukleniyor ? '⏳ Drive\'a yükleniyor...' : '🪪 Kimlik / Evrak Fotoğrafı Ekle (Drive)'}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        multiple
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const yuklenen = await driveYukleCoklu(
                            e.target.files,
                            `Muhasebe/Calisanlar/${cForm.adSoyad.trim() || 'Genel'}`,
                            cForm.adSoyad.trim() || 'Calisan'
                          )
                          if (yuklenen.length > 0) {
                            setCForm((p) => ({ ...p, belgeler: [...(p.belgeler || []), ...yuklenen] }))
                          }
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {(cForm.belgeler || []).length > 0 && (
                      <span style={{ fontSize: 12, color: '#047857', fontWeight: 700 }}>
                        ✅ {cForm.belgeler.length} belge Drive'a eklendi
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" onClick={() => { setCalisanFormAcik(false); calisanFormSifirla() }} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>
                      Vazgeç
                    </button>
                    <button type="submit" disabled={belgeYukleniyor} style={{ padding: '8px 18px', borderRadius: 9, border: 'none', background: '#0F766E', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>
                      {duzenlenenCalisanId ? 'Güncelle' : 'Kaydet'}
                    </button>
                  </div>
                </form>
              )}

              {/* Arama & Şantiye Filtresi */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <input
                  type="text"
                  placeholder="Çalışan adı, taşeron veya T.C. ara..."
                  value={calisanArama}
                  onChange={(e) => setCalisanArama(e.target.value)}
                  style={{ flex: 2, minWidth: 200 }}
                />
                <select value={calisanFiltreSantiye} onChange={(e) => setCalisanFiltreSantiye(e.target.value)} style={{ flex: 1, minWidth: 160 }}>
                  <option value="hepsi">🏗️ Tüm Şantiyeler</option>
                  {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                </select>
              </div>

              {/* Çalışan Kart Listesi */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filtreliCalisanlar.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 36, background: '#FFFFFF', borderRadius: 14, border: '1px dashed #CBD5E1', color: '#64748B', fontSize: 13 }}>
                    Henüz çalışan / SGK bildirimi bulunmuyor.
                  </div>
                ) : filtreliCalisanlar.map((c) => {
                  const turStil = c.islemTuru === 'cikis'
                    ? { etiket: '🔴 SGK ÇIKIŞ', bg: '#FEF2F2', color: '#B91C1C', border: '#FECACA' }
                    : { etiket: '🟢 SGK GİRİŞ', bg: '#ECFDF5', color: '#047857', border: '#A7F3D0' }
                  return (
                    <div key={c.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderLeft: `4px solid ${turStil.color}`, borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 7, background: turStil.bg, color: turStil.color, border: `1px solid ${turStil.border}` }}>
                            {turStil.etiket}
                          </span>
                          <strong style={{ fontSize: 15, color: '#0F172A' }}>{c.adSoyad}</strong>
                          {c.gorevUnvan && (
                            <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 7, background: '#FEF3C7', color: '#92400E' }}>
                              🪪 {c.gorevUnvan}
                            </span>
                          )}
                          {Number(c.aylikMaas) > 0 && (
                            <span style={{ fontSize: 11.5, fontWeight: 800, padding: '2px 8px', borderRadius: 7, background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0' }}>
                              💵 {paraFormatla(c.aylikMaas)} ₺/ay{c.maasGunu ? ` (Ayın ${c.maasGunu}'u)` : ''}
                            </span>
                          )}
                          {c.taseronAd && (
                            <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 7, background: '#F1F5F9', color: '#334155' }}>
                              🏢 {c.taseronAd}
                            </span>
                          )}
                          <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 7, background: '#E6F9F0', color: '#0F6E56' }}>
                            🏗️ {c.santiyeAd || 'Genel'}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => calisanDurumToggle(c.id)}
                          style={{
                            padding: '5px 12px',
                            borderRadius: 9,
                            border: c.durum === 'tamamlandi' ? '1.5px solid #047857' : '1.5px solid #F59E0B',
                            background: c.durum === 'tamamlandi' ? '#059669' : '#FFFBEB',
                            color: c.durum === 'tamamlandi' ? '#FFFFFF' : '#B45309',
                            fontSize: 12,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {c.durum === 'tamamlandi' ? '✅ SGK İşlendi' : '⏳ Muhasebe Bekliyor'}
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12.5, color: '#475569' }}>
                        {c.girisTarihi && <span>📅 Giriş: <strong>{tarihTR(c.girisTarihi)}</strong></span>}
                        {c.cikisTarihi && <span>📅 Çıkış: <strong>{tarihTR(c.cikisTarihi)}</strong></span>}
                        {c.gosterilecekGun && <span>🗓️ Gösterilecek Gün: <strong>{c.gosterilecekGun} gün</strong></span>}
                        {c.tcNo && <span>🪪 T.C.: <strong>{c.tcNo}</strong></span>}
                        {c.telefon && <span>📞 {c.telefon}</span>}
                      </div>

                      {c.notMetni && (
                        <div style={{ fontSize: 12.5, color: '#475569', background: '#FFFDF7', border: '1px solid #F1EFE8', padding: '6px 10px', borderRadius: 8 }}>
                          📝 {c.notMetni}
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {(c.belgeler || []).map((b, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setOnizlemeUrl(b.url)}
                              style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #BAE6FD', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                            >
                              🪪 Kimlik / Evrak {idx + 1}
                            </button>
                          ))}
                        </div>

                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" onClick={() => calisanPaylas(c)} style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #BBF7D0', background: '#F0FDF4', color: '#15803D', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
                            📤 Paylaş
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDuzenlenenCalisanId(c.id)
                              setCForm({
                                adSoyad: c.adSoyad || '',
                                gorevUnvan: c.gorevUnvan || '',
                                tcNo: c.tcNo || '',
                                telefon: c.telefon || '',
                                taseronAd: c.taseronAd || '',
                                santiyeId: c.santiyeId || '',
                                islemTuru: c.islemTuru === 'cikis' ? 'cikis' : 'giris',
                                girisTarihi: c.girisTarihi || '',
                                cikisTarihi: c.cikisTarihi || '',
                                gosterilecekGun: c.gosterilecekGun || '',
                                aylikMaas: c.aylikMaas ? String(c.aylikMaas) : '',
                                maasGunu: c.maasGunu ? String(c.maasGunu) : '',
                                notMetni: c.notMetni || '',
                                belgeler: c.belgeler || [],
                              })
                              setCalisanFormAcik(true)
                            }}
                            style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: 12, cursor: 'pointer' }}
                            title="Düzenle"
                          >
                            ✏️
                          </button>
                          <button type="button" onClick={() => calisanSil(c)} style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #FECDD3', background: '#FFF1F2', color: '#E11D48', fontSize: 12, cursor: 'pointer' }} title="Sil">
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SEKME 2: FATURA İŞLEMLERİ (KESİLECEK / İADE / TAMAMLANAN) */}
          {/* ========================================================= */}
          {aktifSekme === 'fatura' && (
            <div>
              <div style={{
                background: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: 12,
                padding: '10px 14px',
                marginBottom: 12,
                fontSize: 12.5,
                color: '#1E3A8A',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                lineHeight: 1.45,
              }}>
                <span style={{ fontSize: 16 }}>ℹ️</span>
                <div>
                  <strong>Daire Satış &amp; İade Faturası Bilgilendirme Modülü:</strong>{' '}
                  Bu sayfa, <strong>daire satış faturaları</strong> veya <strong>iade faturalarının</strong> kesimi için muhasebeye bilgi ve talimat iletme amaçlı kullanılır.
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => setFaturaAltSekme('kesilecek')}
                    style={{
                      padding: '7px 13px',
                      borderRadius: 10,
                      border: faturaAltSekme === 'kesilecek' ? '1.5px solid #1D4ED8' : '1px solid #CBD5E1',
                      background: faturaAltSekme === 'kesilecek' ? '#1D4ED8' : '#FFFFFF',
                      color: faturaAltSekme === 'kesilecek' ? '#FFFFFF' : '#334155',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    📤 Kesilecek Faturalar ({kesilecekSayisi})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaturaAltSekme('iade')}
                    style={{
                      padding: '7px 13px',
                      borderRadius: 10,
                      border: faturaAltSekme === 'iade' ? '1.5px solid #D97706' : '1px solid #CBD5E1',
                      background: faturaAltSekme === 'iade' ? '#D97706' : '#FFFFFF',
                      color: faturaAltSekme === 'iade' ? '#FFFFFF' : '#334155',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ↩️ İade Faturaları ({iadeSayisi})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFaturaAltSekme('tamamlanan')}
                    style={{
                      padding: '7px 13px',
                      borderRadius: 10,
                      border: faturaAltSekme === 'tamamlanan' ? '1.5px solid #059669' : '1px solid #CBD5E1',
                      background: faturaAltSekme === 'tamamlanan' ? '#059669' : '#FFFFFF',
                      color: faturaAltSekme === 'tamamlanan' ? '#FFFFFF' : '#334155',
                      fontSize: 12.5,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    ✅ Tamamlanan İşlemler ({tamamlananFaturaSayisi})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (faturaFormAcik) {
                      setFaturaFormAcik(false)
                      faturaFormSifirla()
                    } else {
                      faturaFormSifirla(faturaAltSekme === 'iade' ? 'iade' : 'kesilecek')
                      setFaturaFormAcik(true)
                    }
                  }}
                  style={{
                    padding: '9px 15px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#1D4ED8',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {faturaFormAcik ? '✕ Formu Kapat' : '+ Fatura Talimatı Ekle'}
                </button>
              </div>

              {faturaFormAcik && (
                <form onSubmit={faturaKaydet} style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 14, padding: 16, marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                    {duzenlenenFaturaId ? '✏️ Fatura Talimatını Düzenle' : '🧾 Muhasebeye Yeni Fatura Talimatı'}
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Fatura Türü</label>
                      <select value={fForm.tip} onChange={(e) => setFForm({ ...fForm, tip: e.target.value })} style={{ width: '100%' }}>
                        <option value="kesilecek">📤 Daire Satış / Kesilecek Fatura</option>
                        <option value="iade">↩️ İade Faturası</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Alıcı Firma / Kişi *</label>
                      <input type="text" list="muhasebe-fatura-cari" placeholder="Firma veya kişi adı" value={fForm.firmaAd} onChange={(e) => setFForm({ ...fForm, firmaAd: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} required />
                      <datalist id="muhasebe-fatura-cari">
                        {taseronlar.map((t) => <option key={t.id} value={t.firma || t.ad} />)}
                      </datalist>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Vergi No / T.C. (Opsiyonel)</label>
                      <input type="text" placeholder="VKN veya T.C." value={fForm.vergiNo} onChange={(e) => setFForm({ ...fForm, vergiNo: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Şantiye</label>
                      <select value={fForm.santiyeId} onChange={(e) => setFForm({ ...fForm, santiyeId: e.target.value })} style={{ width: '100%' }}>
                        <option value="">Genel</option>
                        {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Tutar (₺)</label>
                      <input type="number" step="0.01" placeholder="0,00" value={fForm.tutar} onChange={(e) => setFForm({ ...fForm, tutar: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>KDV Seçimi</label>
                      <select value={fForm.kdvSecimi} onChange={(e) => setFForm({ ...fForm, kdvSecimi: e.target.value })} style={{ width: '100%' }}>
                        {FATURA_KDV_SECENEKLERI.map((opt) => (
                          <option key={opt.deger} value={opt.deger}>{opt.etiket}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Tarih</label>
                      <input type="date" value={fForm.tarih} onChange={(e) => setFForm({ ...fForm, tarih: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Fatura Kalemleri / Muhasebeye Not</label>
                    <textarea rows={2} placeholder="Faturaya yazılacak açıklama, kalemler, iade nedeni vb." value={fForm.aciklama} onChange={(e) => setFForm({ ...fForm, aciklama: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label style={{ padding: '8px 13px', borderRadius: 9, border: '1px dashed #1D4ED8', background: '#EFF6FF', color: '#1D4ED8', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      {belgeYukleniyor ? '⏳ Drive\'a yükleniyor...' : '📎 Ek Belge / Fotoğraf Ekle (Drive)'}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        multiple
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const yuklenen = await driveYukleCoklu(
                            e.target.files,
                            `Muhasebe/FaturaIslemleri/${fForm.santiyeId ? santiyeAdiBul(fForm.santiyeId) : 'Genel'}`,
                            fForm.firmaAd.trim() || 'Fatura'
                          )
                          if (yuklenen.length > 0) {
                            setFForm((p) => ({ ...p, belgeler: [...(p.belgeler || []), ...yuklenen] }))
                          }
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {(fForm.belgeler || []).length > 0 && (
                      <span style={{ fontSize: 12, color: '#047857', fontWeight: 700 }}>
                        ✅ {fForm.belgeler.length} belge eklendi
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" onClick={() => { setFaturaFormAcik(false); faturaFormSifirla() }} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>
                      Vazgeç
                    </button>
                    <button type="submit" disabled={belgeYukleniyor} style={{ padding: '8px 18px', borderRadius: 9, border: 'none', background: '#1D4ED8', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>
                      {duzenlenenFaturaId ? 'Güncelle' : 'Muhasebeye Gönder'}
                    </button>
                  </div>
                </form>
              )}

              <div style={{ marginBottom: 12 }}>
                <input
                  type="text"
                  placeholder="Firma, vergi no, şantiye veya açıklama ara..."
                  value={faturaArama}
                  onChange={(e) => setFaturaArama(e.target.value)}
                  style={{ width: '100%', boxSizing: 'border-box' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filtreliFaturalar.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 36, background: '#FFFFFF', borderRadius: 14, border: '1px dashed #CBD5E1', color: '#64748B', fontSize: 13 }}>
                    Bu sekmede fatura kaydı bulunmuyor.
                  </div>
                ) : filtreliFaturalar.map((f) => (
                  <div key={f.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderLeft: `4px solid ${f.durum === 'tamamlandi' ? '#059669' : f.tip === 'iade' ? '#D97706' : '#1D4ED8'}`, borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: 7,
                          background: f.tip === 'iade' ? '#FEF3C7' : '#EFF6FF',
                          color: f.tip === 'iade' ? '#B45309' : '#1D4ED8',
                        }}>
                          {f.tip === 'iade' ? '↩️ İADE FATURASI' : '📤 KESİLECEK FATURA'}
                        </span>
                        <strong style={{ fontSize: 15, color: '#0F172A' }}>{f.firmaAd}</strong>
                        <span style={{ fontSize: 11.5, fontWeight: 700, padding: '2px 8px', borderRadius: 7, background: '#E6F9F0', color: '#0F6E56' }}>
                          🏗️ {f.santiyeAd || 'Genel'}
                        </span>
                      </div>

                      <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
                        {paraFormatla(f.tutar)} ₺ <span style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>({faturaKdvEtiketi(f)})</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: '#64748B' }}>
                      <span>📅 Tarih: <strong>{tarihTR(f.tarih)}</strong></span>
                      {f.vergiNo && <span>🏛️ VKN/TC: <strong>{f.vergiNo}</strong></span>}
                      <span>✍️ Talep Eden: {f.ekleyen}</span>
                      {f.durum === 'tamamlandi' && f.tamamlayan && (
                        <span style={{ color: '#047857', fontWeight: 700 }}>
                          ✅ Tamamlayan: {f.tamamlayan} ({tarihTR(f.tamamlanmaTarihi)})
                        </span>
                      )}
                    </div>

                    {f.aciklama && (
                      <div style={{ fontSize: 12.5, color: '#334155', background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '7px 10px', borderRadius: 8 }}>
                        📝 {f.aciklama}
                      </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        {f.durum !== 'tamamlandi' ? (
                          <button
                            type="button"
                            onClick={() => faturaDurumDegistir(f.id, 'tamamlandi')}
                            style={{ padding: '6px 13px', borderRadius: 9, border: 'none', background: '#059669', color: '#FFFFFF', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                          >
                            ✅ Tamamlanan İşlemlere Gönder
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => faturaDurumDegistir(f.id, 'bekliyor')}
                            style={{ padding: '5px 11px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#F8FAFC', color: '#475569', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                          >
                            ↩️ Bekleyene Geri Al
                          </button>
                        )}

                        {(f.belgeler || []).map((b, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setOnizlemeUrl(b.url)}
                            style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #BAE6FD', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                          >
                            📎 Belge {idx + 1}
                          </button>
                        ))}

                        <label style={{ padding: '4px 10px', borderRadius: 8, border: '1px dashed #CBD5E1', background: '#F8FAFC', color: '#475569', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' }}>
                          + Belge Ekle
                          <input type="file" accept="image/*,.pdf" multiple style={{ display: 'none' }} onChange={(e) => { faturayaSonradanBelgeEkle(f, e.target.files); e.target.value = '' }} />
                        </label>
                      </div>

                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => {
                            setDuzenlenenFaturaId(f.id)
                            setFForm({
                              tip: f.tip || 'kesilecek',
                              firmaAd: f.firmaAd || '',
                              vergiNo: f.vergiNo || '',
                              santiyeId: f.santiyeId || '',
                              tutar: String(f.tutar || ''),
                              kdvSecimi: faturaKdvSecimiGetir(f),
                              tarih: f.tarih || bugun(),
                              aciklama: f.aciklama || '',
                              belgeler: f.belgeler || [],
                            })
                            setFaturaFormAcik(true)
                          }}
                          style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', fontSize: 12, cursor: 'pointer' }}
                          title="Düzenle"
                        >
                          ✏️
                        </button>
                        <button type="button" onClick={() => faturaSil(f)} style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #FECDD3', background: '#FFF1F2', color: '#E11D48', fontSize: 12, cursor: 'pointer' }} title="Sil">
                          🗑️
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SEKME 3: FATURA / İRSALİYELER (SAHADAN GELEN BELGELER)    */}
          {/* ========================================================= */}
          {aktifSekme === 'irsaliye' && (
            <div>
              {/* ZORUNLU MUHASEBECİ BİLGİLENDİRME NOTU */}
              <div style={{
                background: 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
                border: '1.5px solid #F59E0B',
                borderRadius: 14,
                padding: '13px 16px',
                marginBottom: 14,
                color: '#78350F',
                fontSize: 13,
                lineHeight: 1.5,
              }}>
                <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span>⚠️</span>
                  <span>Muhasebe Bilgilendirme Notu</span>
                </div>
                Bu sayfa, sahaya gelen ürünlerin <strong>kim tarafından teslim alındığını</strong> ve <strong>hangi şantiyeye geldiğini</strong> daha kolay anlayabilmek amacıyla oluşturulmuştur. Eksiksiz ve resmi verileri görmek için <strong>e-Fatura sağlayıcımıza</strong> giriş yapılması gerekmektedir. Elimize ulaşan buradaki belgelerin e-Fatura sağlayıcısı üzerinden de mutlaka kontrol edilmesi rica olunur.
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { id: 'hepsi', ad: `Tümü (${birlesikGelenBelgeler.length})` },
                    { id: 'bekliyor', ad: '⏳ e-Fatura Kontrol Bekliyor' },
                    { id: 'kontrol_edildi', ad: '✅ e-Faturadan Kontrol Edildi' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setBelgeFiltreDurum(f.id)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: 999,
                        border: belgeFiltreDurum === f.id ? '1.5px solid #B45309' : '1px solid #CBD5E1',
                        background: belgeFiltreDurum === f.id ? '#B45309' : '#FFFFFF',
                        color: belgeFiltreDurum === f.id ? '#FFFFFF' : '#334155',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {f.ad}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setBelgeFormAcik(!belgeFormAcik)}
                  style={{
                    padding: '9px 15px',
                    borderRadius: 10,
                    border: 'none',
                    background: '#B45309',
                    color: '#FFFFFF',
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: 'pointer',
                  }}
                >
                  {belgeFormAcik ? '✕ Formu Kapat' : '+ Fatura / İrsaliye Ekle'}
                </button>
              </div>

              {belgeFormAcik && (
                <form onSubmit={manuelBelgeKaydet} style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 14, padding: 16, marginBottom: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                    📄 Sahadan Gelen Fatura / İrsaliye Kaydı
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Belge Türü</label>
                      <select value={bForm.belgeTuru} onChange={(e) => setBForm({ ...bForm, belgeTuru: e.target.value })} style={{ width: '100%' }}>
                        <option value="İrsaliye">📦 İrsaliye</option>
                        <option value="Fatura">🧾 Fatura</option>
                        <option value="Beton İrsaliyesi">🧪 Beton İrsaliyesi</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Şantiye</label>
                      <select value={bForm.santiyeId} onChange={(e) => setBForm({ ...bForm, santiyeId: e.target.value })} style={{ width: '100%' }}>
                        <option value="">Genel</option>
                        {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Tedarikçi / Firma</label>
                      <input type="text" list="muhasebe-belge-tedarikci" placeholder="Örn: Gökkuşağı Yapı" value={bForm.tedarikci} onChange={(e) => setBForm({ ...bForm, tedarikci: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                      <datalist id="muhasebe-belge-tedarikci">
                        {taseronlar.map((t) => <option key={t.id} value={t.firma || t.ad} />)}
                      </datalist>
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Gelen Ürün / Malzeme</label>
                      <input type="text" placeholder="Örn: 40 m³ C30 Beton, 2 palet yapıştırıcı..." value={bForm.malzeme} onChange={(e) => setBForm({ ...bForm, malzeme: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Teslim Alan Kişi</label>
                      <input type="text" placeholder="Kim teslim aldı?" value={bForm.teslimAlan} onChange={(e) => setBForm({ ...bForm, teslimAlan: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>

                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Tarih</label>
                      <input type="date" value={bForm.tarih} onChange={(e) => setBForm({ ...bForm, tarih: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Not (Opsiyonel)</label>
                    <input type="text" placeholder="Varsa eksik/hasar veya açıklama notu..." value={bForm.notMetni} onChange={(e) => setBForm({ ...bForm, notMetni: e.target.value })} style={{ width: '100%', boxSizing: 'border-box' }} />
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <label style={{ padding: '8px 13px', borderRadius: 9, border: '1px dashed #B45309', background: '#FFFBEB', color: '#B45309', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                      {belgeYukleniyor ? '⏳ Drive\'a yükleniyor...' : '📷 Fatura / İrsaliye Fotoğrafı Ekle (Drive)'}
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        multiple
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const yuklenen = await driveYukleCoklu(
                            e.target.files,
                            `Muhasebe/GelenBelgeler/${bForm.santiyeId ? santiyeAdiBul(bForm.santiyeId) : 'Genel'}`,
                            bForm.tedarikci.trim() || 'Irsaliye'
                          )
                          if (yuklenen.length > 0) {
                            setBForm((p) => ({ ...p, belgeler: [...(p.belgeler || []), ...yuklenen] }))
                          }
                          e.target.value = ''
                        }}
                      />
                    </label>
                    {(bForm.belgeler || []).length > 0 && (
                      <span style={{ fontSize: 12, color: '#047857', fontWeight: 700 }}>
                        ✅ {bForm.belgeler.length} belge eklendi
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" onClick={() => setBelgeFormAcik(false)} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>
                      Vazgeç
                    </button>
                    <button type="submit" disabled={belgeYukleniyor} style={{ padding: '8px 18px', borderRadius: 9, border: 'none', background: '#B45309', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>
                      Kaydet
                    </button>
                  </div>
                </form>
              )}

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                <input
                  type="text"
                  placeholder="Tedarikçi, ürün, teslim alan veya şantiye ara..."
                  value={belgeArama}
                  onChange={(e) => setBelgeArama(e.target.value)}
                  style={{ flex: 2, minWidth: 200 }}
                />
                <select value={belgeFiltreSantiye} onChange={(e) => setBelgeFiltreSantiye(e.target.value)} style={{ flex: 1, minWidth: 160 }}>
                  <option value="hepsi">🏗️ Tüm Şantiyeler</option>
                  {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filtreliGelenBelgeler.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 36, background: '#FFFFFF', borderRadius: 14, border: '1px dashed #CBD5E1', color: '#64748B', fontSize: 13 }}>
                    Henüz fatura veya irsaliye kaydı bulunmuyor. Sipariş &amp; Sevkiyat sekmesinden teslim alınan veya belge eklenen ürünler otomatik olarak burada görünür.
                  </div>
                ) : filtreliGelenBelgeler.map((b) => {
                  const kontrol = kontrolHaritasi[b.id]?.kontrolEdildi
                  return (
                    <div key={b.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderLeft: `4px solid ${kontrol ? '#059669' : '#D97706'}`, borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11, fontWeight: 800, padding: '3px 8px', borderRadius: 7, background: '#FEF3C7', color: '#92400E' }}>
                            📄 {b.belgeTuru}
                          </span>
                          <span style={{ fontSize: 11.5, fontWeight: 800, padding: '2px 8px', borderRadius: 7, background: '#E6F9F0', color: '#0F6E56' }}>
                            🏗️ {b.santiyeAd || 'Genel'}
                          </span>
                          {b.kaynak === 'sevkiyat' && (
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: '2px 7px', borderRadius: 7, background: '#EFF6FF', color: '#1D4ED8', border: '1px solid #BFDBFE' }}>
                              📦 Sipariş / Sevkiyattan
                            </span>
                          )}
                          <span style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>
                            📅 {tarihTR(b.tarih)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => belgeKontrolToggle(b.id)}
                          style={{
                            padding: '5px 11px',
                            borderRadius: 9,
                            border: kontrol ? '1.5px solid #047857' : '1.5px solid #F59E0B',
                            background: kontrol ? '#059669' : '#FFFBEB',
                            color: kontrol ? '#FFFFFF' : '#B45309',
                            fontSize: 11.5,
                            fontWeight: 800,
                            cursor: 'pointer',
                          }}
                        >
                          {kontrol ? '✅ e-Fatura Kontrol Edildi' : '⏳ e-Fatura Kontrol Bekliyor'}
                        </button>
                      </div>

                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: 14, fontWeight: 800, color: '#0F172A' }}>
                          📦 {b.malzeme}
                        </div>
                        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: '#334155' }}>
                          <span>🏢 Tedarikçi: <strong>{b.tedarikci}</strong></span>
                          <span>👤 Teslim Alan: <strong>{b.teslimAlan}</strong></span>
                        </div>
                      </div>

                      {b.notMetni && (
                        <div style={{ fontSize: 12.5, color: '#475569' }}>📝 {b.notMetni}</div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {(b.belgeler || []).length > 0 ? (
                            b.belgeler.map((doc, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => setOnizlemeUrl(doc.url)}
                                style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #BAE6FD', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}
                              >
                                📎 {doc.ad || `Belge ${idx + 1}`}
                              </button>
                            ))
                          ) : (
                            <span style={{ fontSize: 11.5, color: '#94A3B8' }}>Görsel eklenmemiş</span>
                          )}
                        </div>

                        {b.kaynak === 'manuel' && (
                          <button type="button" onClick={() => manuelBelgeSil(b)} style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #FECDD3', background: '#FFF1F2', color: '#E11D48', fontSize: 12, cursor: 'pointer' }} title="Sil">
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* SEKME 4: MAL SİPARİŞLERİ & SEVKİYAT KABUL (BİRLEŞİK)      */}
          {/* ========================================================= */}
          {aktifSekme === 'siparis' && (
            <div>
              {/* Üst Filtre Hapları & Aksiyon Butonları */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                  {[
                    { id: 'hepsi', ad: `Tümü (${siparisler.length})` },
                    { id: 'bekliyor', ad: `📋 Sipariş Verildi (${siparisler.filter((x) => !x.teslimAlindi && !x.muhasebelesti).length})` },
                    { id: 'teslim_alindi', ad: `🚚 Teslim Alındı (${siparisler.filter((x) => x.teslimAlindi).length})` },
                    { id: 'eksik', ad: `⚠️ Eksik/Hasarlı (${siparisler.filter((x) => x.teslimEksikVar).length})` },
                    { id: 'beton', ad: `🏗️ Beton (${siparisler.filter((x) => x.kayitTuru === 'beton').length})` },
                    { id: 'muhasebelesti', ad: `✅ Muhasebeleşti (${siparisler.filter((x) => x.muhasebelesti).length})` },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setSiparisFiltreDurum(f.id)}
                      style={{
                        padding: '6px 11px',
                        borderRadius: 999,
                        border: siparisFiltreDurum === f.id ? '1.5px solid #7C3AED' : '1px solid #CBD5E1',
                        background: siparisFiltreDurum === f.id ? '#7C3AED' : '#FFFFFF',
                        color: siparisFiltreDurum === f.id ? '#FFFFFF' : '#334155',
                        fontSize: 11.5,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {f.ad}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (siparisFormAcik && sForm.kayitTuru === 'malzeme' && !duzenlenenSiparisId) {
                        setSiparisFormAcik(false)
                        siparisFormSifirla('malzeme')
                      } else {
                        siparisFormSifirla('malzeme')
                        setSiparisFormAcik(true)
                      }
                    }}
                    style={{ padding: '9px 14px', borderRadius: 10, border: 'none', background: '#7C3AED', color: '#FFFFFF', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    + Mal Siparişi / Sevkiyat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (siparisFormAcik && sForm.kayitTuru === 'beton' && !duzenlenenSiparisId) {
                        setSiparisFormAcik(false)
                        siparisFormSifirla('malzeme')
                      } else {
                        siparisFormSifirla('beton')
                        setSiparisFormAcik(true)
                      }
                    }}
                    style={{ padding: '9px 14px', borderRadius: 10, border: 'none', background: '#0F766E', color: '#FFFFFF', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}
                  >
                    🏗️ Beton Dökümü
                  </button>
                </div>
              </div>

              {siparisFormAcik && (
                <form
                  onSubmit={siparisKaydet}
                  style={{
                    background: '#FFFFFF',
                    border: `1.5px solid ${sForm.kayitTuru === 'beton' ? '#99F6E4' : '#DDD6FE'}`,
                    borderRadius: 14,
                    padding: 16,
                    marginBottom: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    boxShadow: '0 4px 14px rgba(15,23,42,0.06)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontWeight: 800, color: sForm.kayitTuru === 'beton' ? '#0F766E' : '#6D28D9', fontSize: 14 }}>
                      {duzenlenenSiparisId
                        ? '✏️ Sipariş / Sevkiyat Kaydını Düzenle'
                        : sForm.kayitTuru === 'beton'
                          ? '🏗️ Yeni Beton Dökümü Siparişi & Kabulü'
                          : '📦 Yeni Mal Siparişi & Sevkiyat Kaydı'}
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setSForm((p) => ({ ...p, kayitTuru: 'malzeme' }))}
                        style={{ padding: '5px 10px', borderRadius: 8, border: sForm.kayitTuru === 'malzeme' ? '1.5px solid #7C3AED' : '1px solid #CBD5E1', background: sForm.kayitTuru === 'malzeme' ? '#F5F3FF' : '#FFFFFF', color: sForm.kayitTuru === 'malzeme' ? '#6D28D9' : '#475569', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                      >
                        📦 Malzeme
                      </button>
                      <button
                        type="button"
                        onClick={() => setSForm((p) => ({ ...p, kayitTuru: 'beton' }))}
                        style={{ padding: '5px 10px', borderRadius: 8, border: sForm.kayitTuru === 'beton' ? '1.5px solid #0F766E' : '1px solid #CBD5E1', background: sForm.kayitTuru === 'beton' ? '#F0FDFA' : '#FFFFFF', color: sForm.kayitTuru === 'beton' ? '#0F766E' : '#475569', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                      >
                        🏗️ Beton Dökümü
                      </button>
                    </div>
                  </div>

                  {sForm.kayitTuru === 'beton' ? (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Şantiye</label>
                        <select value={sForm.santiyeId} onChange={(e) => setSForm((p) => ({ ...p, santiyeId: e.target.value }))}>
                          <option value="">Genel / Merkez</option>
                          {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Döküm Bölgesi *</label>
                        <input type="text" placeholder="Örn: 2. Kat Tabliye, Temel..." value={sForm.dokumBolgesi} onChange={(e) => setSForm((p) => ({ ...p, dokumBolgesi: e.target.value }))} required />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Beton Sınıfı</label>
                        <select value={sForm.betonSinifi} onChange={(e) => setSForm((p) => ({ ...p, betonSinifi: e.target.value }))}>
                          {BETON_SINIFLARI.map((b) => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Miktar (m³)</label>
                        <input type="number" step="0.5" min="0" placeholder="Örn: 45" value={sForm.betonMiktarM3} onChange={(e) => setSForm((p) => ({ ...p, betonMiktarM3: e.target.value }))} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Beton Santrali</label>
                        <input type="text" list="muh-taseron-list" placeholder="Santral / firma adı..." value={sForm.tedarikci} onChange={(e) => setSForm((p) => ({ ...p, tedarikci: e.target.value }))} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Pompa / Mikser</label>
                        <input type="text" placeholder="Örn: 42'lik Pompa, 5 Mikser..." value={sForm.pompaBilgi} onChange={(e) => setSForm((p) => ({ ...p, pompaBilgi: e.target.value }))} />
                      </div>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10 }}>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Ne Sipariş Edildi? *</label>
                        <input type="text" placeholder="Örn: 20 ton demir, 300 m² seramik..." value={sForm.malzeme} onChange={(e) => setSForm((p) => ({ ...p, malzeme: e.target.value }))} required />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Kimden (Tedarikçi)</label>
                        <input type="text" list="muh-taseron-list" placeholder="Tedarikçi / firma adı..." value={sForm.tedarikci} onChange={(e) => setSForm((p) => ({ ...p, tedarikci: e.target.value }))} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Şantiye</label>
                        <select value={sForm.santiyeId} onChange={(e) => setSForm((p) => ({ ...p, santiyeId: e.target.value }))}>
                          <option value="">Genel / Merkez</option>
                          {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Ne İçin / İmalat Kalemi</label>
                        <input type="text" placeholder="Örn: 2. kat banyo, temel demiri..." value={sForm.neIcin} onChange={(e) => setSForm((p) => ({ ...p, neIcin: e.target.value }))} />
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Sipariş / Plan Tarihi</label>
                      <input type="date" value={sForm.siparisTarihi} onChange={(e) => setSForm((p) => ({ ...p, siparisTarihi: e.target.value }))} />
                    </div>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Teslim / Termin Tarihi</label>
                      <input type="date" value={sForm.teslimTarihi} onChange={(e) => setSForm((p) => ({ ...p, teslimTarihi: e.target.value }))} />
                    </div>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Tutar (₺)</label>
                      <input type="text" inputMode="decimal" placeholder="Örn: 125000" value={sForm.tutar} onChange={(e) => setSForm((p) => ({ ...p, tutar: e.target.value }))} />
                    </div>
                    <div>
                      <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Ödeme Şekli / Vade</label>
                      <input type="text" placeholder="Örn: 60 gün çek, peşin, havale..." value={sForm.odemeSekli} onChange={(e) => setSForm((p) => ({ ...p, odemeSekli: e.target.value }))} />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: 11.5, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 4 }}>Saha / Sipariş Notu</label>
                    <input type="text" placeholder="KDV durumu, nakliye, hazırlık veya irsaliye notu..." value={sForm.notMetni} onChange={(e) => setSForm((p) => ({ ...p, notMetni: e.target.value }))} />
                  </div>

                  {/* Durum Onay Kutuları (Checkboxlar) */}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '10px 12px' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#5B21B6', cursor: 'pointer' }}>
                      <input type="checkbox" checked={sForm.siparisVerildi} onChange={(e) => setSForm((p) => ({ ...p, siparisVerildi: e.target.checked }))} />
                      📋 Sipariş Verildi
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#0369A1', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={sForm.teslimAlindi}
                        onChange={(e) => setSForm((p) => ({
                          ...p,
                          teslimAlindi: e.target.checked,
                          teslimTarihi: e.target.checked ? (p.teslimTarihi || bugun()) : p.teslimTarihi,
                          teslimAlan: e.target.checked ? (p.teslimAlan || profile?.ad_soyad || '') : '',
                        }))}
                      />
                      🚚 Teslim Alındı
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#047857', cursor: 'pointer' }}>
                      <input type="checkbox" checked={sForm.muhasebelesti} onChange={(e) => setSForm((p) => ({ ...p, muhasebelesti: e.target.checked }))} />
                      ✅ Muhasebeleşti
                    </label>
                  </div>

                  {sForm.teslimAlindi && (
                    <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: 10, padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: '#0369A1', display: 'block', marginBottom: 3 }}>Teslim Alan</label>
                          <input type="text" value={sForm.teslimAlan} onChange={(e) => setSForm((p) => ({ ...p, teslimAlan: e.target.value }))} placeholder="Ad Soyad" />
                        </div>
                        <div>
                          <label style={{ fontSize: 11, fontWeight: 700, color: '#0369A1', display: 'block', marginBottom: 3 }}>Kabul Notu</label>
                          <input type="text" value={sForm.teslimNotu} onChange={(e) => setSForm((p) => ({ ...p, teslimNotu: e.target.value }))} placeholder="Teslimat notu..." />
                        </div>
                      </div>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#B45309', cursor: 'pointer' }}>
                        <input type="checkbox" checked={sForm.teslimEksikVar} onChange={(e) => setSForm((p) => ({ ...p, teslimEksikVar: e.target.checked }))} />
                        ⚠️ Eksik veya Hasarlı Teslimat
                      </label>
                      {sForm.teslimEksikVar && (
                        <input
                          type="text"
                          placeholder="Eksik miktar veya hasar detayını yazın..."
                          value={sForm.teslimEksikDetay}
                          onChange={(e) => setSForm((p) => ({ ...p, teslimEksikDetay: e.target.value }))}
                          style={{ borderColor: '#F59E0B', background: '#FFFBEB' }}
                        />
                      )}
                    </div>
                  )}

                  {/* Çoklu Görsel & Belge Yükleme */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <label style={{ padding: '8px 13px', borderRadius: 9, border: '1px dashed #7C3AED', background: '#F5F3FF', color: '#6D28D9', fontSize: 12.5, fontWeight: 700, cursor: 'pointer' }}>
                        {belgeYukleniyor ? '⏳ Drive\'a Yükleniyor...' : '📎 Çoklu Görsel / İrsaliye / PDF Belge Ekle (Drive)'}
                        <input
                          type="file"
                          accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                          multiple
                          hidden
                          disabled={belgeYukleniyor}
                          onChange={async (e) => {
                            const klasor = sForm.kayitTuru === 'beton'
                              ? `BetonDokumu/${sForm.santiyeId ? santiyeAdiBul(sForm.santiyeId) : 'Genel'}`
                              : `Muhasebe/MalSiparisleri/${sForm.santiyeId ? santiyeAdiBul(sForm.santiyeId) : 'Genel'}`
                            const yuklenen = await driveYukleCoklu(e.target.files, klasor, sForm.tedarikci.trim() || 'Siparis')
                            if (yuklenen.length > 0) {
                              setSForm((p) => ({ ...p, belgeler: [...(p.belgeler || []), ...yuklenen] }))
                            }
                            e.target.value = ''
                          }}
                        />
                      </label>
                      {(sForm.belgeler || []).length > 0 && (
                        <span style={{ fontSize: 12, color: '#047857', fontWeight: 700 }}>
                          ✅ {sForm.belgeler.length} dosya eklendi
                        </span>
                      )}
                    </div>

                    {(sForm.belgeler || []).length > 0 && (
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {sForm.belgeler.map((doc, idx) => (
                          <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 8, background: '#EFF6FF', border: '1px solid #BFDBFE', fontSize: 11.5, color: '#1D4ED8', fontWeight: 700 }}>
                            <span style={{ cursor: 'pointer' }} onClick={() => setOnizlemeUrl(doc.url)}>
                              {doc.isBelge || isBelgeUrl(doc.url, doc.ad) ? '📄' : '🖼️'} {doc.ad || `Belge ${idx + 1}`}
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                const silinecek = sForm.belgeler[idx]
                                setSForm((p) => ({ ...p, belgeler: (p.belgeler || []).filter((_, i) => i !== idx) }))
                                if (silinecek?.url) {
                                  const klasor = sForm.kayitTuru === 'beton'
                                    ? `BetonDokumu/${sForm.santiyeId ? santiyeAdiBul(sForm.santiyeId) : 'Genel'}`
                                    : `Muhasebe/MalSiparisleri/${sForm.santiyeId ? santiyeAdiBul(sForm.santiyeId) : 'Genel'}`
                                  try { await moveToSilinenler(silinecek.url, klasor) } catch { /* ignore */ }
                                }
                              }}
                              style={{ border: 'none', background: 'transparent', color: '#E11D48', fontWeight: 800, cursor: 'pointer', padding: 0 }}
                            >
                              ✕
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button type="button" onClick={() => { setSiparisFormAcik(false); siparisFormSifirla() }} style={{ padding: '8px 14px', borderRadius: 9, border: '1px solid #CBD5E1', background: '#F8FAFC', fontWeight: 700, cursor: 'pointer' }}>
                      Vazgeç
                    </button>
                    <button type="submit" disabled={belgeYukleniyor} style={{ padding: '8px 18px', borderRadius: 9, border: 'none', background: sForm.kayitTuru === 'beton' ? '#0F766E' : '#7C3AED', color: '#FFFFFF', fontWeight: 800, cursor: 'pointer' }}>
                      {duzenlenenSiparisId ? 'Güncelle' : 'Kaydet'}
                    </button>
                  </div>
                </form>
              )}

              {/* Arama, Şantiye Filtresi & Takvim Matrisi Butonu */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <input
                  type="text"
                  placeholder="Malzeme, beton, tedarikçi, teslim alan veya ödeme şekli ara..."
                  value={siparisArama}
                  onChange={(e) => setSiparisArama(e.target.value)}
                  style={{ flex: 2, minWidth: 200 }}
                />
                <select value={siparisFiltreSantiye} onChange={(e) => setSiparisFiltreSantiye(e.target.value)} style={{ flex: 1, minWidth: 150 }}>
                  <option value="hepsi">🏗️ Tüm Şantiyeler</option>
                  {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                </select>
                <button
                  type="button"
                  onClick={() => setSiparisTakvimAcik((p) => !p)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: siparisTakvimAcik || siparisSeciliTarih ? '1.5px solid #7C3AED' : '1px solid #CBD5E1',
                    background: siparisTakvimAcik || siparisSeciliTarih ? '#F5F3FF' : '#FFFFFF',
                    color: siparisTakvimAcik || siparisSeciliTarih ? '#6D28D9' : '#334155',
                    fontWeight: 700,
                    fontSize: 12.5,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  📅 {siparisSeciliTarih ? tarihTR(siparisSeciliTarih) : 'Takvim'}
                </button>
                {siparisSeciliTarih && (
                  <button
                    type="button"
                    onClick={() => setSiparisSeciliTarih('')}
                    style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid #FECDD3', background: '#FFF1F2', color: '#E11D48', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}
                    title="Tarih filtresini temizle"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Takvim Matrisi */}
              {siparisTakvimAcik && (
                <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 14, padding: 12, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <button
                      type="button"
                      onClick={() => {
                        if (siparisMatrisAy === 0) { setSiparisMatrisAy(11); setSiparisMatrisYil((y) => y - 1) }
                        else setSiparisMatrisAy((a) => a - 1)
                      }}
                      style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      ‹ Önceki
                    </button>
                    <strong style={{ fontSize: 13.5, color: '#0F172A' }}>{AY_ISIMLERI[siparisMatrisAy]} {siparisMatrisYil}</strong>
                    <button
                      type="button"
                      onClick={() => {
                        if (siparisMatrisAy === 11) { setSiparisMatrisAy(0); setSiparisMatrisYil((y) => y + 1) }
                        else setSiparisMatrisAy((a) => a + 1)
                      }}
                      style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #CBD5E1', background: '#F8FAFC', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                    >
                      Sonraki ›
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4, textAlign: 'center', fontSize: 11, fontWeight: 700, color: '#64748B', marginBottom: 4 }}>
                    {['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((g) => <div key={g}>{g}</div>)}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
                    {siparisMatrisGunleri.map((item) => {
                      if (item.bosluk) return <div key={item.id} />
                      const secili = item.tarihKey === siparisSeciliTarih
                      const bugunMu = item.tarihKey === bugun()
                      return (
                        <button
                          key={item.tarihKey}
                          type="button"
                          onClick={() => setSiparisSeciliTarih((prev) => (prev === item.tarihKey ? '' : item.tarihKey))}
                          style={{
                            padding: '6px 2px',
                            borderRadius: 8,
                            border: secili ? '2px solid #7C3AED' : bugunMu ? '1.5px solid #0F766E' : '1px solid #E2E8F0',
                            background: secili ? '#F5F3FF' : item.adet > 0 ? '#ECFDF5' : '#FFFFFF',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 2,
                          }}
                        >
                          <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A' }}>{item.gunNo}</span>
                          {item.adet > 0 && (
                            <span style={{ fontSize: 9.5, fontWeight: 800, color: item.betonVar ? '#0F766E' : '#6D28D9' }}>
                              {item.betonVar ? '🏗️' : '📦'} {item.adet}
                            </span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Birleşik Sipariş & Sevkiyat Kartları */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {filtreliSiparisler.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: 36, background: '#FFFFFF', borderRadius: 14, border: '1px dashed #CBD5E1', color: '#64748B', fontSize: 13 }}>
                    Henüz mal siparişi veya sevkiyat kaydı bulunmuyor. Asistan&apos;a yazarak ya da yukarıdaki butonlarla yeni sipariş / beton dökümü ekleyebilirsiniz.
                  </div>
                ) : filtreliSiparisler.map((s) => {
                  const borderRenk = s.muhasebelesti ? '#059669' : s.teslimEksikVar ? '#D97706' : s.teslimAlindi ? '#0284C7' : s.kayitTuru === 'beton' ? '#0F766E' : '#7C3AED'
                  return (
                    <div key={s.id} style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderLeft: `4px solid ${borderRenk}`, borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 9 }}>
                      {/* Üst Satır: Rozetler & Tutar */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 11.5, fontWeight: 800, padding: '2px 8px', borderRadius: 7, background: '#E6F9F0', color: '#0F6E56' }}>
                            🏗️ {s.santiyeAd || 'Genel'}
                          </span>
                          {s.kayitTuru === 'beton' && (
                            <span style={{ fontSize: 11, fontWeight: 800, padding: '2px 8px', borderRadius: 7, background: '#E0F2FE', color: '#0369A1', border: '1px solid #BAE6FD' }}>
                              🧱 Beton Dökümü
                            </span>
                          )}
                          <span style={{ fontSize: 11.5, color: '#64748B', fontWeight: 600 }}>
                            📅 Sipariş: {tarihTR(s.siparisTarihi)}
                          </span>
                          {s.teslimTarihi && (
                            <span style={{ fontSize: 11.5, color: '#0369A1', fontWeight: 700, background: '#F0F9FF', padding: '2px 7px', borderRadius: 7 }}>
                              🚚 Teslim: {tarihTR(s.teslimTarihi)}
                            </span>
                          )}
                        </div>

                        {Number(s.tutar) > 0 && (
                          <span style={{ fontSize: 14, fontWeight: 900, color: '#6D28D9', background: '#F5F3FF', border: '1px solid #DDD6FE', padding: '3px 10px', borderRadius: 9 }}>
                            {paraFormatla(s.tutar)} ₺
                          </span>
                        )}
                      </div>

                      {/* İnteraktif Durum Checkbox Şeridi */}
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <label style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 9, cursor: 'pointer',
                          fontSize: 12, fontWeight: 700,
                          background: s.siparisVerildi ? '#F5F3FF' : '#F8FAFC',
                          border: `1.5px solid ${s.siparisVerildi ? '#7C3AED' : '#CBD5E1'}`,
                          color: s.siparisVerildi ? '#6D28D9' : '#64748B',
                        }}>
                          <input
                            type="checkbox"
                            checked={Boolean(s.siparisVerildi)}
                            onChange={(e) => siparisCheckboxDegistir(s.id, 'siparisVerildi', e.target.checked)}
                          />
                          📋 Sipariş Verildi
                        </label>

                        <label style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 9, cursor: 'pointer',
                          fontSize: 12, fontWeight: 700,
                          background: s.teslimAlindi ? '#F0F9FF' : '#F8FAFC',
                          border: `1.5px solid ${s.teslimAlindi ? '#0284C7' : '#CBD5E1'}`,
                          color: s.teslimAlindi ? '#0369A1' : '#64748B',
                        }}>
                          <input
                            type="checkbox"
                            checked={Boolean(s.teslimAlindi)}
                            onChange={(e) => siparisCheckboxDegistir(s.id, 'teslimAlindi', e.target.checked)}
                          />
                          🚚 Teslim Alındı
                        </label>

                        {s.teslimAlindi && (
                          <label style={{
                            display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 9, cursor: 'pointer',
                            fontSize: 12, fontWeight: 700,
                            background: s.teslimEksikVar ? '#FFFBEB' : '#F8FAFC',
                            border: `1.5px solid ${s.teslimEksikVar ? '#F59E0B' : '#CBD5E1'}`,
                            color: s.teslimEksikVar ? '#B45309' : '#64748B',
                          }}>
                            <input
                              type="checkbox"
                              checked={Boolean(s.teslimEksikVar)}
                              onChange={(e) => siparisCheckboxDegistir(s.id, 'teslimEksikVar', e.target.checked)}
                            />
                            ⚠️ Eksik / Hasarlı
                          </label>
                        )}

                        <label style={{
                          display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 10px', borderRadius: 9, cursor: 'pointer',
                          fontSize: 12, fontWeight: 700,
                          background: s.muhasebelesti ? '#ECFDF5' : '#F8FAFC',
                          border: `1.5px solid ${s.muhasebelesti ? '#059669' : '#CBD5E1'}`,
                          color: s.muhasebelesti ? '#047857' : '#64748B',
                        }}>
                          <input
                            type="checkbox"
                            checked={Boolean(s.muhasebelesti)}
                            onChange={(e) => siparisCheckboxDegistir(s.id, 'muhasebelesti', e.target.checked)}
                          />
                          ✅ Muhasebeleşti
                        </label>
                      </div>

                      {/* İçerik Kutusu */}
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 800, color: '#0F172A' }}>
                          {s.kayitTuru === 'beton' ? '🏗️' : '📦'} {s.malzeme}
                        </div>
                        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12.5, color: '#334155' }}>
                          <span>{s.kayitTuru === 'beton' ? '🏭 Santral:' : '🏢 Kimden:'} <strong>{s.tedarikci}</strong></span>
                          {s.neIcin && <span>🎯 Ne İçin: <strong>{s.neIcin}</strong></span>}
                          {s.pompaBilgi && <span>🚛 Pompa/Mikser: <strong>{s.pompaBilgi}</strong></span>}
                          {s.odemeSekli && <span>💳 Ödeme: <strong>{s.odemeSekli}</strong></span>}
                          {s.teslimAlindi && s.teslimAlan && <span>👤 Teslim Alan: <strong>{s.teslimAlan}</strong></span>}
                        </div>
                      </div>

                      {s.teslimEksikVar && (
                        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '6px 10px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: 12, fontWeight: 800, color: '#B45309' }}>⚠️ Eksik / Hasar:</span>
                          <input
                            type="text"
                            placeholder="Eksik miktar veya hasar detayını yazın..."
                            value={s.teslimEksikDetay || ''}
                            onChange={(e) => siparisEksikDetayGuncelle(s.id, e.target.value)}
                            style={{ flex: 1, minWidth: 180, padding: '4px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #F59E0B', background: '#FFFFFF' }}
                          />
                        </div>
                      )}

                      {(s.notMetni || s.teslimNotu) && (
                        <div style={{ fontSize: 12.5, color: '#475569', display: 'flex', flexDirection: 'column', gap: 2 }}>
                          {s.notMetni && <div>📝 {s.notMetni}</div>}
                          {s.teslimNotu && <div>📌 Kabul Notu: {s.teslimNotu}</div>}
                        </div>
                      )}

                      {/* Alt Satır: Çoklu Belge/Görsel + Ekle + Aksiyonlar */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, paddingTop: 6, borderTop: '1px solid #F1F5F9' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          {(s.belgeler || []).map((doc, idx) => (
                            <div key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', borderRadius: 8, border: '1px solid #BAE6FD', background: '#E0F2FE', color: '#0369A1', fontSize: 11.5, fontWeight: 700 }}>
                              <button
                                type="button"
                                onClick={() => setOnizlemeUrl(doc.url)}
                                style={{ border: 'none', background: 'transparent', color: 'inherit', fontWeight: 700, fontSize: 11.5, cursor: 'pointer', padding: 0 }}
                              >
                                {doc.isBelge || isBelgeUrl(doc.url, doc.ad) ? '📄' : '🖼️'} {doc.ad || `Belge ${idx + 1}`}
                              </button>
                              <button
                                type="button"
                                onClick={() => siparisTekilBelgeSil(s, idx)}
                                style={{ border: 'none', background: 'transparent', color: '#E11D48', fontWeight: 800, cursor: 'pointer', padding: '0 2px', fontSize: 11 }}
                                title="Belgeyi sil"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                          <label style={{ padding: '4px 9px', borderRadius: 8, border: '1px dashed #7C3AED', background: '#F5F3FF', color: '#6D28D9', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
                            + Görsel / Belge Ekle
                            <input
                              type="file"
                              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                              multiple
                              hidden
                              onChange={(e) => { sipariseSonradanBelgeEkle(s, e.target.files); e.target.value = '' }}
                            />
                          </label>
                        </div>

                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" onClick={() => siparisPaylas(s)} style={{ padding: '4px 10px', borderRadius: 8, border: '1px solid #BBF7D0', background: '#ECFDF5', color: '#047857', fontSize: 11.5, fontWeight: 700, cursor: 'pointer' }}>
                            📤 WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDuzenlenenSiparisId(s.id)
                              setSForm({
                                kayitTuru: s.kayitTuru || 'malzeme',
                                malzeme: s.malzeme || '',
                                betonSinifi: s.betonSinifi || 'C30',
                                betonMiktarM3: s.betonMiktarM3 ? String(s.betonMiktarM3) : '',
                                dokumBolgesi: s.dokumBolgesi || '',
                                pompaBilgi: s.pompaBilgi || '',
                                tedarikci: s.tedarikci === 'Belirtilmedi' ? '' : (s.tedarikci || ''),
                                santiyeId: s.santiyeId || '',
                                neIcin: s.neIcin || '',
                                siparisTarihi: s.siparisTarihi || bugun(),
                                teslimTarihi: s.teslimTarihi || '',
                                tutar: s.tutar ? String(s.tutar) : '',
                                odemeSekli: s.odemeSekli || '',
                                notMetni: s.notMetni || '',
                                siparisVerildi: Boolean(s.siparisVerildi),
                                teslimAlindi: Boolean(s.teslimAlindi),
                                muhasebelesti: Boolean(s.muhasebelesti),
                                teslimAlan: s.teslimAlan || '',
                                teslimNotu: s.teslimNotu || '',
                                teslimEksikVar: Boolean(s.teslimEksikVar),
                                teslimEksikDetay: s.teslimEksikDetay || '',
                                belgeler: s.belgeler || [],
                              })
                              setSiparisFormAcik(true)
                              window.scrollTo({ top: 0, behavior: 'smooth' })
                            }}
                            style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #E2E8F0', background: '#F8FAFC', color: '#334155', fontSize: 12, cursor: 'pointer' }}
                            title="Düzenle"
                          >
                            ✏️
                          </button>
                          <button type="button" onClick={() => siparisSil(s)} style={{ padding: '4px 9px', borderRadius: 8, border: '1px solid #FECDD3', background: '#FFF1F2', color: '#E11D48', fontSize: 12, cursor: 'pointer' }} title="Sil">
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}

      {/* BELGE ÖNİZLEME MODALI */}
      {onizlemeUrl && (
        <div
          onClick={() => setOnizlemeUrl(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.78)', zIndex: 9999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, gap: 12 }}
        >
          <div onClick={(e) => e.stopPropagation()} style={{ maxWidth: '92vw', maxHeight: '82vh', background: '#FFFFFF', borderRadius: 14, padding: 10, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {isBelgeUrl(onizlemeUrl) ? (
              <div style={{ padding: 24, textAlign: 'center' }}>
                <p style={{ margin: '0 0 12px', fontWeight: 700 }}>Belge Dosyası (PDF / Doküman)</p>
                <a href={getGoogleDriveViewUrl(onizlemeUrl)} target="_blank" rel="noreferrer" style={{ padding: '8px 16px', background: '#0F766E', color: '#fff', borderRadius: 8, textDecoration: 'none', fontWeight: 700 }}>
                  Google Drive&apos;da Aç
                </a>
              </div>
            ) : (
              <img
                src={getGoogleDriveInlineImageUrl(onizlemeUrl)}
                alt="Belge Önizleme"
                style={{ maxWidth: '88vw', maxHeight: '72vh', objectFit: 'contain', borderRadius: 8 }}
              />
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <a href={getGoogleDriveViewUrl(onizlemeUrl)} target="_blank" rel="noreferrer" style={{ padding: '7px 12px', borderRadius: 8, background: '#EFF6FF', color: '#1D4ED8', fontWeight: 700, fontSize: 12.5, textDecoration: 'none' }}>
                ☁️ Drive&apos;da Aç
              </a>
              <button type="button" onClick={() => setOnizlemeUrl(null)} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: '#0F172A', color: '#fff', fontWeight: 700, fontSize: 12.5, cursor: 'pointer' }}>
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
