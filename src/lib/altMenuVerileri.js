/**
 * Alt menü ve Şantiye Şefi Ana Sayfası için ortak menü tanımları ve yetki kontrolü.
 * Tek kaynak sayesinde alt menüde yapılan her değişiklik ana sayfaya da otomatik yansır.
 */
export function isSerhatHazarKullanici(profile) {
  return Boolean(
    profile?.ad_soyad?.toLocaleLowerCase('tr-TR').includes('serhat') ||
    profile?.email?.toLowerCase().includes('serhat')
  )
}

export function altMenuVerileriniGetir(profile, sistemAyarlari) {
  const isSerhatHazar = isSerhatHazarKullanici(profile)
  const isSef = profile?.rol === 'santiye_sefi'
  const sefGiderIzinli = sistemAyarlari?.sef_gider_erisimi === 'true'

  // 1. Finans alt öğeleri ve yetki kontrolü
  const finansAltOgeleri = [
    {
      yol: '/masraflar',
      etiket: 'Giderler',
      aciklama: 'Harcama ve masraf kayıtları',
      simge: '₺',
      renk: '#dc2626',
      bg: '#fee2e2',
      izinli: !(isSef && !sefGiderIzinli),
    },
    {
      yol: '/gelirler',
      etiket: 'Gelirler',
      aciklama: 'Tahsilat ve hak edişler',
      simge: '💰',
      renk: '#16a34a',
      bg: '#dcfce7',
      izinli: !isSef,
    },
    {
      yol: '/kasalar',
      etiket: 'Virman',
      aciklama: 'Kasa transferi ve mutabakat',
      simge: '🏦',
      renk: '#2563eb',
      bg: '#dbeafe',
      izinli: !isSef,
    },
  ].filter((item) => item.izinli)

  // 2. İmalat Kayıtları alt öğeleri
  const imalatAltOgeleri = [
    {
      yol: '/puantaj',
      etiket: 'Puantaj',
      aciklama: 'Personel ve işçi devam takibi',
      simge: '📅',
      renk: '#7c3aed',
      bg: '#ede9fe',
    },
    {
      yol: '/gunluk-rapor',
      etiket: 'Günlük Rapor',
      aciklama: 'Hava durumu, imalat ve saha raporu',
      simge: '📝',
      renk: '#0284c7',
      bg: '#e0f2fe',
    },
    {
      yol: '/makine-hafriyat',
      etiket: 'Hafriyat & Makineler',
      aciklama: 'İş makineleri saati ve kamyon seferleri',
      simge: '🚜',
      renk: '#ea580c',
      bg: '#ffedd5',
    },
  ]

  // 3. Saha Operasyonları alt öğeleri
  const operasyonAltOgeleri = [
    {
      yol: '/operasyon',
      etiket: 'Şantiye Konumları',
      aciklama: 'Google Haritalar şantiye konumları ve yol tarifi',
      simge: '📍',
      renk: '#0284c7',
      bg: '#e0f2fe',
      izinli: true,
    },
    {
      yol: '/beton-dokumu',
      etiket: 'Beton & Mikser',
      aciklama: 'Beton dökümü ve mikser çetelesi',
      simge: '🧪',
      renk: '#2563eb',
      bg: '#dbeafe',
      izinli: true,
    },
    {
      yol: '/saha-cep-cetveli',
      etiket: 'Saha Cep Cetveli',
      aciklama: 'Hızlı pratik inşaat hesaplayıcıları',
      simge: '🧮',
      renk: '#d97706',
      bg: '#fef3c7',
      izinli: true,
    },
  ].filter((item) => item.izinli)

  // 4. Depolama alt öğeleri
  const depolamaAltOgeleri = [
    {
      yol: '/saha-dosyalari',
      etiket: 'Drive (Saha Dosyaları)',
      aciklama: 'Saha arşivi ve Google Drive belgeleri',
      simge: '📁',
      renk: '#0284c7',
      bg: '#e0f2fe',
      izinli: true,
    },
    {
      yol: '/yonetim/proje-dosyalari',
      etiket: 'Proje & Yönetim Dosyaları',
      aciklama: 'Sözleşme, vekalet, harita ve proje arşivi',
      simge: '🗂️',
      renk: '#7c3aed',
      bg: '#ede9fe',
      izinli: isSerhatHazar,
    },
    {
      yol: '/notlarim',
      etiket: 'Notlarım',
      aciklama: 'Kişisel notlar ve taslaklar',
      simge: '📌',
      renk: '#d97706',
      bg: '#fef3c7',
      izinli: true,
    },
  ].filter((item) => item.izinli)

  // 5. Sadece Serhat Hazar: Portföy & Planlama alt öğeleri
  const portfoyAltOgeleri = [
    {
      yol: '/yonetim/proje-gelirleri',
      etiket: 'Proje Gelirleri',
      aciklama: 'Malik bazlı alacak ve tahsilat takibi',
      simge: '💰',
      renk: '#16a34a',
      bg: '#dcfce7',
    },
    {
      yol: '/yonetim/yarisi-bizden',
      etiket: 'Yarısı Bizden Ödemeleri',
      aciklama: 'Devlet desteği ve hibe ödeme takibi',
      simge: '🤝',
      renk: '#0284c7',
      bg: '#e0f2fe',
    },
    {
      yol: '/yonetim/cek-takip',
      etiket: 'Çek Takip Sayfası',
      aciklama: 'Alınan, verilen ve ciro edilen çekler',
      simge: '🏦',
      renk: '#2563eb',
      bg: '#dbeafe',
    },
    {
      yol: '/yonetim/anlasma-planlama',
      etiket: 'Anlaşma & Planlama',
      aciklama: 'Tüm şantiyelerin taşeron anlaşmaları ve ödeme planı',
      simge: '📊',
      renk: '#7c3aed',
      bg: '#ede9fe',
    },
    {
      yol: '/danismanliklar',
      etiket: 'Danışmanlıklar',
      aciklama: 'Yasin Çiçen (%15 Kâr Payı) cari hesap, harcama ve mutabakat takibi',
      simge: '💼',
      renk: '#4f46e5',
      bg: '#e0e7ff',
    },
  ]

  // Ana Sayfa kart grupları (alt menüdeki tüm erişilebilir unsurlar)
  const hizliErisimOgeleri = [
    ...(finansAltOgeleri.length > 0
      ? [
          {
            yol: '/finans',
            etiket: isSef ? 'Finans / Giderler' : 'Finans',
            aciklama: isSef ? 'Harcama ve masraf kayıtları' : 'Gider, gelir, virman ve timeline',
            simge: '💳',
            renk: '#dc2626',
            bg: '#fee2e2',
          },
        ]
      : []),
    ...(isSerhatHazar
      ? [
          {
            yol: '/otomasyon',
            etiket: 'Asistan',
            aciklama: 'Asistan Chat ve otomasyon denetim',
            simge: '🤖',
            renk: '#0f766e',
            bg: '#ccfbf1',
          },
        ]
      : []),
    {
      yol: '/gorevler',
      etiket: 'Görevler',
      aciklama: 'Saha görevleri, talepler ve iş takibi',
      simge: '✓',
      renk: '#1D9596',
      bg: '#ccfbf1',
    },
    {
      yol: '/cari-kartlar',
      etiket: 'Rehber',
      aciklama: 'Taşeron, tedarikçi ve kişi kartları',
      simge: '👤',
      renk: '#4f46e5',
      bg: '#e0e7ff',
    },
    ...(profile?.sistem_yoneticisi
      ? [
          {
            yol: '/muhasebe',
            etiket: 'Muhasebe',
            aciklama: 'Çalışanlar/SGK, faturalar ve siparişler',
            simge: '🧾',
            renk: '#0284c7',
            bg: '#e0f2fe',
          },
          {
            yol: '/yonetim',
            etiket: 'Yönetim',
            aciklama: 'Şantiyeler, teminatlar ve ayarlar',
            simge: '⚙️',
            renk: '#475569',
            bg: '#e2e8f0',
          },
        ]
      : []),
  ]

  const anaSayfaGruplari = [
    {
      id: 'genel',
      baslik: 'Genel',
      ikon: '📌',
      ogeler: hizliErisimOgeleri,
    },
    {
      id: 'imalat',
      baslik: 'İmalat Kayıtları',
      ikon: '🔨',
      ogeler: imalatAltOgeleri,
    },
    {
      id: 'operasyon',
      baslik: 'Saha Operasyonları',
      ikon: '⚡',
      ogeler: operasyonAltOgeleri,
    },
    {
      id: 'depolama',
      baslik: 'Depolama & Belgeler',
      ikon: '🗄️',
      ogeler: depolamaAltOgeleri,
    },
    ...(isSerhatHazar
      ? [
          {
            id: 'portfoy',
            baslik: 'Proje Portföy & Planlama',
            ikon: '📊',
            ogeler: portfoyAltOgeleri,
          },
        ]
      : []),
  ].filter((g) => g.ogeler.length > 0)

  return {
    isSerhatHazar,
    isSef,
    finansAltOgeleri,
    imalatAltOgeleri,
    operasyonAltOgeleri,
    depolamaAltOgeleri,
    portfoyAltOgeleri,
    anaSayfaGruplari,
  }
}
