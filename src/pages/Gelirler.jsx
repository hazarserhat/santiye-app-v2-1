import { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useSite } from '../context/SiteContext'
import { useAuth } from '../context/AuthContext'
import { uploadToGoogleDrive, moveToSilinenler, isGoogleDriveUrl, getGoogleDriveInlineImageUrl, getGoogleDriveViewUrl } from '../lib/googleDrive'
import { paraFormatla, sadeceSayiTuslari, formatInputTutar, temizleTutar, isOtoparkSantiye, isOtoparkHarcOdeme } from '../lib/format'
import CariAramaSecici from '../components/CariAramaSecici'
import BelgeTarayici from '../components/BelgeTarayici'
import MobilPanoYapistirModal from '../components/MobilPanoYapistirModal'
import WhatsappGrupPaylasModal from '../components/WhatsappGrupPaylasModal'
import {
  VARSAYILAN_WP_GRUPLAR,
  wpGruplariYukle,
  paylasimSayaclariYukle,
  paylasimSayacArtir,
  muhasebeGrupSayisiGetir,
  paylasimGrupOzetGetir
} from '../lib/paylasimSayac'
import Cekler from './Cekler'
import { SayfaBaslik, BosDurum } from '../components/OrtakBilesenler'

const bugun = () => new Date().toISOString().slice(0, 10)
const YARISI_BIZDEN_CARI_AD = 'Emlak Katılım - Yarısı Bizden'

const ASAMALAR_YARISI_BIZDEN = [
  { anahtar: 'asama1_odendi', yuzde: 0.30, etiket: '1. Aşama (%30)', aciklama: 'Kat İrtifakı Kurulunca' },
  { anahtar: 'asama2_odendi', yuzde: 0.30, etiket: '2. Aşama (%30)', aciklama: 'Kaba İnşaatın Bitiminde' },
  { anahtar: 'asama3_odendi', yuzde: 0.30, etiket: '3. Aşama (%30)', aciklama: 'Sıva ve İç Detayların Tamamlanınca' },
  { anahtar: 'asama4_odendi', yuzde: 0.10, etiket: '4. Aşama (%10)', aciklama: 'Yapı Kullanım İzin Belgesi Alınınca' },
]

