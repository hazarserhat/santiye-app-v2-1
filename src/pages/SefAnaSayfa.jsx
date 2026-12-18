import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSite } from '../context/SiteContext'
import { altMenuVerileriniGetir } from '../lib/altMenuVerileri'

export default function SefAnaSayfa() {
  const { profile } = useAuth()
  const { santiyeler, aktifSantiye, santiyeSec, sistemAyarlari } = useSite()

  const { anaSayfaGruplari } = altMenuVerileriniGetir(profile, sistemAyarlari)
  const ilkAd = (profile?.ad_soyad || '').trim().split(/\s+/)[0] || ''
  const tarihMetni = new Date().toLocaleDateString('tr-TR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="sef-anasayfa">
      <style>{`
        .sef-anasayfa {
          max-width: 780px;
          margin: 0 auto;
          width: 100%;
          animation: sefFadeIn 0.25s ease-out;
        }
        @keyframes sefFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .sef-hero {
          background: linear-gradient(135deg, #1D9596 0%, #157475 100%);
          color: #ffffff;
          border-radius: 20px;
          padding: 18px 20px;
          margin-bottom: 20px;
          box-shadow: 0 10px 24px -6px rgba(29, 149, 150, 0.35);
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .sef-hero-ust {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }
        .sef-hero-baslik {
          margin: 0;
          font-size: 20px;
          font-weight: 800;
          letter-spacing: -0.3px;
          color: #ffffff;
          line-height: 1.2;
        }
        .sef-hero-tarih {
          margin: 4px 0 0;
          font-size: 12.5px;
          color: rgba(255, 255, 255, 0.85);
          font-weight: 500;
        }
        .sef-santiye-secici {
          display: flex;
          align-items: center;
          gap: 8px;
          background: rgba(255, 255, 255, 0.16);
          border: 1px solid rgba(255, 255, 255, 0.28);
          border-radius: 12px;
          padding: 7px 10px;
        }
        .sef-santiye-secici label {
          font-size: 12px;
          font-weight: 700;
          color: rgba(255, 255, 255, 0.9);
          white-space: nowrap;
        }
        .sef-santiye-secici select {
          flex: 1;
          min-width: 0;
          background: rgba(255, 255, 255, 0.95);
          color: #0f172a;
          border: none;
          border-radius: 8px;
          padding: 6px 10px;
          font-size: 13px;
          font-weight: 600;
          outline: none;
        }
        .sef-grup {
          margin-bottom: 18px;
        }
        .sef-grup-baslik {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12.5px;
          font-weight: 800;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          margin: 0 0 10px 4px;
        }
        .sef-kart-izgara {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        @media (min-width: 640px) {
          .sef-kart-izgara {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: 12px;
          }
        }
        .sef-menu-kart {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 10px;
          background: rgba(255, 255, 255, 0.92);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(226, 232, 240, 0.95);
          border-radius: 16px;
          padding: 14px;
          text-decoration: none;
          color: inherit;
          box-shadow: 0 4px 12px -2px rgba(15, 23, 42, 0.05);
          transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
          -webkit-tap-highlight-color: transparent;
        }
        .sef-menu-kart:hover {
          transform: translateY(-2px);
          box-shadow: 0 10px 20px -4px rgba(15, 23, 42, 0.1);
          border-color: rgba(29, 149, 150, 0.4);
        }
        .sef-menu-kart:active {
          transform: scale(0.97);
        }
        .sef-kart-ust {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .sef-kart-ikon {
          width: 42px;
          height: 42px;
          border-radius: 12px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 20px;
          font-weight: 700;
          flex-shrink: 0;
        }
        .sef-kart-ok {
          color: #94a3b8;
          font-size: 18px;
          font-weight: 600;
          line-height: 1;
        }
        .sef-kart-etiket {
          margin: 0 0 3px;
          font-size: 14.5px;
          font-weight: 700;
          color: #0f172a;
          line-height: 1.25;
        }
        .sef-kart-aciklama {
          margin: 0;
          font-size: 11.5px;
          color: #64748b;
          line-height: 1.35;
        }
      `}</style>

      <section className="sef-hero">
        <div className="sef-hero-ust">
          <div>
            <h2 className="sef-hero-baslik">
              {ilkAd ? `Merhaba, ${ilkAd}` : 'Ana Sayfa'}
            </h2>
            <p className="sef-hero-tarih">{tarihMetni}</p>
          </div>
        </div>

        {santiyeler.length > 0 && (
          <div className="sef-santiye-secici">
            <label htmlFor="sef-aktif-santiye">🏗️ Aktif Şantiye</label>
            <select
              id="sef-aktif-santiye"
              value={aktifSantiye?.id || ''}
              onChange={(e) => {
                const secilen = santiyeler.find((s) => String(s.id) === e.target.value)
                if (secilen) santiyeSec(secilen)
              }}
            >
              {santiyeler.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.ad}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {anaSayfaGruplari.map((grup) => (
        <section key={grup.id} className="sef-grup">
          <h3 className="sef-grup-baslik">
            <span>{grup.ikon}</span>
            <span>{grup.baslik}</span>
          </h3>
          <div className="sef-kart-izgara">
            {grup.ogeler.map((item) => (
              <Link key={item.yol} to={item.yol} className="sef-menu-kart">
                <div className="sef-kart-ust">
                  <div
                    className="sef-kart-ikon"
                    style={{ background: item.bg, color: item.renk }}
                  >
                    {item.simge}
                  </div>
                  <span className="sef-kart-ok" aria-hidden="true">›</span>
                </div>
                <div>
                  <div className="sef-kart-etiket">{item.etiket}</div>
                  {item.aciklama && (
                    <p className="sef-kart-aciklama">{item.aciklama}</p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
