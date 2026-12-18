import { useState, useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSite } from '../context/SiteContext'
import { altMenuVerileriniGetir } from '../lib/altMenuVerileri'

export default function AltMenu() {
  const { profile } = useAuth()
  const { sistemAyarlari } = useSite()
  const location = useLocation()
  const navigate = useNavigate()
  
  // Aktif açılır menü: 'finans' | 'imalat' | 'operasyon' | 'depolama' | 'portfoy' | null
  const [acikMenu, setAcikMenu] = useState(null)

  // Sayfa değiştiğinde açılır menüyü kapat
  useEffect(() => {
    setAcikMenu(null)
  }, [location.pathname])

  // ESC tuşu ile kapat
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setAcikMenu(null)
    }
    if (acikMenu) {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [acikMenu])

  const {
    isSerhatHazar,
    isSef,
    finansAltOgeleri,
    imalatAltOgeleri,
    operasyonAltOgeleri,
    depolamaAltOgeleri,
    portfoyAltOgeleri,
  } = altMenuVerileriniGetir(profile, sistemAyarlari)

  const isFinansAktif = finansAltOgeleri.some(item => location.pathname === item.yol)
  const isImalatAktif = imalatAltOgeleri.some(item => location.pathname === item.yol)
  const isOperasyonAktif = operasyonAltOgeleri.some(item => location.pathname === item.yol)
  const isDepolamaAktif = depolamaAltOgeleri.some(item => location.pathname === item.yol)
  const isPortfoyAktif = portfoyAltOgeleri.some(item => location.pathname === item.yol)

  const toggleMenu = (menuKey) => {
    setAcikMenu(prev => prev === menuKey ? null : menuKey)
  }

  const gitVeKapat = (yol) => {
    setAcikMenu(null)
    navigate(yol)
  }

  const popupVerileri = {
    finans: {
      baslik: 'Finans İşlemleri',
      ikon: '💳',
      ogeler: finansAltOgeleri,
    },
    imalat: {
      baslik: 'İmalat Kayıtları',
      ikon: '🔨',
      ogeler: imalatAltOgeleri,
    },
    operasyon: {
      baslik: 'Saha Operasyonları',
      ikon: '⚡',
      ogeler: operasyonAltOgeleri,
    },
    depolama: {
      baslik: 'Depolama & Belgeler',
      ikon: '🗄️',
      ogeler: depolamaAltOgeleri,
    },
    portfoy: {
      baslik: 'Proje Portföy & Planlama',
      ikon: '📊',
      ogeler: portfoyAltOgeleri,
    },
  }

  const aktifPopup = acikMenu ? popupVerileri[acikMenu] : null

  // Şantiye şefleri için sadeleştirilmiş doğrudan alt navigasyon
  if (isSef) {
    const sefNavOgeleri = [
      { yol: '/', etiket: 'Anasayfa', simge: '🏠', end: true, aktifKontrol: (p) => p === '/' || p === '/ana-sayfa' },
      { yol: '/makine-hafriyat', etiket: 'İş Makineleri', simge: '🚜' },
      { yol: '/gunluk-rapor', etiket: 'Günlük Rapor', simge: '📝' },
      { yol: '/puantaj', etiket: 'Puantaj', simge: '📅' },
      { yol: '/beton-dokumu', etiket: 'Beton Dökümü', simge: '🧪' },
      { yol: '/operasyon', etiket: 'Şantiye Konumları', simge: '📍', aktifKontrol: (p) => ['/operasyon', '/saha-operasyonlari', '/santiye-konumlari'].includes(p) },
    ]

    return (
      <nav className="alt-menu">
        {sefNavOgeleri.map((item) => (
          <NavLink
            key={item.yol}
            to={item.yol}
            end={item.end}
            className={({ isActive }) =>
              `alt-menu-oge ${isActive || item.aktifKontrol?.(location.pathname) ? 'aktif' : ''}`
            }
            title={item.etiket}
          >
            <span className="alt-menu-simge">{item.simge}</span>
            <span className="alt-menu-etiket" style={{ whiteSpace: 'nowrap' }}>{item.etiket}</span>
          </NavLink>
        ))}
      </nav>
    )
  }

  return (
    <>
      {/* Menü Açılır Arka Planı (Dışına tıklandığında kapatır) */}
      {acikMenu && (
        <div 
          className="altmenu-popup-arka-plan" 
          onClick={() => setAcikMenu(null)} 
        />
      )}

      {/* Dinamik Açılır Menü */}
      {aktifPopup && (
        <div className="altmenu-popup-kapsayici">
          <div className="altmenu-popup-baslik">
            <span className="altmenu-popup-baslik-metin">
              <span>{aktifPopup.ikon}</span> {aktifPopup.baslik}
            </span>
            <button 
              type="button" 
              className="altmenu-popup-kapat" 
              onClick={() => setAcikMenu(null)}
              aria-label="Kapat"
            >
              ✕
            </button>
          </div>

          <div className="altmenu-popup-liste">
            {aktifPopup.ogeler.map((item) => {
              const aktifMi = location.pathname === item.yol
              return (
                <div
                  key={item.yol}
                  className={`altmenu-popup-kart ${aktifMi ? 'aktif' : ''}`}
                  onClick={() => gitVeKapat(item.yol)}
                  onKeyDown={(e) => { if (e.key === 'Enter') gitVeKapat(item.yol) }}
                  role="button"
                  tabIndex={0}
                >
                  <div 
                    className="altmenu-popup-ikon-kutusu" 
                    style={{ background: item.bg, color: item.renk }}
                  >
                    {item.simge}
                  </div>
                  <div className="altmenu-popup-metinler">
                    <div className="altmenu-popup-etiket">
                      {item.etiket}
                      {aktifMi && <span className="altmenu-popup-aktif-nokta" title="Şu an bu sayfadasınız" />}
                    </div>
                    <span className="altmenu-popup-aciklama">{item.aciklama}</span>
                  </div>
                  <span className="altmenu-popup-ok">›</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <nav className="alt-menu">
        {/* 1. Finans (Ana Sayfa — Gider, Gelir, Virman & Timeline) */}
        {finansAltOgeleri.length > 0 && (
          <NavLink 
            to="/finans" 
            className={({ isActive }) => `alt-menu-oge ${isActive || isFinansAktif ? 'aktif' : ''}`}
            title="Finans Merkezi (Gider, Gelir, Virman & Timeline)"
          >
            <span className="alt-menu-simge">💳</span>
            <span className="alt-menu-etiket">Finans</span>
          </NavLink>
        )}

        {/* 2. SADECE SERHAT HAZAR YÖNETİCİ İÇİN: Portföy Sekmesi */}
        {isSerhatHazar && (
          <button
            type="button"
            onClick={() => toggleMenu('portfoy')}
            className={`alt-menu-oge ${isPortfoyAktif ? 'aktif' : ''}`}
            title="Proje Portföy & Planlama (Proje Gelirleri, Yarısı Bizden, Çek Takip, Anlaşma & Planlama, Danışmanlıklar)"
          >
            <span className="alt-menu-simge">📊</span>
            <span className="alt-menu-etiket" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              Portföy
              <span style={{ 
                fontSize: 7, 
                opacity: 0.6,
                transition: 'transform 0.2s', 
                transform: acikMenu === 'portfoy' ? 'rotate(180deg)' : 'none' 
              }}>▲</span>
            </span>
          </button>
        )}

        {/* 2.5 Asistan & Otomasyon Denetim (Portföy ile Görevler Arasında) */}
        {isSerhatHazar && (
          <NavLink 
            to="/otomasyon" 
            className={({ isActive }) => `alt-menu-oge ${isActive ? 'aktif' : ''}`}
            title="Asistan Chat & Otomasyon Denetim"
          >
            <span className="alt-menu-simge">🤖</span>
            <span className="alt-menu-etiket">Asistan</span>
          </NavLink>
        )}

        {/* 3. Görevler */}
        <NavLink 
          to="/gorevler" 
          className={({ isActive }) => `alt-menu-oge ${isActive ? 'aktif' : ''}`}
        >
          <span className="alt-menu-simge">✓</span>
          <span className="alt-menu-etiket">Görevler</span>
        </NavLink>

        {/* 4. Rehber (Cari Kartlar) */}
        <NavLink 
          to="/cari-kartlar" 
          className={({ isActive }) => `alt-menu-oge ${isActive ? 'aktif' : ''}`}
        >
          <span className="alt-menu-simge">👤</span>
          <span className="alt-menu-etiket">Rehber</span>
        </NavLink>

        {/* 5. İmalat Sekmesi */}
        <button
          type="button"
          onClick={() => toggleMenu('imalat')}
          className={`alt-menu-oge ${isImalatAktif ? 'aktif' : ''}`}
          title="İmalat Kayıtları (Puantaj, Rapor, Makineler)"
        >
          <span className="alt-menu-simge">🔨</span>
          <span className="alt-menu-etiket" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            İmalat
            <span style={{ 
              fontSize: 7, 
              opacity: 0.6,
              transition: 'transform 0.2s', 
              transform: acikMenu === 'imalat' ? 'rotate(180deg)' : 'none' 
            }}>▲</span>
          </span>
        </button>

        {/* 6. Operasyon Sekmesi */}
        <button
          type="button"
          onClick={() => toggleMenu('operasyon')}
          className={`alt-menu-oge ${isOperasyonAktif ? 'aktif' : ''}`}
          title="Saha Operasyonları (Beton, Sevkiyat, Cep Cetveli)"
        >
          <span className="alt-menu-simge">⚡</span>
          <span className="alt-menu-etiket" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            Operasyon
            <span style={{ 
              fontSize: 7, 
              opacity: 0.6,
              transition: 'transform 0.2s', 
              transform: acikMenu === 'operasyon' ? 'rotate(180deg)' : 'none' 
            }}>▲</span>
          </span>
        </button>

        {/* 7. Depolama Sekmesi */}
        <button
          type="button"
          onClick={() => toggleMenu('depolama')}
          className={`alt-menu-oge ${isDepolamaAktif ? 'aktif' : ''}`}
          title="Depolama (Drive, Notlarım)"
        >
          <span className="alt-menu-simge">🗄️</span>
          <span className="alt-menu-etiket" style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            Depolama
            <span style={{ 
              fontSize: 7, 
              opacity: 0.6,
              transition: 'transform 0.2s', 
              transform: acikMenu === 'depolama' ? 'rotate(180deg)' : 'none' 
            }}>▲</span>
          </span>
        </button>

        {/* 8. Muhasebe (Sadece Sistem Yöneticisi & Muhasebeci) */}
        {profile?.sistem_yoneticisi && (
          <NavLink 
            to="/muhasebe" 
            className={({ isActive }) => `alt-menu-oge ${isActive ? 'aktif' : ''}`}
            title="Muhasebe (Çalışanlar/SGK, Fatura İşlemleri, Fatura/İrsaliyeler)"
          >
            <span className="alt-menu-simge">🧾</span>
            <span className="alt-menu-etiket">Muhasebe</span>
          </NavLink>
        )}

        {/* 9. Yönetim (Sadece Sistem Yöneticisi) */}
        {profile?.sistem_yoneticisi && (
          <NavLink 
            to="/yonetim" 
            className={({ isActive }) => `alt-menu-oge ${isActive ? 'aktif' : ''}`}
          >
            <span className="alt-menu-simge">⚙️</span>
            <span className="alt-menu-etiket">Yönetim</span>
          </NavLink>
        )}
      </nav>
    </>
  )
}