export default function Gelirler() {
  const { aktifSantiye, santiyeler } = useSite()
  const { profile } = useAuth()
  const yonetici = profile?.rol === 'yonetici' || profile?.rol === 'koordinator'
  const [sekme, setSekme] = useState('gelir') // 'gelir' | 'cek'

  const [gelirler, setGelirler] = useState([])
  const [malikler, setMalikler] = useState([])

  // Filtre ve Sıralama State'leri
  const [filtreSantiye, setFiltreSantiye] = useState('hepsi')
  const [aramaMetni, setAramaMetni] = useState('')
  const [filtreTahsilat, setFiltreTahsilat] = useState('hepsi')
  const [filtreMalik, setFiltreMalik] = useState('hepsi')
  const [filtreMuhasebe, setFiltreMuhasebe] = useState('hepsi')
  const [filtreBaslangic, setFiltreBaslangic] = useState('')
  const [filtreBitis, setFiltreBitis] = useState('')
  const [filtreAcik, setFiltreAcik] = useState(false)
  const [siralama, setSiralama] = useState('islem_yeni')

  const [santiyeId, setSantiyeId] = useState('')
  const [malikId, setMalikId] = useState('')
  const [secilenCariId, setSecilenCariId] = useState(null)
  const [odemeYapanAdi, setOdemeYapanAdi] = useState('')
  const [tutar, setTutar] = useState('')
  const [tarih, setTarih] = useState(bugun())
  const [tahsilatNoktasi, setTahsilatNoktasi] = useState('Merkez Kasa')
  const [gecmisDonemMi, setGecmisDonemMi] = useState(false)
  const [isVergiHarc, setIsVergiHarc] = useState(false)
  const [harcTuru, setHarcTuru] = useState('genel')
  const [isDevletDestegi, setIsDevletDestegi] = useState(false)
  const [devletDestegiAsama, setDevletDestegiAsama] = useState('')
  const [notMetni, setNotMetni] = useState('')
  const [belge, setBelge] = useState(null)
  const [yukleniyor, setYukleniyor] = useState(false)

  // Hızlı malik ekleme state'leri
  const [yeniMalikAcik, setYeniMalikAcik] = useState(false)
  const [yeniMalikAd, setYeniMalikAd] = useState('')
  const [yeniMalikTelefon, setYeniMalikTelefon] = useState('')
  const [yeniMalikMeskenTuru, setYeniMalikMeskenTuru] = useState('')
  const [yeniMalikDaireNo, setYeniMalikDaireNo] = useState('')

  // Düzenleme state'leri
  const [duzenlenenId, setDuzenlenenId] = useState(null)
  const [duzTutar, setDuzTutar] = useState('')
  const [duzTarih, setDuzTarih] = useState('')
  const [duzNot, setDuzNot] = useState('')
  const [duzOdemeYapan, setDuzOdemeYapan] = useState('')
  const [duzTahsilatNoktasi, setDuzTahsilatNoktasi] = useState('')
  const [duzGecmisDonemMi, setDuzGecmisDonemMi] = useState(false)
  const [duzIsVergiHarc, setDuzIsVergiHarc] = useState(false)
  const [duzHarcTuru, setDuzHarcTuru] = useState('genel')
  const [duzIsDevletDestegi, setDuzIsDevletDestegi] = useState(false)
  const [duzDevletDestegiAsama, setDuzDevletDestegiAsama] = useState('')
  const [duzYeniBelge, setDuzYeniBelge] = useState(null)
  const [paylasimSayaclari, setPaylasimSayaclari] = useState({})
  const [wpGruplar, setWpGruplar] = useState(VARSAYILAN_WP_GRUPLAR)
  const [paylasModalKayit, setPaylasModalKayit] = useState(null)
  const [tarayiciHedef, setTarayiciHedef] = useState(null)
  const [panoModalHedef, setPanoModalHedef] = useState(null)

  const TAHSILAT_NOKTALARI = [
    'Merkez Kasa', 'Serhat Kasa', 'Abdullah Kasa', 'Fuat Kasa', 'Engin Hazar ( Fırat Tekstil Diyarbakır )',
    'Ruha Ziraat', 'Ruha QNB', 'Ruha Garanti', 'Ruha Emlak Bank',
    'Ziraat Kredi Kartı', 'Garanti Kredi Kartı', 'Qnb Kredi Kartı',
    'Ödeme Yapılmadı'
  ]

  // Clipboard paste ref
  const dosyaAlaniRef = useRef(null)

  useEffect(() => {
    if (aktifSantiye) {
      setSantiyeId(aktifSantiye.id)
      if (isOtoparkSantiye(aktifSantiye.ad)) {
        setHarcTuru('otopark')
      }
    }
  }, [aktifSantiye])

  useEffect(() => {
    gelirleriYukle()
    supabase.from('malikler').select('*').order('ad_soyad').then(({ data }) => setMalikler(data || []))
  }, [])

  // Clipboard yapıştırma (Ctrl+V ile görüntü yükleme)
  useEffect(() => {
    const handlePaste = (e) => {
      if (panoModalHedef) return
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            const yeniDosya = new File([file], `pano_gorseli_${Date.now()}.png`, { type: file.type })
            if (duzenlenenId) setDuzYeniBelge(yeniDosya)
            else setBelge(yeniDosya)
          }
          break
        }
      }
    }
    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [duzenlenenId, panoModalHedef])

  const panodanGorselAl = async (hedefFn) => {
    if (navigator.clipboard && typeof navigator.clipboard.read === 'function') {
      try {
        const clipboardItems = await navigator.clipboard.read()
        for (const clipboardItem of clipboardItems) {
          for (const type of clipboardItem.types) {
            if (type.startsWith('image/')) {
              const blob = await clipboardItem.getType(type)
              const file = new File([blob], `pano_gorseli_${Date.now()}.png`, { type: blob.type })
              hedefFn(file)
              return
            }
          }
        }
        setPanoModalHedef({ onGorsel: hedefFn })
        return
      } catch {
        setPanoModalHedef({ onGorsel: hedefFn })
        return
      }
    }
    setPanoModalHedef({ onGorsel: hedefFn })
  }

  const panodanYapistir = () => panodanGorselAl((file) => setBelge(file))

  const gelirleriYukle = async () => {
    paylasimSayaclariYukle().then((h) => setPaylasimSayaclari(h || {}))
    wpGruplariYukle().then((g) => setWpGruplar(g || VARSAYILAN_WP_GRUPLAR))
    const { data, error } = await supabase.from('gelirler').select('*, santiyeler(ad), malikler(ad_soyad)').order('tarih', { ascending: false })
    if (error) { alert('Gelirler yüklenemedi: ' + error.message); return }
    setGelirler(data || [])
  }

  const malikSecildi = (id) => {
    setMalikId(id)
    const m = malikler.find((x) => x.id === id)
    if (m) setOdemeYapanAdi(m.ad_soyad)
  }

  const cariSecildi = (isim, cariId) => {
    setOdemeYapanAdi(isim)
    setSecilenCariId(cariId || null)
  }

  const malikleriSantiyeyeGoreFiltrele = (sId) => malikler.filter((m) => m.santiye_id === sId)

  const malikEkleHizli = async () => {
    if (!yeniMalikAd.trim() || !santiyeId) { alert('Ad ve şantiye zorunludur.'); return }
    setYukleniyor(true)
    const { data, error } = await supabase.from('malikler').insert({ 
      ad_soyad: yeniMalikAd, 
      telefon: yeniMalikTelefon, 
      mesken_turu: yeniMalikMeskenTuru,
      daire_no: yeniMalikDaireNo,
      santiye_id: santiyeId 
    }).select().single()
    
    if (error) { alert('Malik eklenemedi: ' + error.message); setYukleniyor(false); return }
    
    const bosAsamalar = Array.from({ length: 4 }).map((_, i) => ({ malik_id: data.id, ad: '', tutar: 0, tamamlandi: false, sira: i + 1 }))
    await supabase.from('malik_asamalari').insert(bosAsamalar)
    
    const { data: mData } = await supabase.from('malikler').select('*').order('ad_soyad')
    setMalikler(mData || [])
    
    malikSecildi(data.id)
    
    setYeniMalikAd('')
    setYeniMalikTelefon('')
    setYeniMalikMeskenTuru('')
    setYeniMalikDaireNo('')
    setYeniMalikAcik(false)
    setYukleniyor(false)
  }

  const cariBulVeyaOlustur = async (isim, mevcutCariId = null) => {
    if (mevcutCariId) return mevcutCariId
    const temiz = String(isim || '').trim()
    if (!temiz) return null
    try {
      const { data: mevcutCariler } = await supabase.from('taseronlar').select('id, ad, firma')
      const aranan = temiz.toLocaleLowerCase('tr-TR')
      const eslesen = (mevcutCariler || []).find(
        (c) => (c.ad || '').trim().toLocaleLowerCase('tr-TR') === aranan || (c.firma || '').trim().toLocaleLowerCase('tr-TR') === aranan
      )
      if (eslesen?.id) return eslesen.id
      const { data: yeniC } = await supabase
        .from('taseronlar')
        .insert({
          ad: temiz,
          firma: temiz,
          kategori: temiz === YARISI_BIZDEN_CARI_AD ? 'Resmi Kurumlar' : 'Taşeronlar',
          sef_gorunur: true,
        })
        .select('id')
        .single()
      return yeniC?.id || null
    } catch {
      return null
    }
  }

  const gelirEkle = async () => {
    if (!santiyeId || !tutar) { alert('Şantiye ve tutar zorunludur.'); return }
    setYukleniyor(true)

    const finalOdemeYapan = isDevletDestegi ? YARISI_BIZDEN_CARI_AD : odemeYapanAdi
    const finalMalikId = isDevletDestegi ? null : (malikId || null)

    let belgeUrl = null
    if (belge) {
      const seciliSantiye = santiyeler.find((s) => s.id === santiyeId)
      const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
      const folderName = `Gelirler/${santiyeAdi}/${tahsilatNoktasi || 'Diger'}`
      
      const seciliMalik = finalMalikId ? malikler.find((x) => x.id === finalMalikId) : null
      const odenenAdi = finalOdemeYapan || seciliMalik?.ad_soyad || profile?.ad_soyad || 'ISIMSIZ'
      const kisaNot = notMetni ? notMetni.substring(0, 20) : 'Tahsilat'
      const adSoyad = `${kisaNot}-${odenenAdi}`

      try {
        const driveSonuc = await uploadToGoogleDrive({
          file: belge,
          folderName,
          adSoyad,
          date: tarih,
        })
        belgeUrl = driveSonuc.url
      } catch (err) {
        console.error('Google Drive yükleme hatası:', err)
        alert('Görsel Google Drive\'a yüklenemedi: ' + err.message)
        setYukleniyor(false)
        return
      }
    }

    let hedefAsama = devletDestegiAsama
    const girilenTutar = Number(temizleTutar(tutar))
    const seciliSantiyeDevletDestegi = malikler
      .filter((m) => m.santiye_id === santiyeId)
      .reduce((toplam, m) => toplam + Number(m.devlet_destegi || 0), 0)

    if (isDevletDestegi && !hedefAsama && seciliSantiyeDevletDestegi > 0) {
      const eslesen = ASAMALAR_YARISI_BIZDEN.find((a) => {
        const aTutar = Math.round(seciliSantiyeDevletDestegi * a.yuzde)
        return Math.abs(girilenTutar - aTutar) <= 5
      })
      if (eslesen) hedefAsama = eslesen.anahtar
    }

    const finalCariId = await cariBulVeyaOlustur(finalOdemeYapan, isDevletDestegi ? null : secilenCariId)

    const gelirPayload = {
      santiye_id: santiyeId,
      malik_id: finalMalikId,
      cari_id: finalCariId || null,
      odeme_yapan_adi: finalOdemeYapan,
      tutar: temizleTutar(tutar),
      tarih,
      tahsilat_noktasi: gecmisDonemMi ? 'Geçmiş Dönem (Devir)' : tahsilatNoktasi,
      belge_url: belgeUrl,
      not_metni: isVergiHarc && harcTuru === 'otopark' && !notMetni.includes('[Otopark Harcı]')
        ? (notMetni ? `${notMetni} [Otopark Harcı]` : '[Otopark Harcı]')
        : notMetni,
      ekleyen: profile?.id,
      is_vergi_harc: isVergiHarc,
      is_otopark_harci: isVergiHarc && harcTuru === 'otopark',
      harc_turu: isVergiHarc ? harcTuru : null,
      is_devlet_destegi: isDevletDestegi,
      devlet_destegi_asama: isDevletDestegi ? (hedefAsama || null) : null,
    }

    let { error } = await supabase.from('gelirler').insert(gelirPayload)
    if (error && (error.message.includes('is_otopark_harci') || error.message.includes('harc_turu'))) {
      delete gelirPayload.is_otopark_harci
      delete gelirPayload.harc_turu
      const fb = await supabase.from('gelirler').insert(gelirPayload)
      error = fb.error
    }

    if (error) { alert('Gelir eklenemedi: ' + error.message); setYukleniyor(false); return }

    // Eğer Yarısı Bizden ödemesiyse ve aşama eşleştiyse, yönetimdeki Yarısı Bizden tablosuna tik at
    if (isDevletDestegi && hedefAsama) {
      try {
        const { data: ybRow } = await supabase.from('yarisi_bizden_odemeleri').select('*').eq('santiye_id', santiyeId).maybeSingle()
        if (ybRow) {
          await supabase.from('yarisi_bizden_odemeleri').update({ [hedefAsama]: true }).eq('id', ybRow.id)
        } else {
          await supabase.from('yarisi_bizden_odemeleri').insert({ santiye_id: santiyeId, [hedefAsama]: true })
        }
      } catch (ybErr) {
        console.warn('Yarısı Bizden aşama onaylama hatası:', ybErr)
      }
    }

    setMalikId(''); setSecilenCariId(null); setOdemeYapanAdi(''); setTutar(''); setNotMetni(''); setBelge(null); setTarih(bugun()); setTahsilatNoktasi('Merkez Kasa'); setGecmisDonemMi(false); setIsVergiHarc(false); setHarcTuru('genel'); setIsDevletDestegi(false); setDevletDestegiAsama('');
    setYukleniyor(false)
    gelirleriYukle()
  }

  const gelirSil = async (id) => {
    if (!window.confirm('Bu geliri silmek istediğinize emin misiniz?')) return
    const silinecek = gelirler.find((g) => g.id === id)

    const { error } = await supabase.from('gelirler').delete().eq('id', id)
    if (error) {
      alert('Gelir silinemedi: ' + error.message)
      return
    }

    // Eğer silinen gelir bir Yarısı Bizden ödemesiyse ve aşaması varsa, başka gelir kalmadıysa tiki kaldır
    if (silinecek?.is_devlet_destegi && silinecek?.devlet_destegi_asama) {
      try {
        const { data: digerleri } = await supabase
          .from('gelirler')
          .select('id')
          .eq('santiye_id', silinecek.santiye_id)
          .eq('devlet_destegi_asama', silinecek.devlet_destegi_asama)
          .neq('id', silinecek.id)
        if (!digerleri || digerleri.length === 0) {
          await supabase
            .from('yarisi_bizden_odemeleri')
            .update({ [silinecek.devlet_destegi_asama]: false })
            .eq('santiye_id', silinecek.santiye_id)
        }
      } catch (ybErr) {
        console.warn('Yarısı Bizden aşama geri alma hatası:', ybErr)
      }
    }

    if (silinecek?.belge_url) {
      try {
        const seciliSantiye = santiyeler.find((s) => s.id === silinecek.santiye_id)
        const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
        const folderName = `Gelirler/${santiyeAdi}/${silinecek.tahsilat_noktasi || 'Diger'}`
        await moveToSilinenler(silinecek.belge_url, folderName)
      } catch (err) {
        console.warn('Belge Silinenler klasörüne taşınırken hata oluştu:', err)
      }
    }

    gelirleriYukle()
  }

  const sonradanBelgeEkle = async (g, file) => {
    if (!file) return
    setYukleniyor(true)
    
    const seciliSantiye = santiyeler.find((s) => s.id === g.santiye_id)
    const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
    const folderName = `Gelirler/${santiyeAdi}/${g.tahsilat_noktasi || 'Diger'}`
    
    const seciliMalik = malikler.find((x) => x.id === g.malik_id)
    const odenenAdi = g.odeme_yapan_adi || seciliMalik?.ad_soyad || 'ISIMSIZ'
    const kisaNot = g.not_metni ? g.not_metni.substring(0, 20) : 'Tahsilat'
    const adSoyad = `${kisaNot}-${odenenAdi}`
    
    try {
      const driveSonuc = await uploadToGoogleDrive({
        file,
        folderName,
        adSoyad,
        date: g.tarih || bugun(),
      })
      await supabase.from('gelirler').update({ belge_url: driveSonuc.url }).eq('id', g.id)
      gelirleriYukle()
    } catch (err) {
      alert('Belge Google Drive\'a yüklenemedi: ' + err.message)
    }
    setYukleniyor(false)
  }

  const gelirDuzenle = async (id) => {
    const mevcut = gelirler.find((x) => x.id === id)
    let yeniBelgeUrl = undefined
    if (duzYeniBelge) {
      const seciliSantiye = santiyeler.find((s) => s.id === mevcut?.santiye_id)
      const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
      const folderName = `Gelirler/${santiyeAdi}/${(duzGecmisDonemMi ? 'Geçmiş Dönem (Devir)' : duzTahsilatNoktasi) || 'Diger'}`
      try {
        const driveSonuc = await uploadToGoogleDrive({
          file: duzYeniBelge,
          folderName,
          adSoyad: `${(duzNot || 'Tahsilat').substring(0, 20)}-${duzOdemeYapan || 'ISIMSIZ'}`,
          date: duzTarih || bugun(),
        })
        if (mevcut?.belge_url) {
          try { await moveToSilinenler(mevcut.belge_url, folderName) } catch { /* ignore */ }
        }
        yeniBelgeUrl = driveSonuc.url
      } catch (err) {
        alert('Belge Google Drive\'a yüklenemedi: ' + err.message)
        return
      }
    }

    const finalDuzOdemeYapan = duzIsDevletDestegi ? YARISI_BIZDEN_CARI_AD : duzOdemeYapan
    const finalDuzCariId = duzIsDevletDestegi
      ? await cariBulVeyaOlustur(YARISI_BIZDEN_CARI_AD, null)
      : undefined

    const duzPayload = {
      tutar: temizleTutar(duzTutar),
      tarih: duzTarih,
      not_metni: duzIsVergiHarc && duzHarcTuru === 'otopark' && !duzNot.includes('[Otopark Harcı]')
        ? (duzNot ? `${duzNot} [Otopark Harcı]` : '[Otopark Harcı]')
        : duzNot,
      odeme_yapan_adi: finalDuzOdemeYapan,
      ...(duzIsDevletDestegi ? { malik_id: null, cari_id: finalDuzCariId || null } : {}),
      tahsilat_noktasi: duzGecmisDonemMi ? 'Geçmiş Dönem (Devir)' : duzTahsilatNoktasi,
      is_vergi_harc: duzIsVergiHarc,
      is_otopark_harci: duzIsVergiHarc && duzHarcTuru === 'otopark',
      harc_turu: duzIsVergiHarc ? duzHarcTuru : null,
      is_devlet_destegi: duzIsDevletDestegi,
      devlet_destegi_asama: duzIsDevletDestegi ? (duzDevletDestegiAsama || null) : null,
      ...(yeniBelgeUrl !== undefined ? { belge_url: yeniBelgeUrl } : {}),
    }
    let { error } = await supabase.from('gelirler').update(duzPayload).eq('id', id)
    if (error && (error.message.includes('is_otopark_harci') || error.message.includes('harc_turu'))) {
      delete duzPayload.is_otopark_harci
      delete duzPayload.harc_turu
      const fb = await supabase.from('gelirler').update(duzPayload).eq('id', id)
      error = fb.error
    }
    if (error) { alert('Güncellenemedi: ' + error.message); return }
    setDuzYeniBelge(null)
    setDuzenlenenId(null)
    gelirleriYukle()
  }

  const muhasebePaylasimGuncelle = async (id, deger) => {
    const { error } = await supabase.from('gelirler').update({ muhasebe_paylasim: deger }).eq('id', id)
    if (error) {
      alert("Durum güncellenirken veritabanı hatası oluştu. Lütfen sayfayı yenileyin.\nDetay: " + error.message)
      return
    }
    setGelirler((onceki) => onceki.map((g) => g.id === id ? { ...g, muhasebe_paylasim: deger } : g))
  }

  const gelirPaylas = async (g, grup = null) => {
    try {
      let dosyalar = []
      if (g.belge_url) {
        try {
          const fetchUrl = getGoogleDriveInlineImageUrl(g.belge_url)
          const response = await fetch(fetchUrl)
          const blob = await response.blob()
          let finalMimeType = blob.type
          if (!finalMimeType || finalMimeType.includes('octet-stream') || finalMimeType.includes('binary')) {
            finalMimeType = fetchUrl.toLowerCase().includes('pdf') ? 'application/pdf' : 'image/jpeg'
          }
          const ext = finalMimeType.includes('pdf') ? 'pdf' : 'jpg'
          const dosyaAdi = g.odeme_yapan_adi ? `${g.odeme_yapan_adi.replace(/[^a-zA-Z0-9]/gi, '_').toLowerCase()}.${ext}` : `gelir_belgesi.${ext}`
          const file = new File([blob], dosyaAdi, { type: finalMimeType })
          dosyalar.push(file)
        } catch (fetchErr) {
          console.warn('Görsel fetch edilemedi, link ile paylaşılacak:', fetchErr)
        }
      }

      const yatanKisi = g.odeme_yapan_adi || g.malikler?.ad_soyad || 'İsimsiz'
      const santiyeAdi = g.santiyeler?.ad || 'Şantiye'
      const metin =
        `📈 *PROJE GELİR / TAHSİLAT BİLDİRİMİ*\n` +
        `👤 *Ödeme Yapan:* ${yatanKisi}\n` +
        `🏗 *Şantiye:* ${santiyeAdi}\n` +
        `💵 *Tutar:* ${paraFormatla(g.tutar)} ₺\n` +
        `📍 *Tahsilat Noktası:* ${g.tahsilat_noktasi || 'Belirtilmedi'}\n` +
        `📅 *Tarih:* ${g.tarih ? new Date(g.tarih).toLocaleDateString('tr-TR') : '—'}\n` +
        (g.is_devlet_destegi ? `🏛 *Tür:* Yarısı Bizden (Devlet Desteği) Ödemesi${g.devlet_destegi_asama ? ` - ${ASAMALAR_YARISI_BIZDEN.find(a => a.anahtar === g.devlet_destegi_asama)?.etiket || ''}` : ''}\n` : '') +
        (g.is_vergi_harc ? `📌 *Tür:* Vergi / Harç Ödemesi\n` : '') +
        (g.not_metni ? `📝 *Not:* ${g.not_metni}` : '')

      if (dosyalar.length > 0 && navigator.canShare && navigator.canShare({ files: dosyalar })) {
        await navigator.share({ title: 'Gelir Belgesi', text: metin, files: dosyalar })
      } else if (navigator.share) {
        await navigator.share({ title: 'Gelir Belgesi', text: metin + (g.belge_url ? `\n🔗 Belge Linki: ${g.belge_url}` : '') })
      } else {
        const metinVeLink = metin + (g.belge_url ? `\n🔗 Belge Linki: ${g.belge_url}` : '')
        window.open('https://wa.me/?text=' + encodeURIComponent(metinVeLink), '_blank')
      }

      const hedefGrupId = grup?.id || 'muhasebe'
      const muhasebeSayar = grup ? Boolean(grup.muhasebeSayar) : true
      const guncel = await paylasimSayacArtir(`gelir-${g.id}`, profile?.ad_soyad || '', hedefGrupId)
      setPaylasimSayaclari(guncel)
      if (muhasebeSayar && !g.muhasebe_paylasim) {
        await muhasebePaylasimGuncelle(g.id, true)
      }
      setPaylasModalKayit(null)
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Paylaşım hatası:', err)
        alert('Paylaşım sırasında bir hata oluştu.')
      }
    }
  }

  // Filtreleme ve Sıralama İşlemi
  let gorunenler = [...gelirler]
    .filter(g => filtreSantiye === 'hepsi' || g.santiye_id === filtreSantiye)
    .filter(g => filtreTahsilat === 'hepsi' || g.tahsilat_noktasi === filtreTahsilat)
    .filter(g => filtreMalik === 'hepsi' || (filtreMalik === 'yok' ? !g.malik_id : g.malik_id === filtreMalik))
    .filter(g => {
      if (filtreMuhasebe === 'paylasildi') return !!g.muhasebe_paylasim
      if (filtreMuhasebe === 'paylasilmadi') return !g.muhasebe_paylasim
      return true
    })
    .filter(g => {
      if (!filtreBaslangic && !filtreBitis) return true
      if (!g.tarih) return false
      if (filtreBaslangic && g.tarih < filtreBaslangic) return false
      if (filtreBitis && g.tarih > filtreBitis) return false
      return true
    })

  if (aramaMetni.trim()) {
    const q = aramaMetni.trim().toLocaleLowerCase('tr-TR')
    gorunenler = gorunenler.filter(g => {
      const odemeYapanMatch = (g.odeme_yapan_adi || '').toLocaleLowerCase('tr-TR').includes(q)
      const malikMatch = (g.malikler?.ad_soyad || '').toLocaleLowerCase('tr-TR').includes(q)
      const notMatch = (g.not_metni || '').toLocaleLowerCase('tr-TR').includes(q)
      const tahsilatMatch = (g.tahsilat_noktasi || '').toLocaleLowerCase('tr-TR').includes(q)
      const tutarMatch = (g.tutar ? String(g.tutar) : '').includes(q)
      const santiye = santiyeler.find(s => s.id === g.santiye_id)
      const santiyeMatch = santiye && (santiye.ad || '').toLocaleLowerCase('tr-TR').includes(q)
      return odemeYapanMatch || malikMatch || notMatch || tahsilatMatch || tutarMatch || santiyeMatch
    })
  }

  gorunenler.sort((a, b) => {
    if (siralama === 'islem_yeni') return new Date(b.tarih || 0) - new Date(a.tarih || 0)
    if (siralama === 'islem_eski') return new Date(a.tarih || 0) - new Date(b.tarih || 0)
    return 0
  })

  return (
    <div className="sayfa">
      <SayfaBaslik ikon="💰" baslik="Gelirler" altBaslik="Tahsilat, hakediş ve proje nakit akış takibi" />

      {/* SEKME SEÇİCİ (yönetici için) */}
      {yonetici && (
        <div className="gorunum-secici" style={{ marginBottom: 14 }}>
          <button className={sekme === 'gelir' ? 'secili-tab' : ''} onClick={() => setSekme('gelir')}>Nakit / Havale Girdileri</button>
          <button className={sekme === 'cek' ? 'secili-tab' : ''} onClick={() => setSekme('cek')}>Alınan Çek Girdileri</button>
        </div>
      )}

      {sekme === 'cek' && yonetici ? (
        <Cekler yon="alinan" />
      ) : (
        <>
          {/* YENİ GELİR EKLEME ALANI */}
          <div className="ekleme-kutusu" style={{ marginBottom: 16 }}>
            <select value={santiyeId} onChange={(e) => { 
              const sId = e.target.value
              setSantiyeId(sId)
              setMalikId('')
              const sObj = (santiyeler || []).find(s => s.id === sId)
              if (sObj && isOtoparkSantiye(sObj.ad)) {
                setHarcTuru('otopark')
              } else {
                setHarcTuru('genel')
              }
            }}>
              {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
            </select>

            {!isDevletDestegi ? (
              <>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select style={{ flex: 1, margin: 0 }} value={malikId} onChange={(e) => malikSecildi(e.target.value)}>
                    <option value="">Malik seç (opsiyonel)...</option>
                    {malikleriSantiyeyeGoreFiltrele(santiyeId).map((m) => <option key={m.id} value={m.id}>{m.ad_soyad}</option>)}
                  </select>
                  <button type="button" onClick={() => setYeniMalikAcik(!yeniMalikAcik)} style={{ padding: '8px 12px', background: '#f0f0ed', border: '1px solid #D3D1C7', borderRadius: 6, cursor: 'pointer', flexShrink: 0, fontWeight: 700, color: '#5F5E5A' }} title="Yeni Malik Ekle">
                    + Ekle
                  </button>
                </div>

                {yeniMalikAcik && (
                  <div style={{ background: '#F8F7F2', border: '1px solid #D3D1C7', padding: 12, borderRadius: 8, marginBottom: 12, marginTop: -6 }}>
                    <p style={{ margin: '0 0 10px 0', fontSize: 13, fontWeight: 700, color: '#2C3E50' }}>Yeni Malik Ekle</p>
                    <input type="text" placeholder="Ad Soyad *" value={yeniMalikAd} onChange={(e) => setYeniMalikAd(e.target.value)} style={{ marginBottom: 8 }} />
                    <input type="text" placeholder="Telefon" value={yeniMalikTelefon} onChange={(e) => setYeniMalikTelefon(e.target.value)} style={{ marginBottom: 8 }} />
                    <div className="ekleme-satiri-2" style={{ marginBottom: 8 }}>
                      <input type="text" placeholder="Mesken Türü (Daire vb.)" value={yeniMalikMeskenTuru} onChange={(e) => setYeniMalikMeskenTuru(e.target.value)} />
                      <input type="text" placeholder="Daire No" value={yeniMalikDaireNo} onChange={(e) => setYeniMalikDaireNo(e.target.value)} />
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" onClick={() => setYeniMalikAcik(false)} style={{ flex: 1, padding: '8px', background: '#e0ded6', border: 'none', borderRadius: 6, cursor: 'pointer', color: '#5F5E5A', fontWeight: 600 }}>Vazgeç</button>
                      <button type="button" onClick={malikEkleHizli} disabled={yukleniyor} style={{ flex: 1, padding: '8px', background: '#0F6E56', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>{yukleniyor ? 'Kaydediliyor...' : 'Kaydet'}</button>
                    </div>
                  </div>
                )}

                <CariAramaSecici
                  deger={odemeYapanAdi}
                  onDegisti={cariSecildi}
                  placeholder="Cari / Ortak Ara (opsiyonel)..."
                />

                <input type="text" placeholder="Ödeme yapanın adı" value={odemeYapanAdi} onChange={(e) => setOdemeYapanAdi(e.target.value)} />
              </>
            ) : (
              <div style={{ background: '#E0F2FE', border: '1px solid #7DD3FC', borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: '#0369A1' }}>🏛️ Ödeyen Cari (Otomatik):</span>
                <strong style={{ fontSize: 13.5, color: '#0C4A6E' }}>{YARISI_BIZDEN_CARI_AD}</strong>
                <span style={{ fontSize: 11, color: '#0369A1' }}>Malik seçilmez; bu tahsilat doğrudan &ldquo;{YARISI_BIZDEN_CARI_AD}&rdquo; carisine işlenir.</span>
              </div>
            )}

            <div className="ekleme-satiri-2">
              <input type="text" placeholder="Tahsilat tutarı (₺)..." value={tutar} onChange={(e) => setTutar(formatInputTutar(e.target.value))} onKeyDown={sadeceSayiTuslari} />
              <select value={tahsilatNoktasi} onChange={(e) => setTahsilatNoktasi(e.target.value)}>
                {TAHSILAT_NOKTALARI.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            
            <div>
              <label style={{ fontSize: 11, color: '#5F5E5A', marginBottom: 2, display: 'block' }}>Tarih</label>
              <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} />
            </div>

            <textarea
              placeholder="Not (opsiyonel)..."
              value={notMetni}
              onChange={(e) => setNotMetni(e.target.value)}
              rows={2}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #D3D1C7', fontSize: 13, fontFamily: 'inherit', resize: 'vertical' }}
            />

            {/* Belge yükleme alanı — clipboard paste destekli */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
              <label style={{ fontSize: 12, color: '#5F5E5A', fontWeight: 600 }}>Fiş / Fatura / Görsel Ekle:</label>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="dosya-buton" style={{ flex: 1 }}>
                  🖼️ {belge ? belge.name.slice(0, 22) : 'Arşivden Seç'}
                  <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { setBelge(e.target.files[0]); e.target.value = '' }} />
                </label>
                <button type="button" onClick={() => setTarayiciHedef({ onTarandi: (file) => setBelge(file) })} style={{ padding: '8px 10px', background: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4', borderRadius: 6, fontSize: 12.5, cursor: 'pointer', fontWeight: 700 }}>
                  📄 Belge Tara
                </button>
                <button type="button" onClick={panodanYapistir} style={{ padding: '8px 12px', background: '#e6f0ff', color: '#0056b3', border: 'none', borderRadius: 6, fontSize: 13, cursor: 'pointer', fontWeight: 500 }}>
                  📋 Yapıştır
                </button>
                {belge && (
                  <button type="button" onClick={() => setBelge(null)} style={{ padding: '6px 10px', background: '#ffe6e6', color: '#d9534f', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}>
                    ✕
                  </button>
                )}
              </div>
              <p style={{ fontSize: 11, color: '#888780', margin: 0 }}>💡 Görüntü kopyaladıktan sonra Ctrl+V ile de yapıştırabilirsiniz.</p>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, marginBottom: 4, cursor: 'pointer', background: gecmisDonemMi ? '#FEF3C7' : '#F8F9FA', padding: '10px 12px', borderRadius: 8, border: `1px solid ${gecmisDonemMi ? '#F59E0B' : '#E2E8F0'}` }}>
              <input type="checkbox" checked={gecmisDonemMi} onChange={(e) => setGecmisDonemMi(e.target.checked)} style={{ width: 16, height: 16, accentColor: '#D97706', cursor: 'pointer' }} />
              <div>
                <span style={{ fontSize: 13, fontWeight: 700, color: gecmisDonemMi ? '#B45309' : '#475569', display: 'block' }}>Geçmiş Dönem (Devir) Tahsilatıdır</span>
                <span style={{ fontSize: 11, color: '#64748B' }}>İşaretlerseniz bu tutar sadece bakiyeden düşer, güncel kasa ve banka toplamlarına <b>eklenmez</b>.</span>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: isVergiHarc ? 6 : 12, cursor: 'pointer', background: isVergiHarc ? '#F3E8FF' : '#F8F9FA', padding: '10px 12px', borderRadius: 8, border: `1px solid ${isVergiHarc ? '#A855F7' : '#E2E8F0'}` }}>
              <input type="checkbox" checked={isVergiHarc} onChange={(e) => {
                const checked = e.target.checked
                setIsVergiHarc(checked)
                const seciliAd = santiyeler.find(s => s.id === santiyeId)?.ad || ''
                if (checked && isOtoparkSantiye(seciliAd)) {
                  setHarcTuru('otopark')
                }
              }} style={{ width: 16, height: 16, accentColor: '#9333EA', cursor: 'pointer' }} />
              <div>
                <span style={{ fontSize: 13, fontWeight: 700, color: isVergiHarc ? '#7E22CE' : '#475569', display: 'block' }}>Vergi / Harç Ödemesidir</span>
                <span style={{ fontSize: 11, color: '#64748B' }}>İşaretlerseniz bu tutar ana projeye ait 'Kalan Bakiye'den <b>düşülmez</b>.</span>
              </div>
            </label>

            {isVergiHarc && (
              <div style={{ marginLeft: 20, marginBottom: 12, display: 'flex', gap: 14, alignItems: 'center', background: '#FAF5FF', padding: '8px 14px', borderRadius: 8, border: '1px solid #E9D5FF' }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#6B21A8' }}>Harç Türü:</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
                  <input type="radio" name="harcTuru" checked={harcTuru === 'genel'} onChange={() => setHarcTuru('genel')} />
                  📑 Genel Vergi / Harç
                </label>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, fontWeight: 700, color: '#0369A1', cursor: 'pointer' }}>
                  <input type="radio" name="harcTuru" checked={harcTuru === 'otopark'} onChange={() => setHarcTuru('otopark')} />
                  🚗 Otopark Harcı
                </label>
              </div>
            )}

            {/* Yarısı Bizden (Devlet Desteği) Seçeneği */}
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer', background: isDevletDestegi ? '#E0F2FE' : '#F8F9FA', padding: '10px 12px', borderRadius: 8, border: `1px solid ${isDevletDestegi ? '#0284C7' : '#E2E8F0'}` }}>
              <input
                type="checkbox"
                checked={isDevletDestegi}
                onChange={(e) => {
                  const val = e.target.checked
                  setIsDevletDestegi(val)
                  if (val) {
                    setTahsilatNoktasi('Ruha Emlak Bank')
                    setMalikId('')
                    setYeniMalikAcik(false)
                    setSecilenCariId(null)
                    setOdemeYapanAdi(YARISI_BIZDEN_CARI_AD)
                  } else if (odemeYapanAdi === YARISI_BIZDEN_CARI_AD) {
                    setOdemeYapanAdi('')
                    setSecilenCariId(null)
                  }
                }}
                style={{ width: 16, height: 16, accentColor: '#0284C7', cursor: 'pointer' }}
              />
              <div>
                <span style={{ fontSize: 13, fontWeight: 700, color: isDevletDestegi ? '#0369A1' : '#475569', display: 'block' }}>🏛️ Yarısı Bizden (Devlet Desteği) Ödemesidir</span>
                <span style={{ fontSize: 11, color: '#64748B' }}>İşaretlerseniz 'Ruha Emlak Bank' kasasına girer, malik borcundan mükerrer düşmez ve tutar eşleştiğinde <b>Yarısı Bizden</b> takibine tik atılır.</span>
              </div>
            </label>

            {isDevletDestegi && (
              <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', padding: 10, borderRadius: 8, marginBottom: 12 }}>
                {(() => {
                  const seciliSantiyeDevletDestegi = malikler
                    .filter((m) => m.santiye_id === santiyeId)
                    .reduce((toplam, m) => toplam + Number(m.devlet_destegi || 0), 0)
                  return (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#0369A1' }}>🏛️ Aşama / Hakediş Seçimi:</span>
                        <span style={{ fontSize: 11, color: '#5F5E5A' }}>Toplam Destek: <b>{paraFormatla(seciliSantiyeDevletDestegi)} ₺</b></span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 6 }}>
                        {ASAMALAR_YARISI_BIZDEN.map((a) => {
                          const asamaTutari = Math.round(seciliSantiyeDevletDestegi * a.yuzde)
                          const secili = devletDestegiAsama === a.anahtar
                          return (
                            <button
                              key={a.anahtar}
                              type="button"
                              onClick={() => {
                                if (secili) {
                                  setDevletDestegiAsama('')
                                } else {
                                  setDevletDestegiAsama(a.anahtar)
                                  if (asamaTutari > 0) setTutar(formatInputTutar(asamaTutari))
                                  if (!notMetni) setNotMetni(`${a.etiket} (${a.aciklama}) Hakedişi`)
                                }
                              }}
                              style={{
                                padding: '6px 8px',
                                borderRadius: 6,
                                border: `1px solid ${secili ? '#0284C7' : '#BAE6FD'}`,
                                background: secili ? '#0284C7' : '#FFFFFF',
                                color: secili ? '#FFFFFF' : '#0369A1',
                                fontSize: 11,
                                cursor: 'pointer',
                                textAlign: 'center',
                                fontWeight: secili ? 700 : 500,
                              }}
                            >
                              <div>{a.etiket}</div>
                              <div style={{ fontSize: 10, opacity: 0.9 }}>{paraFormatla(asamaTutari)} ₺</div>
                            </button>
                          )
                        })}
                      </div>
                      <p style={{ fontSize: 11, color: '#0369A1', margin: '6px 0 0 0' }}>
                        💡 Bir aşamaya tıklayarak tutarı otomatik doldurabilir veya serbest tutar yazabilirsiniz. Tutar eşleştiğinde aşamaya otomatik onay tiki atılır.
                      </p>
                    </>
                  )
                })()}
              </div>
            )}

            <button className="ekle-buton-genis" onClick={gelirEkle} disabled={yukleniyor} style={{ marginTop: 8 }}>
              {yukleniyor ? 'Ekleniyor...' : 'Geliri kaydet'}
            </button>
          </div>

          {/* HIZLI ARAMA ÇUBUĞU */}
          <div style={{
            position: 'relative',
            marginBottom: 10,
            display: 'flex',
            alignItems: 'center',
            background: '#ffffff',
            borderRadius: 10,
            border: '1.5px solid #CBD5E1',
            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
            padding: '2px 10px'
          }}>
            <span style={{ fontSize: 16, marginRight: 8, color: '#64748B' }}>🔍</span>
            <input
              type="text"
              value={aramaMetni}
              onChange={(e) => setAramaMetni(e.target.value)}
              placeholder="Gelirlerde ara (ödeyen, malik, not, tahsilat noktası, tutar, şantiye...)"
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                padding: '9px 0',
                fontSize: 13.5,
                background: 'transparent',
                color: '#1E293B'
              }}
            />
            {aramaMetni && (
              <button
                type="button"
                onClick={() => setAramaMetni('')}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#94A3B8',
                  fontSize: 14,
                  cursor: 'pointer',
                  padding: '4px 6px',
                  fontWeight: 'bold'
                }}
                title="Aramayı Temizle"
              >
                ✕
              </button>
            )}
          </div>

          {/* FİLTRE VE SIRALAMA ALANI */}
          <div style={{ marginBottom: 14 }}>
            <button className="ekle-buton-genis" onClick={() => setFiltreAcik(!filtreAcik)}>
              {filtreAcik ? 'Filtreleri Gizle' : (
                (filtreSantiye !== 'hepsi' || filtreTahsilat !== 'hepsi' || filtreMalik !== 'hepsi' || filtreMuhasebe !== 'hepsi' || filtreBaslangic || filtreBitis)
                  ? 'Filtreleri & Sıralamayı Göster (Aktif Filtre Var)'
                  : 'Filtreleri & Sıralamayı Göster'
              )}
            </button>
          </div>

          {filtreAcik && (
            <div className="ekleme-kutusu" style={{ marginBottom: 15, background: '#fdfdfd' }}>
              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Sıralama</p>
              <select value={siralama} onChange={(e) => setSiralama(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="islem_yeni">İşlem Tarihi (Yakından → Uzağa)</option>
                <option value="islem_eski">İşlem Tarihi (Uzaktan → Yakına)</option>
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Paylaşım Durumu</p>
              <select value={filtreMuhasebe} onChange={(e) => setFiltreMuhasebe(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tümü</option>
                <option value="paylasildi">✅ Paylaşıldı</option>
                <option value="paylasilmadi">⏳ Paylaşılmadı</option>
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Şantiye Filtresi</p>
              <select value={filtreSantiye} onChange={(e) => setFiltreSantiye(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tüm Şantiyeler</option>
                {santiyeler.map(s => <option key={s.id} value={s.id}>{s.ad}</option>)}
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Tahsilat Noktası Filtresi</p>
              <select value={filtreTahsilat} onChange={(e) => setFiltreTahsilat(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tüm Noktalar</option>
                {TAHSILAT_NOKTALARI.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Malik Filtresi</p>
              <select value={filtreMalik} onChange={(e) => setFiltreMalik(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tüm Malikler</option>
                {[...malikler].sort((a, b) => a.ad_soyad.localeCompare(b.ad_soyad)).map(m => (
                  <option key={m.id} value={m.id}>{m.ad_soyad}</option>
                ))}
                <option value="yok">Malik Belirtilmeyenler</option>
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Tarih Aralığı</p>
              <div className="ekleme-satiri-2">
                <input type="date" value={filtreBaslangic} onChange={(e) => setFiltreBaslangic(e.target.value)} />
                <input type="date" value={filtreBitis} onChange={(e) => setFiltreBitis(e.target.value)} />
              </div>
              {(filtreBaslangic || filtreBitis || filtreMuhasebe !== 'hepsi' || filtreSantiye !== 'hepsi' || filtreTahsilat !== 'hepsi' || filtreMalik !== 'hepsi') && (
                <button
                  onClick={() => {
                    setFiltreBaslangic('')
                    setFiltreBitis('')
                    setFiltreMuhasebe('hepsi')
                    setFiltreSantiye('hepsi')
                    setFiltreTahsilat('hepsi')
                    setFiltreMalik('hepsi')
                  }}
                  style={{ marginTop: 8, fontSize: 12, background: 'transparent', border: 'none', color: '#0F6E56', cursor: 'pointer', padding: 0 }}
                >
                  Filtreleri temizle
                </button>
              )}
            </div>
          )}

          {/* LİSTE */}
          <div className="liste">
            {gorunenler.map((g) => (
              <div key={g.id} className="kart">
                {duzenlenenId === g.id && yonetici ? (
                  /* DÜZENLEME MODU */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <input type="text" value={duzOdemeYapan} onChange={(e) => setDuzOdemeYapan(e.target.value)} placeholder="Ödeme yapan" />
                    <div className="ekleme-satiri-2">
                      <input type="text" value={duzTutar} onChange={(e) => setDuzTutar(formatInputTutar(e.target.value))} placeholder="Tutar" onKeyDown={sadeceSayiTuslari} />
                      <select value={duzTahsilatNoktasi} onChange={(e) => setDuzTahsilatNoktasi(e.target.value)}>
                        <option value="">Tahsilat Noktası Seç...</option>
                        {TAHSILAT_NOKTALARI.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <input type="date" value={duzTarih} onChange={(e) => setDuzTarih(e.target.value)} />
                    <textarea value={duzNot} onChange={(e) => setDuzNot(e.target.value)} placeholder="Not" rows={2} style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #D3D1C7', fontSize: 13, fontFamily: 'inherit', resize: 'vertical' }} />
                    
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', background: duzGecmisDonemMi ? '#FEF3C7' : '#f9f9f9', padding: '6px 8px', borderRadius: 6, border: `1px solid ${duzGecmisDonemMi ? '#F59E0B' : '#eee'}` }}>
                      <input type="checkbox" checked={duzGecmisDonemMi} onChange={(e) => setDuzGecmisDonemMi(e.target.checked)} style={{ width: 14, height: 14, accentColor: '#D97706' }} />
                      <span style={{ fontSize: 12, fontWeight: duzGecmisDonemMi ? 600 : 400, color: duzGecmisDonemMi ? '#B45309' : '#555' }}>Geçmiş Dönem Tahsilatıdır (Kasa etkilenmez)</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', background: duzIsVergiHarc ? '#F3E8FF' : '#f9f9f9', padding: '6px 8px', borderRadius: 6, border: `1px solid ${duzIsVergiHarc ? '#A855F7' : '#eee'}` }}>
                      <input type="checkbox" checked={duzIsVergiHarc} onChange={(e) => setDuzIsVergiHarc(e.target.checked)} style={{ width: 14, height: 14, accentColor: '#9333EA' }} />
                      <span style={{ fontSize: 12, fontWeight: duzIsVergiHarc ? 600 : 400, color: duzIsVergiHarc ? '#7E22CE' : '#555' }}>Vergi / Harç Ödemesidir</span>
                    </label>

                    {duzIsVergiHarc && (
                      <div style={{ marginLeft: 16, display: 'flex', gap: 10, alignItems: 'center', background: '#FAF5FF', padding: '6px 10px', borderRadius: 6, border: '1px solid #E9D5FF' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, color: '#6B21A8' }}>Tür:</span>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
                          <input type="radio" name={`duzHarcTuru-${g.id}`} checked={duzHarcTuru === 'genel'} onChange={() => setDuzHarcTuru('genel')} />
                          📑 Genel
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, color: '#0369A1', cursor: 'pointer' }}>
                          <input type="radio" name={`duzHarcTuru-${g.id}`} checked={duzHarcTuru === 'otopark'} onChange={() => setDuzHarcTuru('otopark')} />
                          🚗 Otopark
                        </label>
                      </div>
                    )}

                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', background: duzIsDevletDestegi ? '#E0F2FE' : '#f9f9f9', padding: '6px 8px', borderRadius: 6, border: `1px solid ${duzIsDevletDestegi ? '#0284C7' : '#eee'}` }}>
                      <input
                        type="checkbox"
                        checked={duzIsDevletDestegi}
                        onChange={(e) => {
                          const val = e.target.checked
                          setDuzIsDevletDestegi(val)
                          if (val) {
                            setDuzTahsilatNoktasi('Ruha Emlak Bank')
                            setDuzOdemeYapan(YARISI_BIZDEN_CARI_AD)
                          }
                        }}
                        style={{ width: 14, height: 14, accentColor: '#0284C7' }}
                      />
                      <span style={{ fontSize: 12, fontWeight: duzIsDevletDestegi ? 600 : 400, color: duzIsDevletDestegi ? '#0369A1' : '#555' }}>🏛️ Yarısı Bizden (Devlet Desteği) Ödemesidir</span>
                    </label>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <label className="dosya-buton" style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}>
                        🖼️ {duzYeniBelge ? duzYeniBelge.name.slice(0, 18) : 'Arşivden Seç'}
                        <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { setDuzYeniBelge(e.target.files?.[0] || null); e.target.value = '' }} />
                      </label>
                      <button type="button" onClick={() => setTarayiciHedef({ onTarandi: (file) => setDuzYeniBelge(file) })} style={{ padding: '8px 10px', background: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                        📄 Tara
                      </button>
                      <button type="button" onClick={() => panodanGorselAl((file) => setDuzYeniBelge(file))} style={{ padding: '8px 10px', background: '#e6f0ff', color: '#0056b3', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                        📋 Yapıştır
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => { setDuzenlenenId(null); setDuzYeniBelge(null) }} style={{ flex: 1, padding: '8px', background: '#f0f0ed', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Vazgeç</button>
                      <button onClick={() => gelirDuzenle(g.id)} style={{ flex: 1, padding: '8px', background: '#0F6E56', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>Kaydet</button>
                    </div>
                  </div>
                ) : (
                  /* NORMAL GÖRÜNÜM */
                  <>
                    <div className="kart-ust">
                      <span className="kart-baslik">{g.odeme_yapan_adi || g.malikler?.ad_soyad || 'İsimsiz'}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span className="kart-tutar">{paraFormatla(g.tutar)} ₺</span>
                        {yonetici && (
                          <button className="sil-buton" onClick={() => {
                            setDuzenlenenId(g.id)
                            setDuzTutar(formatInputTutar(g.tutar))
                            setDuzTarih(g.tarih)
                            setDuzNot(g.not_metni || '')
                            setDuzOdemeYapan(g.odeme_yapan_adi || '')
                            setDuzTahsilatNoktasi(g.tahsilat_noktasi || 'Merkez Kasa')
                            setDuzGecmisDonemMi(g.tahsilat_noktasi === 'Geçmiş Dönem (Devir)')
                            const sAd = g.santiyeler?.ad || santiyeler.find(s => s.id === g.santiye_id)?.ad || ''
                            setDuzIsVergiHarc(!!g.is_vergi_harc || !!g.is_otopark_harci)
                            setDuzHarcTuru(isOtoparkHarcOdeme(g, sAd) ? 'otopark' : 'genel')
                            setDuzIsDevletDestegi(!!g.is_devlet_destegi)
                            setDuzDevletDestegiAsama(g.devlet_destegi_asama || '')
                          }} aria-label="Düzenle">✎</button>
                        )}
                        <input
                          type="file"
                          id={`gorsel-sec-glr-${g.id}`}
                          accept="image/*,application/pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => sonradanBelgeEkle(g, e.target.files[0])}
                        />
                        <button className="sil-buton" onClick={() => document.getElementById(`gorsel-sec-glr-${g.id}`).click()} aria-label="Görsel Ekle/Değiştir" title="Görsel Ekle/Değiştir">🖼️</button>
                        <button className="sil-buton" onClick={() => gelirSil(g.id)} aria-label="Sil">🗑</button>
                      </div>
                    </div>
                    <div className="etiket-satiri">
                      <span className="etiket etiket-vurgu">{g.santiyeler?.ad}</span>
                      <span className="etiket">{new Date(g.tarih).toLocaleDateString('tr-TR')}</span>
                      {g.tahsilat_noktasi && <span className="etiket" style={{ background: '#E3F2FD', color: '#1976D2', border: '1px solid #BBDEFB' }}>📍 {g.tahsilat_noktasi}</span>}
                      {g.is_devlet_destegi && (
                        <span className="etiket" style={{ background: '#E0F2FE', color: '#0369A1', border: '1px solid #BAE6FD', fontWeight: 600 }}>
                          🏛 Yarısı Bizden {g.devlet_destegi_asama ? `(${ASAMALAR_YARISI_BIZDEN.find(a => a.anahtar === g.devlet_destegi_asama)?.etiket || ''})` : ''}
                        </span>
                      )}
                      {g.is_vergi_harc && (
                        isOtoparkHarcOdeme(g, g.santiyeler?.ad) ? (
                          <span className="etiket" style={{ background: '#E0F2FE', color: '#0369A1', border: '1px solid #BAE6FD', fontWeight: 600 }}>🚗 Otopark Harcı</span>
                        ) : (
                          <span className="etiket" style={{ background: '#F3E8FF', color: '#7E22CE', border: '1px solid #D8B4FE', fontWeight: 600 }}>🏛 Vergi / Harç</span>
                        )
                      )}
                    </div>
                    {g.not_metni && <p className="not-icerik" style={{ marginTop: 6 }}>{g.not_metni}</p>}

                    {g.belge_url && (
                      <div style={{ marginTop: 8 }}>
                        {g.belge_url.toLowerCase().includes('.pdf') ? (
                          <a href={getGoogleDriveViewUrl(g.belge_url)} target="_blank" rel="noopener noreferrer" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', backgroundColor: '#F1EFE8', borderRadius: 6, textDecoration: 'none', color: '#2C3E50', fontWeight: 500, fontSize: 13, border: '1px solid #D3D1C7' }}>
                            📄 PDF Belgesini Aç / Görüntüle
                          </a>
                        ) : (
                          <a href={getGoogleDriveViewUrl(g.belge_url)} target="_blank" rel="noopener noreferrer">
                            <img 
                              src={getGoogleDriveInlineImageUrl(g.belge_url)} 
                              alt="Gelir Belgesi" 
                              style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 6, border: '1px solid #d3d1c7' }} 
                              onError={(e) => {
                                e.target.style.display = 'none'
                                if (e.target.nextElementSibling) e.target.nextElementSibling.style.display = 'flex'
                              }}
                            />
                            <div style={{ display: 'none', alignItems: 'center', gap: 8, padding: '8px 12px', backgroundColor: '#F1EFE8', borderRadius: 6, color: '#2C3E50', fontWeight: 500, fontSize: 13, border: '1px solid #D3D1C7' }}>
                              📄 Belgeyi Görüntüle
                            </div>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Grup Bazlı WhatsApp Paylaşım & Sayacı */}
                    {(() => {
                      const wpSayi = muhasebeGrupSayisiGetir(paylasimSayaclari, `gelir-${g.id}`, wpGruplar)
                      const grupOzeti = paylasimGrupOzetGetir(paylasimSayaclari, `gelir-${g.id}`, wpGruplar)
                      const paylasildiMi = wpSayi > 0 || !!g.muhasebe_paylasim
                      const ozetMetin = grupOzeti.length > 0
                        ? grupOzeti.map((gr) => `${gr.ikon || '💬'} ${gr.ad}: ${gr.count}x`).join(' • ')
                        : 'WhatsApp grubu seçerek paylaş'
                      return (
                        <button
                          onClick={() => setPaylasModalKayit(g)}
                          title={ozetMetin}
                          style={{
                            marginTop: 10,
                            width: '100%',
                            padding: '8px 12px',
                            background: paylasildiMi ? '#15803D' : '#25D366',
                            color: '#fff',
                            border: 'none',
                            borderRadius: 6,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 12,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 6,
                          }}
                        >
                          {paylasildiMi
                            ? `✅ Paylaşıldı${wpSayi > 0 ? ` (${wpSayi}x)` : ''} • 💬 Tekrar Paylaş`
                            : '💬 WhatsApp ile Paylaş'}
                        </button>
                      )
                    })()}
                  </>
                )}
              </div>
            ))}
            {gorunenler.length === 0 && <BosDurum ikon="💰" baslik="Kayıt Bulunamadı" aciklama="Seçili filtre veya arama kriterlerine uygun gelir kaydı bulunmuyor." />}
          </div>
        </>
      )}
      <BelgeTarayici
        acik={Boolean(tarayiciHedef)}
        onKapat={() => setTarayiciHedef(null)}
        onTarandi={(file) => {
          tarayiciHedef?.onTarandi?.(file)
          setTarayiciHedef(null)
        }}
      />
      <MobilPanoYapistirModal
        acik={Boolean(panoModalHedef)}
        onKapat={() => setPanoModalHedef(null)}
        onGorsel={(file) => {
          panoModalHedef?.onGorsel?.(file)
          setPanoModalHedef(null)
        }}
      />
      <WhatsappGrupPaylasModal
        acik={Boolean(paylasModalKayit)}
        onKapat={() => setPaylasModalKayit(null)}
        kayitKey={paylasModalKayit ? `gelir-${paylasModalKayit.id}` : ''}
        kayitBaslik={paylasModalKayit ? `${paylasModalKayit.odeme_yapan_adi || paylasModalKayit.malikler?.ad_soyad || 'Gelir'} — ${paraFormatla(paylasModalKayit.tutar)} ₺` : ''}
        gruplar={wpGruplar}
        onGruplarDegisti={(yeni) => setWpGruplar(yeni)}
        paylasimSayaclari={paylasimSayaclari}
        onGrupSecildi={(grup) => {
          if (paylasModalKayit) gelirPaylas(paylasModalKayit, grup)
        }}
      />
    </div>
  )
}