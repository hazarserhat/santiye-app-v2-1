import { useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useSite } from '../context/SiteContext'
import { useAuth } from '../context/AuthContext'
import Cekler from './Cekler'
import PlanlananOdemeler from './PlanlananOdemeler'
import OdemeVaatleri from './OdemeVaatleri'
import { paraFormatla, sadeceSayiTuslari, formatInputTutar, temizleTutar } from '../lib/format'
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
import { uploadToGoogleDrive, moveToSilinenler, getGoogleDriveInlineImageUrl, getGoogleDriveViewUrl } from '../lib/googleDrive'
import { SayfaBaslik, BosDurum } from '../components/OrtakBilesenler'

const bugun = () => new Date().toISOString().slice(0, 10)

export default function Masraflar() {
  const { aktifSantiye, santiyeler } = useSite()
  const { profile } = useAuth()
  const yonetici = profile?.rol === 'yonetici' || profile?.rol === 'koordinator'
  const [sekme, setSekme] = useState('masraf') // 'masraf' | 'cek' | 'planli' | 'vaat'

  // Yüzde ve Meblağ Dağılım Yardımcı Fonksiyonları
  const handleDagilimDegisimi = (liste, setListe, index, field, value, genelTutarStr) => {
    const yeniListe = [...liste]
    const globalTutarNum = Number(temizleTutar(genelTutarStr)) || 0
    const item = { ...yeniListe[index] }

    if (field === 'yuzde') {
      item.yuzde = value
      if (globalTutarNum > 0 && value !== '') {
        const yNum = Number(value.replace(',', '.'))
        if (!isNaN(yNum)) {
          item.miktar_gosterim = ((globalTutarNum * yNum) / 100).toFixed(2)
        }
      } else {
        item.miktar_gosterim = ''
      }
    } else if (field === 'miktar') {
      item.miktar_gosterim = value
      if (globalTutarNum > 0 && value !== '') {
        const mNum = Number(value.replace(',', '.'))
        if (!isNaN(mNum)) {
          item.yuzde = ((mNum / globalTutarNum) * 100).toFixed(2).replace(/\.00$/, '')
        }
      } else {
        item.yuzde = ''
      }
    }
    yeniListe[index] = item
    setListe(yeniListe)
  }

  const handleSantiyeEkle = (liste, setListe) => {
    setListe([...liste, { santiye_id: '', yuzde: '', miktar_gosterim: '' }])
  }

  const [masraflar, setMasraflar] = useState([])
  const [kullanicilar, setKullanicilar] = useState([])
  const [kategoriler, setKategoriler] = useState([])
  const [odemeYontemleri, setOdemeYontemleri] = useState([])
  const [taseronlar, setTaseronlar] = useState([])

  // Filtre ve Sıralama State'leri
  const [aramaMetni, setAramaMetni] = useState('')
  const [filtreCari, setFiltreCari] = useState('hepsi')
  const [filtreSantiye, setFiltreSantiye] = useState('hepsi')
  const [filtreOdemeYontemi, setFiltreOdemeYontemi] = useState('hepsi')
  const [filtreKullanici, setFiltreKullanici] = useState('hepsi')
  const [filtreMuhasebe, setFiltreMuhasebe] = useState('hepsi')
  const [filtreBaslangic, setFiltreBaslangic] = useState('')
  const [filtreBitis, setFiltreBitis] = useState('')
  const [filtreAcik, setFiltreAcik] = useState(false)
  const [siralama, setSiralama] = useState('kayit_yeni')

  const [yukleniyor, setYukleniyor] = useState(false)
  const [baslik, setBaslik] = useState('')
  const [odenenKisi, setOdenenKisi] = useState('')
  const [secilenCariId, setSecilenCariId] = useState(null)
  const [aciklama, setAciklama] = useState('')
  const [tutar, setTutar] = useState('')
  const [kategoriId, setKategoriId] = useState('')
  const [odemeYontemiId, setOdemeYontemiId] = useState('')
  const [taksitSayisi, setTaksitSayisi] = useState(1)
  const [harcamaTarihi, setHarcamaTarihi] = useState(bugun())
  const [fotograf, setFotograf] = useState(null)
  const [dinliyor, setDinliyor] = useState(false)
  const [secilenSantiyeId, setSecilenSantiyeId] = useState('')
  const [cokluSantiyeAcik, setCokluSantiyeAcik] = useState(false)
  const [santiyeDagilimi, setSantiyeDagilimi] = useState([{ santiye_id: '', yuzde: '' }])

  const seciliYontem = odemeYontemleri.find(o => o.id === odemeYontemiId)
  const isKrediKarti = seciliYontem && seciliYontem.ad.toLowerCase().includes('kart')

  // Düzenleme State'leri
  const [duzenlenenId, setDuzenlenenId] = useState(null)
  const [duzBaslik, setDuzBaslik] = useState('')
  const [duzTutar, setDuzTutar] = useState('')
  const [duzHarcamaTarihi, setDuzHarcamaTarihi] = useState('')
  const [duzAciklama, setDuzAciklama] = useState('')
  const [duzOdenenKisi, setDuzOdenenKisi] = useState('')
  const [duzKategoriId, setDuzKategoriId] = useState('')
  const [duzOdemeYontemiId, setDuzOdemeYontemiId] = useState('')
  const [duzCariId, setDuzCariId] = useState(null)
  const [duzSantiyeId, setDuzSantiyeId] = useState('')
  const [duzCokluSantiyeAcik, setDuzCokluSantiyeAcik] = useState(false)
  const [duzSantiyeDagilimi, setDuzSantiyeDagilimi] = useState([])
  const [duzYeniFotograf, setDuzYeniFotograf] = useState(null)
  const [paylasimSayaclari, setPaylasimSayaclari] = useState({})
  const [wpGruplar, setWpGruplar] = useState(VARSAYILAN_WP_GRUPLAR)
  const [paylasModalKayit, setPaylasModalKayit] = useState(null)
  const [tarayiciHedef, setTarayiciHedef] = useState(null)
  const [panoModalHedef, setPanoModalHedef] = useState(null)

  useEffect(() => {
    const globalTutarNum = Number(temizleTutar(tutar)) || 0
    if (globalTutarNum > 0) {
      setSantiyeDagilimi(prev => prev.map(d => {
        if (d.yuzde) {
          const yNum = Number(d.yuzde.toString().replace(',', '.'))
          if (!isNaN(yNum)) return { ...d, miktar_gosterim: ((globalTutarNum * yNum) / 100).toFixed(2) }
        }
        return d
      }))
    }
  }, [tutar])

  useEffect(() => {
    const globalTutarNum = Number(temizleTutar(duzTutar)) || 0
    if (globalTutarNum > 0) {
      setDuzSantiyeDagilimi(prev => prev.map(d => {
        if (d.yuzde) {
          const yNum = Number(d.yuzde.toString().replace(',', '.'))
          if (!isNaN(yNum)) return { ...d, miktar_gosterim: ((globalTutarNum * yNum) / 100).toFixed(2) }
        }
        return d
      }))
    }
  }, [duzTutar])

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
            if (duzenlenenId) setDuzYeniFotograf(yeniDosya)
            else setFotograf(yeniDosya)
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

  const panodanYapistir = () => panodanGorselAl((file) => setFotograf(file))

  const pasteForMasraf = (id, mSantiyeId) => panodanGorselAl((file) => sonradanFotografEkle(id, file, mSantiyeId))

  useEffect(() => {
    if (aktifSantiye) setSecilenSantiyeId(aktifSantiye.id)
  }, [aktifSantiye])

  useEffect(() => {
    supabase.from('masraf_kategorileri').select('*').order('ad').then(({ data }) => {
      setKategoriler(data || [])
      if (data?.length) setKategoriId(data[0].id)
    })
    supabase.from('odeme_yontemleri').select('*').order('sira').then(async ({ data }) => {
      let tumu = data || []
      
      // 'Malikler Ödedi.' yoksa otomatik ekle
      const varMi = tumu.find(o => o.ad === 'Malikler Ödedi.')
      if (!varMi) {
        const { data: yeniData, error } = await supabase.from('odeme_yontemleri').insert([{ ad: 'Malikler Ödedi.', yonetici_gorebilir: true, sef_gorebilir: true, sira: 99 }]).select()
        if (yeniData && !error) {
          tumu = [...tumu, ...yeniData]
        }
      }

      const filtreli = profile?.rol === 'santiye_sefi' ? tumu.filter((o) => o.sef_gorebilir) : tumu.filter((o) => o.yonetici_gorebilir)
      setOdemeYontemleri(filtreli)
      if (filtreli.length) setOdemeYontemiId(filtreli[0].id)
    })
    supabase.from('profiles').select('*').then(({ data }) => setKullanicilar(data || []))
    supabase.from('taseronlar').select('*').then(({ data }) => setTaseronlar(data || []))
    masraflariYukle()
  }, [profile])

  const masraflariYukle = async () => {
    paylasimSayaclariYukle().then((h) => setPaylasimSayaclari(h || {}))
    wpGruplariYukle().then((g) => setWpGruplar(g || VARSAYILAN_WP_GRUPLAR))
    const { data } = await supabase
      .from('masraflar')
      .select('*, masraf_kategorileri(ad), odeme_yontemleri(ad), profiles(ad_soyad)')
    setMasraflar(data || [])
  }

  // Filtreleme ve Sıralama İşlemi
  let islenecekListe = [...masraflar]
    .filter(m => filtreCari === 'hepsi' || (filtreCari === 'yok' ? !m.cari_id : m.cari_id === filtreCari))
    .filter(m => filtreSantiye === 'hepsi' || (filtreSantiye === 'genel' ? !m.santiye_id : m.santiye_id === filtreSantiye))
    .filter(m => filtreOdemeYontemi === 'hepsi' || m.odeme_yontemi_id === filtreOdemeYontemi)
    .filter(m => filtreKullanici === 'hepsi' || m.ekleyen === filtreKullanici)
    .filter(m => {
      if (filtreMuhasebe === 'paylasildi') return !!m.muhasebe_paylasim
      if (filtreMuhasebe === 'paylasilmadi') return !m.muhasebe_paylasim
      return true
    })
    .filter(m => {
      if (!filtreBaslangic && !filtreBitis) return true
      if (!m.harcama_tarihi) return false
      if (filtreBaslangic && m.harcama_tarihi < filtreBaslangic) return false
      if (filtreBitis && m.harcama_tarihi > filtreBitis) return false
      return true
    })

  if (aramaMetni.trim()) {
    const q = aramaMetni.trim().toLocaleLowerCase('tr-TR')
    islenecekListe = islenecekListe.filter(m => {
      const baslikMatch = (m.baslik || '').toLocaleLowerCase('tr-TR').includes(q)
      const aciklamaMatch = (m.aciklama || '').toLocaleLowerCase('tr-TR').includes(q)
      const kisiMatch = (m.odenen_kisi || '').toLocaleLowerCase('tr-TR').includes(q)
      const kategoriMatch = (m.masraf_kategorileri?.ad || '').toLocaleLowerCase('tr-TR').includes(q)
      const odemeMatch = (m.odeme_yontemleri?.ad || '').toLocaleLowerCase('tr-TR').includes(q)
      const tutarMatch = (m.tutar ? String(m.tutar) : '').includes(q)
      const profilMatch = (m.profiles?.ad_soyad || '').toLocaleLowerCase('tr-TR').includes(q)
      let santiyeMatch = false
      if (m.santiye_id) {
        const s = santiyeler.find(x => x.id === m.santiye_id)
        if (s && (s.ad || '').toLocaleLowerCase('tr-TR').includes(q)) santiyeMatch = true
      }
      if (m.santiye_dagilimi && Array.isArray(m.santiye_dagilimi)) {
        for (const d of m.santiye_dagilimi) {
          const s = santiyeler.find(x => x.id === d.santiye_id)
          if (s && (s.ad || '').toLocaleLowerCase('tr-TR').includes(q)) {
            santiyeMatch = true
            break
          }
        }
      }
      return baslikMatch || aciklamaMatch || kisiMatch || kategoriMatch || odemeMatch || tutarMatch || profilMatch || santiyeMatch
    })
  }

  islenecekListe.sort((a, b) => {
    if (siralama === 'kayit_yeni') return new Date(b.kayit_tarihi || 0) - new Date(a.kayit_tarihi || 0)
    if (siralama === 'kayit_eski') return new Date(a.kayit_tarihi || 0) - new Date(b.kayit_tarihi || 0)
    if (siralama === 'harcama_yeni') return new Date(b.harcama_tarihi || 0) - new Date(a.harcama_tarihi || 0)
    if (siralama === 'harcama_eski') return new Date(a.harcama_tarihi || 0) - new Date(b.harcama_tarihi || 0)
    return 0
  })

  // Mobil mi masaüstü mü tespiti (touch destekli cihaz = mobil)
  const mobilCihaz = () => navigator.maxTouchPoints > 0

  // WhatsApp ile Görsel ve Metin Paylaşım Fonksiyonu (Hedef Grup Bazlı)
  const whatsappGorselliPaylas = async (m, grup = null) => {
    try {
      let santiyeMetni = ''
      if (m.santiye_dagilimi && m.santiye_dagilimi.length > 0) {
        santiyeMetni = '\n' + m.santiye_dagilimi.map((d, index) => {
          const s = santiyeler.find(x => x.id === d.santiye_id)
          return `-${index + 1}- ${s ? s.ad : 'Bilinmeyen'} % ${d.yuzde}`
        }).join('\n')
      } else {
        santiyeMetni = m.santiye_id ? (santiyeler.find((s) => s.id === m.santiye_id)?.ad || 'Şantiye') : 'Genel Gider'
      }

      const metin =
        `💰 *GİDER BİLDİRİMİ*\n` +
        `📌 *Başlık:* ${m.baslik}\n` +
        `💵 *Tutar:* ${paraFormatla(m.tutar)} ₺\n` +
        `🏗 *Şantiye:* ${santiyeMetni}\n` +
        `📁 *Kategori:* ${m.masraf_kategorileri?.ad || '—'}\n` +
        `💳 *Ödeme:* ${m.odeme_yontemleri?.ad || '—'}\n` +
        (m.taksit_sayisi && m.taksit_sayisi > 1 ? `🔄 *Taksit:* ${m.taksit_sayisi} Taksit\n` : '') +
        (m.odenen_kisi ? `👤 *Ödenen:* ${m.odenen_kisi}\n` : '') +
        `📅 *Tarih:* ${m.harcama_tarihi ? new Date(m.harcama_tarihi).toLocaleDateString('tr-TR') : '—'}\n` +
        (m.aciklama ? `📝 *Not:* ${m.aciklama}` : '')

      let dosyalar = []
      if (m.fotograf_url) {
        try {
          const fetchUrl = getGoogleDriveInlineImageUrl(m.fotograf_url)
          const response = await fetch(fetchUrl)
          const blob = await response.blob()
          let finalMimeType = blob.type
          if (!finalMimeType || finalMimeType.includes('octet-stream') || finalMimeType.includes('binary')) {
            finalMimeType = fetchUrl.toLowerCase().includes('pdf') ? 'application/pdf' : 'image/jpeg'
          }
          const uzanti = finalMimeType.includes('pdf') ? 'pdf' : 'jpg'
          const dosyaAdi = m.baslik ? `${m.baslik.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.${uzanti}` : `masraf_belgesi.${uzanti}`
          const file = new File([blob], dosyaAdi, { type: finalMimeType })
          dosyalar.push(file)
        } catch (fetchErr) {
          console.warn('Görsel fetch edilemedi, link ile paylaşılacak:', fetchErr)
        }
      }

      if (dosyalar.length > 0 && navigator.canShare && navigator.canShare({ files: dosyalar })) {
        await navigator.share({ title: 'Masraf Belgesi', text: metin, files: dosyalar })
      } else if (navigator.share) {
        const metinVeLink = metin + (m.fotograf_url ? `\n🔗 Belge: ${m.fotograf_url}` : '')
        await navigator.share({ title: 'Masraf Belgesi', text: metinVeLink })
      } else {
        const metinVeLink = metin + (m.fotograf_url ? `\n🔗 Belge: ${m.fotograf_url}` : '')
        window.open('https://wa.me/?text=' + encodeURIComponent(metinVeLink), '_blank')
      }

      const hedefGrupId = grup?.id || 'muhasebe'
      const muhasebeSayar = grup ? Boolean(grup.muhasebeSayar) : true
      const guncel = await paylasimSayacArtir(`gider-${m.id}`, profile?.ad_soyad || '', hedefGrupId)
      setPaylasimSayaclari(guncel)
      if (muhasebeSayar && !m.muhasebe_paylasim) {
        await muhasebePaylasimGuncelle(m.id, true)
      }
      setPaylasModalKayit(null)
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Paylaşım hatası:', err)
        alert('Paylaşım sırasında bir hata oluştu.')
      }
    }
  }

  const muhasebePaylasimGuncelle = async (id, deger) => {
    const { error } = await supabase.from('masraflar').update({ muhasebe_paylasim: deger }).eq('id', id)
    if (error) {
      alert("Durum güncellenirken veritabanı hatası oluştu. Lütfen sayfayı yenileyin.\nDetay: " + error.message)
      return
    }
    setMasraflar((onceki) => onceki.map((m) => m.id === id ? { ...m, muhasebe_paylasim: deger } : m))
  }

  const masrafEkle = async () => {
    if (!baslik.trim() || !tutar) return
    setYukleniyor(true)

    let finalCariId = secilenCariId
    if (!finalCariId && odenenKisi.trim()) {
      const isim = odenenKisi.trim()

      // Bayat local state yerine veritabanında canlı arama yap
      const { data: eslesenler } = await supabase
        .from('taseronlar')
        .select('*')
        .ilike('ad', isim)
        .limit(1)

      if (eslesenler && eslesenler.length > 0) {
        finalCariId = eslesenler[0].id
      } else {
        // Cari hesap hiç yoksa, gider eklerken otomatik oluştur
        const { data: yeniTaseron, error: yeniTaseronHata } = await supabase
          .from('taseronlar')
          .insert({ ad: isim, sef_gorunur: true })
          .select()
          .single()

        if (yeniTaseronHata) {
          console.error('Otomatik cari oluşturulamadı:', yeniTaseronHata.message)
        } else if (yeniTaseron) {
          finalCariId = yeniTaseron.id
          setTaseronlar((onceki) => [...onceki, yeniTaseron])
        }
      }
    }
    
    let finalDagilim = null
    if (cokluSantiyeAcik) {
      let toplamYuzde = 0
      for (const d of santiyeDagilimi) {
        toplamYuzde += Number(d.yuzde) || 0
        if (!d.santiye_id) { alert('Lütfen tüm şantiyeleri seçin.'); setYukleniyor(false); return }
      }
      if (Math.abs(toplamYuzde - 100) > 0.1) {
        alert('Şantiye yüzdeleri toplamı 100 olmalıdır. (Şu anki: ' + toplamYuzde.toFixed(2) + ')')
        setYukleniyor(false)
        return
      }
      finalDagilim = santiyeDagilimi.map(d => ({ santiye_id: d.santiye_id, yuzde: Number(d.yuzde) }))
    }
    
    let fotografUrl = null
    if (fotograf) {
      const seciliSantiye = santiyeler.find((s) => s.id === secilenSantiyeId)
      const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
      
      const seciliYontem = odemeYontemleri.find((o) => o.id === odemeYontemiId)
      const yontemAdi = seciliYontem ? seciliYontem.ad : 'Diger'
      
      const folderName = `Masraflar/${santiyeAdi}/${yontemAdi}`
      const adSoyad = `${baslik.substring(0, 30)}-${odenenKisi || 'Bilinmiyor'}`

      try {
        const driveSonuc = await uploadToGoogleDrive({
          file: fotograf,
          folderName,
          adSoyad,
          date: harcamaTarihi,
        })
        fotografUrl = driveSonuc.url
      } catch (err) {
        alert('Görsel Google Drive\'a yüklenemedi: ' + err.message)
        setYukleniyor(false)
        return
      }
    }

    const baseTutar = temizleTutar(tutar)
    const adet = (isKrediKarti && taksitSayisi > 1) ? parseInt(taksitSayisi) : 1
    
    let finalBaslik = baslik
    if (adet > 1) {
      finalBaslik = `${baslik} (${adet} Taksit)`
    }

    const eklenecekMasraf = {
      santiye_id: (cokluSantiyeAcik || secilenSantiyeId === 'genel') ? null : secilenSantiyeId,
      santiye_dagilimi: finalDagilim,
      kategori_id: kategoriId,
      baslik: finalBaslik,
      odenen_kisi: odenenKisi,
      cari_id: finalCariId || null,
      aciklama,
      tutar: baseTutar,
      taksit_sayisi: adet,
      odeme_yontemi_id: odemeYontemiId,
      harcama_tarihi: harcamaTarihi,
      fotograf_url: fotografUrl,
      ekleyen: profile?.id,
    }

    const { error } = await supabase.from('masraflar').insert([eklenecekMasraf])

    if (error) {
      alert('Masraf eklenemedi: ' + error.message)
      setYukleniyor(false)
      return
    }

    setBaslik('')
    setOdenenKisi('')
    setSecilenCariId(null)
    setAciklama('')
    setTutar('')
    setTaksitSayisi(1)
    setFotograf(null)
    setHarcamaTarihi(bugun())
    setCokluSantiyeAcik(false)
    setSantiyeDagilimi([{ santiye_id: '', yuzde: '', miktar_gosterim: '' }])
    if (aktifSantiye) setSecilenSantiyeId(aktifSantiye.id)
    setYukleniyor(false)
    masraflariYukle()
  }

  const masrafSil = async (id) => {
    if (!window.confirm('Bu masrafı silmek istediğinize emin misiniz?')) return
    const silinecek = masraflar.find((m) => m.id === id)

    const { error } = await supabase.from('masraflar').delete().eq('id', id)
    if (error) {
      alert('Masraf silinemedi: ' + error.message)
      return
    }

    if (silinecek?.fotograf_url) {
      try {
        const s = santiyeler.find(x => x.id === silinecek.santiye_id)
        const y = odemeYontemleri.find(x => x.id === silinecek.odeme_yontemi_id)
        const folderName = `Masraflar/${s ? s.ad : 'Genel'}/${y ? y.ad : 'Diger'}`
        await moveToSilinenler(silinecek.fotograf_url, folderName)
      } catch (e) {
        console.warn('Silinenlere taşıma hatası:', e)
      }
    }
    
    masraflariYukle()
  }

  const sonradanFotografEkle = async (id, file, mSantiyeId) => {
    if (!file) return
    setYukleniyor(true)
    
    const m = masraflar.find(x => x.id === id)
    const seciliSantiye = santiyeler.find((s) => s.id === (mSantiyeId || (m ? m.santiye_id : null)))
    const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
    const seciliYontem = odemeYontemleri.find((o) => o.id === (m ? m.odeme_yontemi_id : null))
    const yontemAdi = seciliYontem ? seciliYontem.ad : 'Diger'
    
    const folderName = `Masraflar/${santiyeAdi}/${yontemAdi}`
    const adSoyad = m ? `${m.baslik.substring(0, 30)}-${m.odenen_kisi || 'Bilinmiyor'}` : 'Sonradan_Eklenen_Belge'

    try {
      const driveSonuc = await uploadToGoogleDrive({
        file,
        folderName,
        adSoyad,
        date: m ? m.harcama_tarihi : bugun(),
      })
      await supabase.from('masraflar').update({ fotograf_url: driveSonuc.url }).eq('id', id)
      masraflariYukle()
    } catch (err) {
      alert('Görsel Google Drive\'a yüklenemedi: ' + err.message)
    }
    setDuzenlenenId(null)
  }

  const masrafDuzenle = async (id) => {
    if (!duzBaslik.trim() || !duzTutar) return
    const guncelTutar = temizleTutar(duzTutar)
    
    let finalDagilim = null
    if (duzCokluSantiyeAcik) {
      let toplamYuzde = 0
      for (const d of duzSantiyeDagilimi) {
        toplamYuzde += Number(d.yuzde) || 0
        if (!d.santiye_id) { alert('Lütfen tüm şantiyeleri seçin.'); return }
      }
      if (Math.abs(toplamYuzde - 100) > 0.1) {
        alert('Şantiye yüzdeleri toplamı 100 olmalıdır. (Şu anki: ' + toplamYuzde.toFixed(2) + ')')
        return
      }
      finalDagilim = duzSantiyeDagilimi.map(d => ({ santiye_id: d.santiye_id, yuzde: Number(d.yuzde) }))
    }

    const mevcut = masraflar.find((x) => x.id === id)
    let yeniFotoUrl = undefined
    if (duzYeniFotograf) {
      const seciliSantiye = santiyeler.find((s) => s.id === (duzCokluSantiyeAcik ? null : duzSantiyeId))
      const santiyeAdi = seciliSantiye ? seciliSantiye.ad : 'Genel'
      const seciliYontem = odemeYontemleri.find((o) => o.id === duzOdemeYontemiId)
      const yontemAdi = seciliYontem ? seciliYontem.ad : 'Diger'
      const folderName = `Masraflar/${santiyeAdi}/${yontemAdi}`
      try {
        const driveSonuc = await uploadToGoogleDrive({
          file: duzYeniFotograf,
          folderName,
          adSoyad: `${duzBaslik.substring(0, 30)}-${duzOdenenKisi || 'Bilinmiyor'}`,
          date: duzHarcamaTarihi || bugun(),
        })
        if (mevcut?.fotograf_url) {
          try { await moveToSilinenler(mevcut.fotograf_url, folderName) } catch { /* ignore */ }
        }
        yeniFotoUrl = driveSonuc.url
      } catch (err) {
        alert('Görsel Google Drive\'a yüklenemedi: ' + err.message)
        return
      }
    }

    const { error } = await supabase.from('masraflar').update({
      baslik: duzBaslik,
      tutar: guncelTutar,
      harcama_tarihi: duzHarcamaTarihi,
      aciklama: duzAciklama,
      odenen_kisi: duzOdenenKisi,
      cari_id: duzCariId || null,
      kategori_id: duzKategoriId,
      odeme_yontemi_id: duzOdemeYontemiId,
      santiye_id: duzCokluSantiyeAcik ? null : (duzSantiyeId === 'genel' ? null : duzSantiyeId),
      santiye_dagilimi: finalDagilim,
      ...(yeniFotoUrl !== undefined ? { fotograf_url: yeniFotoUrl } : {})
    }).eq('id', id)
    if (error) { alert('Güncellenemedi: ' + error.message); return }
    setDuzYeniFotograf(null)
    setDuzenlenenId(null)
    masraflariYukle()
  }

  if (!aktifSantiye) return <div className="sayfa"><BosDurum ikon="⏳" baslik="Şantiye Yükleniyor..." aciklama="Lütfen şantiye verileri yüklenirken bekleyiniz." /></div>

  return (
    <div className="sayfa">
      <SayfaBaslik ikon="💸" baslik="Giderler" altBaslik="Şantiye harcamaları, çek ve ödeme planı yönetimi" />

      {yonetici && (
        <div className="gorunum-secici" style={{ marginBottom: 14 }}>
          <button className={sekme === 'masraf' ? 'secili-tab' : ''} onClick={() => setSekme('masraf')}>Ödeme Girdileri</button>
          <button className={sekme === 'cek' ? 'secili-tab' : ''} onClick={() => setSekme('cek')}>Çek Girdileri</button>
          <button className={sekme === 'planli' ? 'secili-tab' : ''} onClick={() => setSekme('planli')}>Düzenli Ödemeler</button>
          <button className={sekme === 'vaat' ? 'secili-tab' : ''} onClick={() => setSekme('vaat')}>Ödeme Vaatlerimiz</button>
        </div>
      )}

      {sekme === 'vaat' && yonetici ? (
        <OdemeVaatleri />
      ) : sekme === 'planli' && yonetici ? (
        <PlanlananOdemeler />
      ) : sekme === 'cek' && yonetici ? (
        <Cekler />
      ) : (
        <>
          {/* YENİ MASRAF EKLEME ALANI (EN ÜSTTE) */}
          <div className="ekleme-kutusu" style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#0F6E56', cursor: 'pointer' }}>
                <input type="checkbox" checked={cokluSantiyeAcik} onChange={(e) => setCokluSantiyeAcik(e.target.checked)} style={{ width: 14, height: 14, accentColor: '#0F6E56' }} />
                Birden Fazla Şantiyeye Pay Et
              </label>
            </div>

            {!cokluSantiyeAcik ? (
              <select value={secilenSantiyeId} onChange={(e) => setSecilenSantiyeId(e.target.value)} className="santiye-secici-form">
                {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                <option value="genel">Genel Gider (şantiyeye bağlı değil)</option>
              </select>
            ) : (
              <div style={{ background: '#F8F7F2', border: '1px solid #D3D1C7', padding: 10, borderRadius: 8, marginBottom: 10 }}>
                <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 8px 0', color: '#2C3E50' }}>Şantiye Dağılımı (%100 Olmalıdır)</p>
                {santiyeDagilimi.map((dagilim, i) => (
                  <div key={i} className="ekleme-satiri-2" style={{ marginBottom: 6, display: 'flex', gap: 6 }}>
                    <select value={dagilim.santiye_id} onChange={(e) => {
                      const yeni = [...santiyeDagilimi]
                      yeni[i].santiye_id = e.target.value
                      setSantiyeDagilimi(yeni)
                    }} style={{ flex: 1, margin: 0 }}>
                      <option value="">Şantiye Seç...</option>
                      {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                    </select>
                    <input type="number" placeholder="% Yüzde" value={dagilim.yuzde || ''} onChange={(e) => {
                      handleDagilimDegisimi(santiyeDagilimi, setSantiyeDagilimi, i, 'yuzde', e.target.value, tutar)
                    }} style={{ width: 80, margin: 0 }} />
                    <input type="number" placeholder="Meblağ (₺)" value={dagilim.miktar_gosterim || ''} onChange={(e) => {
                      handleDagilimDegisimi(santiyeDagilimi, setSantiyeDagilimi, i, 'miktar', e.target.value, tutar)
                    }} style={{ width: 90, margin: 0 }} />
                    {santiyeDagilimi.length > 1 && (
                      <button onClick={() => setSantiyeDagilimi(santiyeDagilimi.filter((_, index) => index !== i))} style={{ padding: '0 8px', background: '#ffe6e6', color: '#d9534f', border: 'none', borderRadius: 6, cursor: 'pointer' }}>✕</button>
                    )}
                  </div>
                ))}
                <button onClick={() => handleSantiyeEkle(santiyeDagilimi, setSantiyeDagilimi)} style={{ fontSize: 11, padding: '6px 10px', background: '#0F6E56', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', marginTop: 4 }}>
                  + Yeni Şantiye Ekle
                </button>
                <div style={{ fontSize: 11, marginTop: 6, color: Math.abs(santiyeDagilimi.reduce((acc, val) => acc + (Number(val.yuzde)||0), 0) - 100) < 0.1 ? '#0F6E56' : '#d9534f' }}>
                  Toplam: %{santiyeDagilimi.reduce((acc, val) => acc + (Number(val.yuzde)||0), 0)}
                </div>
              </div>
            )}
            
            <input type="text" placeholder="Masraf başlığı..." value={baslik} onChange={(e) => setBaslik(e.target.value)} />

            <CariAramaSecici
              deger={odenenKisi}
              onDegisti={(isim, cariId) => {
                setOdenenKisi(isim)
                setSecilenCariId(cariId || null)
              }}
              placeholder="Ödenen kişi/firma (opsiyonel)..."
            />

            <textarea
              placeholder="Açıklama / not (opsiyonel)..."
              value={aciklama}
              onChange={(e) => setAciklama(e.target.value)}
              rows={2}
              style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #D3D1C7', fontSize: 13, fontFamily: 'inherit', resize: 'vertical' }}
            />
            <div className="ekleme-satiri-2">
              <input type="text" placeholder="Tutar (₺)" value={tutar} onChange={(e) => setTutar(formatInputTutar(e.target.value))} onKeyDown={sadeceSayiTuslari} />
              <select value={kategoriId} onChange={(e) => setKategoriId(e.target.value)}>
                {kategoriler.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
              </select>
            </div>
            <div className="ekleme-satiri-2">
              <input type="date" value={harcamaTarihi} onChange={(e) => setHarcamaTarihi(e.target.value)} />
              <select value={odemeYontemiId} onChange={(e) => setOdemeYontemiId(e.target.value)}>
                {odemeYontemleri.map((o) => <option key={o.id} value={o.id}>{o.ad}</option>)}
              </select>
            </div>

            {isKrediKarti && (
              <div style={{ marginTop: 8, marginBottom: 8, padding: 8, background: '#FFF3E0', borderRadius: 6, border: '1px solid #FFE0B2' }}>
                <label style={{ fontSize: 12, fontWeight: 'bold', color: '#E65100', display: 'block', marginBottom: 4 }}>Taksit Sayısı (Kredi Kartı)</label>
                <select value={taksitSayisi} onChange={(e) => setTaksitSayisi(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #FFCC80' }}>
                  <option value={1}>Peşin (Tek Çekim)</option>
                  {[2,3,4,5,6,7,8,9,10,11,12].map(n => <option key={n} value={n}>{n} Taksit</option>)}
                </select>
                {taksitSayisi > 1 && tutar && (
                  <p style={{ fontSize: 11, color: '#E65100', marginTop: 4 }}>
                    Girdiğiniz işlem <b>{taksitSayisi} Taksit</b> olarak tek bir kayıt halinde işlenecektir.
                  </p>
                )}
              </div>
            )}

            {/* Dosya / Fotoğraf / Fatura Ekleme Inputu */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
              <label style={{ fontSize: 12, color: '#5F5E5A', fontWeight: 600 }}>Fiş / Fatura / Görsel Ekle (Opsiyonel):</label>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="dosya-buton" style={{ flex: 1 }}>
                  🖼️ {fotograf ? fotograf.name.slice(0, 22) : 'Arşivden Seç'}
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    hidden
                    onChange={(e) => { setFotograf(e.target.files[0]); e.target.value = '' }}
                  />
                </label>
                <button type="button" onClick={() => setTarayiciHedef({ onTarandi: (file) => setFotograf(file) })} style={{ padding: '8px 10px', background: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                  📄 Belge Tara
                </button>
                <button type="button" onClick={panodanYapistir} style={{ padding: '8px 10px', background: '#e6f0ff', color: '#0056b3', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                  📋 Yapıştır
                </button>
                {fotograf && (
                  <button type="button" onClick={() => setFotograf(null)} style={{ padding: '8px 10px', background: '#ffe6e6', color: '#d9534f', border: 'none', borderRadius: 6, fontSize: 12, cursor: 'pointer' }}>
                    ✕
                  </button>
                )}
              </div>
              <p style={{ fontSize: 11, color: '#888780', margin: 0 }}>💡 Görüntü kopyaladıktan sonra Ctrl+V ile de yapıştırabilirsiniz.</p>
              {fotograf && <p style={{ fontSize: 11, color: '#0F6E56', margin: 0 }}>✓ Seçilen: {fotograf.name}</p>}
            </div>

            <button className="ekle-buton-genis" onClick={masrafEkle} disabled={yukleniyor}>
              {yukleniyor ? 'Ekleniyor...' : 'Masrafı kaydet'}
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
              placeholder="Giderlerde ara (başlık, kişi, kategori, kasa, tutar, şantiye...)"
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
                (filtreSantiye !== 'hepsi' || filtreOdemeYontemi !== 'hepsi' || filtreCari !== 'hepsi' || filtreMuhasebe !== 'hepsi' || filtreBaslangic || filtreBitis)
                  ? 'Filtreleri & Sıralamayı Göster (Aktif Filtre Var)'
                  : 'Filtreleri & Sıralamayı Göster'
              )}
            </button>
          </div>

          {filtreAcik && (
            <div className="ekleme-kutusu" style={{ marginBottom: 15, background: '#fdfdfd' }}>
              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Sıralama</p>
              <select value={siralama} onChange={(e) => setSiralama(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="kayit_yeni">Kayıt Tarihi (En yeni → Eski)</option>
                <option value="kayit_eski">Kayıt Tarihi (En eski → Yeni)</option>
                <option value="harcama_yeni">Gerçekleşme Tarihi (Yakından → Uzağa)</option>
                <option value="harcama_eski">Gerçekleşme Tarihi (Uzaktan → Yakına)</option>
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
                <option value="genel">Genel Gider</option>
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Harcama Noktası (Kasa/Banka)</p>
              <select value={filtreOdemeYontemi} onChange={(e) => setFiltreOdemeYontemi(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tüm Harcama Noktaları</option>
                {odemeYontemleri.map(o => (
                  <option key={o.id} value={o.id}>{o.ad}</option>
                ))}
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Cari Hesap Filtresi</p>
              <select value={filtreCari} onChange={(e) => setFiltreCari(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 6 }}>
                <option value="hepsi">Tüm Cari Hesaplar</option>
                {[...taseronlar].sort((a, b) => a.ad.localeCompare(b.ad)).map(t => (
                  <option key={t.id} value={t.id}>{t.ad}</option>
                ))}
                <option value="yok">Cari Hesabı Olmayanlar</option>
              </select>

              <p style={{ fontWeight: 'bold', fontSize: 13, marginBottom: 5 }}>Tarih Aralığı (Gerçekleşme Tarihi)</p>
              <div className="ekleme-satiri-2">
                <input type="date" value={filtreBaslangic} onChange={(e) => setFiltreBaslangic(e.target.value)} />
                <input type="date" value={filtreBitis} onChange={(e) => setFiltreBitis(e.target.value)} />
              </div>
              {(filtreBaslangic || filtreBitis || filtreMuhasebe !== 'hepsi' || filtreSantiye !== 'hepsi' || filtreOdemeYontemi !== 'hepsi' || filtreCari !== 'hepsi') && (
                <button
                  onClick={() => {
                    setFiltreBaslangic('')
                    setFiltreBitis('')
                    setFiltreMuhasebe('hepsi')
                    setFiltreSantiye('hepsi')
                    setFiltreOdemeYontemi('hepsi')
                    setFiltreCari('hepsi')
                  }}
                  style={{ marginTop: 8, fontSize: 12, background: 'transparent', border: 'none', color: '#0F6E56', cursor: 'pointer', padding: 0 }}
                >
                  Filtreleri temizle
                </button>
              )}
            </div>
          )}

          {/* LİSTE / AKIŞ ALANI */}
          <div className="liste">
            {islenecekListe.map((m) => (
              <div key={m.id} className="kart">
                {duzenlenenId === m.id && yonetici ? (
                  /* DÜZENLEME MODU */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ marginBottom: 6 }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: '#0F6E56', cursor: 'pointer' }}>
                        <input type="checkbox" checked={duzCokluSantiyeAcik} onChange={(e) => setDuzCokluSantiyeAcik(e.target.checked)} style={{ width: 14, height: 14, accentColor: '#0F6E56' }} />
                        Birden Fazla Şantiyeye Pay Et
                      </label>
                    </div>

                    {!duzCokluSantiyeAcik ? (
                      <select value={duzSantiyeId} onChange={(e) => setDuzSantiyeId(e.target.value)}>
                        <option value="genel">Genel Gider (şantiyeye bağlı değil)</option>
                        {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                      </select>
                    ) : (
                      <div style={{ background: '#F8F7F2', border: '1px solid #D3D1C7', padding: 10, borderRadius: 8, marginBottom: 10 }}>
                        <p style={{ fontSize: 12, fontWeight: 700, margin: '0 0 8px 0', color: '#2C3E50' }}>Şantiye Dağılımı (%100 Olmalıdır)</p>
                        {duzSantiyeDagilimi.map((dagilim, i) => (
                          <div key={i} className="ekleme-satiri-2" style={{ marginBottom: 6, display: 'flex', gap: 6 }}>
                            <select value={dagilim.santiye_id} onChange={(e) => {
                              const yeni = [...duzSantiyeDagilimi]
                              yeni[i].santiye_id = e.target.value
                              setDuzSantiyeDagilimi(yeni)
                            }} style={{ flex: 1, margin: 0 }}>
                              <option value="">Şantiye Seç...</option>
                              {santiyeler.map((s) => <option key={s.id} value={s.id}>{s.ad}</option>)}
                            </select>
                            <input type="number" placeholder="% Yüzde" value={dagilim.yuzde || ''} onChange={(e) => {
                              handleDagilimDegisimi(duzSantiyeDagilimi, setDuzSantiyeDagilimi, i, 'yuzde', e.target.value, duzTutar)
                            }} style={{ width: 80, margin: 0 }} />
                            <input type="number" placeholder="Meblağ (₺)" value={dagilim.miktar_gosterim || ''} onChange={(e) => {
                              handleDagilimDegisimi(duzSantiyeDagilimi, setDuzSantiyeDagilimi, i, 'miktar', e.target.value, duzTutar)
                            }} style={{ width: 90, margin: 0 }} />
                            {duzSantiyeDagilimi.length > 1 && (
                              <button onClick={() => setDuzSantiyeDagilimi(duzSantiyeDagilimi.filter((_, index) => index !== i))} style={{ padding: '0 8px', background: '#ffe6e6', color: '#d9534f', border: 'none', borderRadius: 6, cursor: 'pointer' }}>✕</button>
                            )}
                          </div>
                        ))}
                        <button onClick={() => handleSantiyeEkle(duzSantiyeDagilimi, setDuzSantiyeDagilimi)} style={{ fontSize: 11, padding: '6px 10px', background: '#0F6E56', color: '#fff', border: 'none', borderRadius: 4, cursor: 'pointer', marginTop: 4 }}>
                          + Yeni Şantiye Ekle
                        </button>
                        <div style={{ fontSize: 11, marginTop: 6, color: Math.abs(duzSantiyeDagilimi.reduce((acc, val) => acc + (Number(val.yuzde)||0), 0) - 100) < 0.1 ? '#0F6E56' : '#d9534f' }}>
                          Toplam: %{duzSantiyeDagilimi.reduce((acc, val) => acc + (Number(val.yuzde)||0), 0)}
                        </div>
                      </div>
                    )}
                    <input type="text" value={duzBaslik} onChange={(e) => setDuzBaslik(e.target.value)} placeholder="Masraf başlığı" />
                    <CariAramaSecici
                      deger={duzOdenenKisi}
                      onDegisti={(isim, id) => {
                        setDuzOdenenKisi(isim)
                        setDuzCariId(id || null)
                      }}
                      placeholder="Ödenen Kişi / Cari (opsiyonel)..."
                    />
                    <div className="ekleme-satiri-2">
                      <input type="text" placeholder="Tutar (₺)" value={duzTutar} onChange={(e) => setDuzTutar(formatInputTutar(e.target.value))} onKeyDown={sadeceSayiTuslari} />
                      <input type="date" value={duzHarcamaTarihi} onChange={(e) => setDuzHarcamaTarihi(e.target.value)} />
                    </div>
                    <div className="ekleme-satiri-2">
                      <select value={duzKategoriId} onChange={(e) => setDuzKategoriId(e.target.value)}>
                        <option value="">Kategori...</option>
                        {kategoriler.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}
                      </select>
                      <select value={duzOdemeYontemiId} onChange={(e) => setDuzOdemeYontemiId(e.target.value)}>
                        {odemeYontemleri.map((o) => <option key={o.id} value={o.id}>{o.ad}</option>)}
                      </select>
                    </div>
                    <textarea value={duzAciklama} onChange={(e) => setDuzAciklama(e.target.value)} placeholder="Açıklama" rows={2} style={{ width: '100%', padding: 8, borderRadius: 6, border: '1px solid #D3D1C7', fontSize: 13, fontFamily: 'inherit', resize: 'vertical' }} />
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <label className="dosya-buton" style={{ flex: 1, padding: '8px 10px', fontSize: 12 }}>
                        🖼️ {duzYeniFotograf ? duzYeniFotograf.name.slice(0, 18) : 'Arşivden Seç'}
                        <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { setDuzYeniFotograf(e.target.files?.[0] || null); e.target.value = '' }} />
                      </label>
                      <button type="button" onClick={() => setTarayiciHedef({ onTarandi: (file) => setDuzYeniFotograf(file) })} style={{ padding: '8px 10px', background: '#F0FDFA', color: '#0F766E', border: '1px solid #99F6E4', borderRadius: 6, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
                        📄 Tara
                      </button>
                      <button type="button" onClick={() => panodanGorselAl((file) => setDuzYeniFotograf(file))} style={{ padding: '8px 10px', background: '#e6f0ff', color: '#0056b3', border: 'none', borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                        📋 Yapıştır
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button onClick={() => { setDuzenlenenId(null); setDuzYeniFotograf(null) }} style={{ flex: 1, padding: '8px', background: '#f0f0ed', border: 'none', borderRadius: 6, cursor: 'pointer' }}>Vazgeç</button>
                      <button onClick={() => masrafDuzenle(m.id)} style={{ flex: 1, padding: '8px', background: '#0F6E56', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600 }}>Kaydet</button>
                    </div>
                  </div>
                ) : (
                  /* NORMAL GÖRÜNÜM */
                  <>
                    <div className="kart-ust">
                      <span className="kart-baslik">{m.baslik}</span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <span className="kart-tutar">{paraFormatla(m.tutar)} ₺</span>
                        {yonetici && (
                          <button className="sil-buton" onClick={() => {
                            setDuzenlenenId(m.id)
                            setDuzBaslik(m.baslik)
                            setDuzTutar(formatInputTutar(m.tutar))
                            setDuzHarcamaTarihi(m.harcama_tarihi)
                            setDuzAciklama(m.aciklama || '')
                            setDuzOdenenKisi(m.odenen_kisi || '')
                            setDuzCariId(m.cari_id || null)
                            setDuzKategoriId(m.kategori_id)
                            setDuzOdemeYontemiId(m.odeme_yontemi_id)
                            setDuzSantiyeId(m.santiye_id || 'genel')
                            if (m.santiye_dagilimi && m.santiye_dagilimi.length > 0) {
                              setDuzCokluSantiyeAcik(true)
                              const initialTutarNum = Number(m.tutar) || 0
                              const dagilimWithMiktar = m.santiye_dagilimi.map(d => ({
                                ...d,
                                miktar_gosterim: initialTutarNum > 0 && d.yuzde ? ((initialTutarNum * Number(d.yuzde)) / 100).toFixed(2) : ''
                              }))
                              setDuzSantiyeDagilimi(dagilimWithMiktar)
                            } else {
                              setDuzCokluSantiyeAcik(false)
                              setDuzSantiyeDagilimi([{ santiye_id: '', yuzde: '', miktar_gosterim: '' }])
                            }
                          }} aria-label="Düzenle">✎</button>
                        )}
                        <input
                          type="file"
                          id={`gorsel-sec-msf-${m.id}`}
                          accept="image/*,application/pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => sonradanFotografEkle(m.id, e.target.files[0], m.santiye_id)}
                        />
                        <button className="sil-buton" onClick={() => document.getElementById(`gorsel-sec-msf-${m.id}`).click()} aria-label="Görsel Ekle/Değiştir" title="Görsel Ekle/Değiştir">🖼️</button>
                        <button className="sil-buton" onClick={() => pasteForMasraf(m.id, m.santiye_id)} aria-label="Panodan Yapıştır" title="Panodan Yapıştır">📋</button>
                        <button className="sil-buton" onClick={() => masrafSil(m.id)} aria-label="Masrafı sil">🗑</button>
                      </div>
                    </div>
                    <div className="etiket-satiri">
                      <span className="etiket etiket-vurgu">
                        {m.santiye_dagilimi && m.santiye_dagilimi.length > 0 
                          ? m.santiye_dagilimi.map(d => `${santiyeler.find(s => s.id === d.santiye_id)?.ad || 'Bilinmeyen'} (%${d.yuzde})`).join(', ')
                          : (m.santiye_id ? (santiyeler.find((s) => s.id === m.santiye_id)?.ad || 'Şantiye') : 'Genel Gider')}
                      </span>
                      <span className="etiket">{m.masraf_kategorileri?.ad}</span>
                      <span className="etiket">{m.odeme_yontemleri?.ad}</span>
                    </div>
                    <div className="kart-alt-tarih">
                      <span>Harcama: {m.harcama_tarihi ? new Date(m.harcama_tarihi).toLocaleDateString('tr-TR') : '—'}</span>
                      <span>Kayıt: {m.kayit_tarihi ? new Date(m.kayit_tarihi).toLocaleString('tr-TR') : '—'}</span>
                    </div>
                    {m.odenen_kisi && <div className="kart-alt-tarih"><span>Ödenen: {m.odenen_kisi}</span></div>}
                    {m.aciklama && <p className="not-icerik" style={{ marginTop: 6 }}>{m.aciklama}</p>}
    
                    {/* Fotoğraf/Belge Gösterimi */}
                    {m.fotograf_url && (
                      <div style={{ marginTop: 8 }}>
                        <a href={getGoogleDriveViewUrl(m.fotograf_url)} target="_blank" rel="noopener noreferrer">
                          <img
                            src={getGoogleDriveInlineImageUrl(m.fotograf_url)}
                            alt="Masraf Görseli"
                            style={{
                              width: '100%',
                              maxHeight: 180,
                              objectFit: 'cover',
                              borderRadius: 8,
                              border: '1px solid #ddd'
                            }}
                            onError={(e) => {
                              // Eğer resim yüklenemezse (PDF vb.)
                              e.target.style.display = 'none'
                              if (e.target.nextElementSibling) e.target.nextElementSibling.style.display = 'flex'
                            }}
                          />
                          <div style={{ display: 'none', alignItems: 'center', gap: 8, padding: '8px 12px', backgroundColor: '#F1EFE8', borderRadius: 6, color: '#2C3E50', fontWeight: 500, fontSize: 13, border: '1px solid #D3D1C7' }}>
                            📄 Belgeyi Görüntüle
                          </div>
                        </a>
                      </div>
                    )}
    
                    {/* Muhasebe Paylaşım Kutucuğu & Grup Bazlı WhatsApp Sayacı */}
                    {(() => {
                      const wpSayi = muhasebeGrupSayisiGetir(paylasimSayaclari, `gider-${m.id}`, wpGruplar)
                      const grupOzeti = paylasimGrupOzetGetir(paylasimSayaclari, `gider-${m.id}`, wpGruplar)
                      const ozetMetin = grupOzeti.length > 0
                        ? grupOzeti.map((g) => `${g.ikon || '💬'} ${g.ad}: ${g.count}x`).join(' • ')
                        : 'WhatsApp grubu seçerek paylaş'
                      return (
                        <>
                          <label title={ozetMetin} style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 8,
                            marginTop: 10,
                            padding: '7px 10px',
                            borderRadius: 6,
                            background: m.muhasebe_paylasim ? '#E6F9F0' : '#FFF8E1',
                            border: `1px solid ${m.muhasebe_paylasim ? '#4CAF50' : '#FFD54F'}`,
                            cursor: 'pointer',
                            fontSize: 12,
                            fontWeight: 600,
                            color: m.muhasebe_paylasim ? '#0B6B41' : '#F57F17',
                            transition: 'all 0.2s'
                          }}>
                            <input
                              type="checkbox"
                              checked={m.muhasebe_paylasim || false}
                              onChange={(e) => muhasebePaylasimGuncelle(m.id, e.target.checked)}
                              style={{ accentColor: '#4CAF50', width: 16, height: 16 }}
                            />
                            <span>{m.muhasebe_paylasim ? '✅ Paylaşıldı' : '⏳ Paylaşılmadı'}</span>
                            {wpSayi > 0 && (
                              <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 800, background: '#25D366', color: '#fff', borderRadius: 999, padding: '1px 7px' }}>
                                📊 {wpSayi} kez
                              </span>
                            )}
                          </label>
          
                          <button
                            className="ekle-buton-genis"
                            onClick={() => setPaylasModalKayit(m)}
                            title={ozetMetin}
                            style={{ marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: '#25D366', color: '#fff', fontSize: 12 }}
                          >
                            💬 WhatsApp ile Paylaş{wpSayi > 0 ? ` (${wpSayi})` : ''}
                          </button>
                        </>
                      )
                    })()}
                  </>
                )}
              </div>
            ))}
            {islenecekListe.length === 0 && <BosDurum ikon="🧾" baslik="Kayıt Bulunamadı" aciklama="Seçili filtre ve kriterlere uygun herhangi bir gider kaydı yok." />}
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
        kayitKey={paylasModalKayit ? `gider-${paylasModalKayit.id}` : ''}
        kayitBaslik={paylasModalKayit ? `${paylasModalKayit.baslik} — ${paraFormatla(paylasModalKayit.tutar)} ₺` : ''}
        gruplar={wpGruplar}
        onGruplarDegisti={(yeni) => setWpGruplar(yeni)}
        paylasimSayaclari={paylasimSayaclari}
        onGrupSecildi={(grup) => {
          if (paylasModalKayit) whatsappGorselliPaylas(paylasModalKayit, grup)
        }}
      />
    </div>
  )
}