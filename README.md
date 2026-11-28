# ROB RUN Discord Bot (Render.com Ready)

**ROB RUN** (Steam App ID: `4262460`) için geliştirilmiş, **8 dil destekli**, kanal içi `/` komutlarıyla kurulabilen ve **Render.com** üzerinde çalışmaya hazır Discord botu.

## Özellikler
* **Canlı Oyuncu Sayısı (Bot Durumu):** Steam Web API üzerinden anlık ROB RUN oyuncu sayısını çeker ve botun durumunda (`ROB RUN | 14,250 online`) gösterir.
* **Otomatik Steam Yama Notları & Duyurular:** İstediğin kanalda `/setup` veya `/setup-news enable` ile açılır; yeni resmi duyuru/yama geldiğinde otomatik embed paylaşır.
* **7 Günlük Federal Raid (Wipe) Sayacı & Hatırlatıcı:** İstediğin kanalda `/setup` veya `/setup-wipe start` ile kurulur. Canlı geri sayım + ilerleme çubuğu gösterir; **24 saat, 6 saat, 1 saat, 15 dakika** kala ve **Wipe anında** otomatik bildirim atar, isteğe bağlı olarak sonraki 7 günlük döngüye otomatik geçer.
* **İnteraktif Eşya, Harita & Soygun Rehberi:** İstediğin kanalda `/setup-guide` (veya `/setup`) ile kalıcı butonlu rehber paneli kurar. Ayrıca her kanalda otomatik tamamlamalı `/guide item`, `/guide map`, `/guide heist` komutları bulunur.
* **8 Dil Desteği (i18n):** Türkçe (`tr`), İngilizce (`en`), Arapça (`ar`), Fransızca (`fr`), Rusça (`ru`), Almanca (`de`), İspanyolca (`es`), Portekizce (`pt`). `/setup` veya `/language` ile dil değiştirildiğinde aktif Rehber ve Wipe panelleri anında yeni dile çevrilir.
* **Render.com Uyumlu:** Dahili `/health` HTTP sunucusu (`PORT` ortam değişkeni) ve **PostgreSQL + yerel JSON fallback** depolama desteği ile gelir.

---

## Slash Komutları

| Komut | Açıklama |
| :--- | :--- |
| `/help` | Tüm genel/yönetici komutlarını, aktif dili ve anlık ROB RUN oyuncu sayısını gösterir. |
| `/setup` | Bulunduğun kanalda tek ekranlı interaktif kurulum merkezi (Dil seçimi + Haberler + Wipe + Rehber). |
| `/language` | Sunucu dilini anında değiştirir ve aktif panelleri günceller. |
| `/setup-news enable [role]` | Bulunduğun kanala otomatik Steam yama notlarını bağlar (isteğe bağlı rol etiketleme). |
| `/setup-news test` | En son Steam duyurusunu test olarak kanala gönderir. |
| `/setup-news disable` | Steam haber takibini kapatır. |
| `/setup-wipe start` | Bulunduğun kanala State adı, bölge (EU/US) ve kalan süreye göre 7 günlük Federal Raid sayacı kurar. |
| `/setup-wipe disable` | Wipe sayacını ve bildirimlerini kapatır. |
| `/setup-guide` | Bulunduğun kanala kalıcı butonlu Eşya / Harita / Soygun rehber panelini kurar. |
| `/guide item \| map \| heist` | Veritabanından otomatik tamamlamalı hızlı eşya, harita veya soygun sorgulama. |

---

## 1. Discord Developer Portal Ayarları
1. [Discord Developer Portal](https://discord.com/developers/applications) üzerinden **New Application** oluştur.
2. **General Information** sekmesinden **Application ID** değerini kopyala (`DISCORD_CLIENT_ID`).
3. **Bot** sekmesinden **Reset Token** diyerek bot tokenını kopyala (`DISCORD_TOKEN`).
4. **OAuth2 → URL Generator** bölümünden:
   * Scopes: `bot`, `applications.commands`
   * Bot Permissions: `Send Messages`, `Embed Links`, `Read Message History`, `Mention Everyone` (rol pingi için)
   * Oluşan linkle botu sunucuna ekle.

---

## 2. Render.com Üzerinde Yayınlama (Adım Adım)
1. Bu proje klasörünü kendi **GitHub** depona (private veya public) yükle.
2. [Render.com](https://render.com/) hesabına gir → **New +** → **Web Service** seç ve GitHub deponu bağla.
3. Ayarlar (otomatik algılanmazsa):
   * **Runtime:** `Node`
   * **Build Command:** `npm install`
   * **Start Command:** `npm start`
   * **Health Check Path:** `/health`
4. **Environment Variables** bölümüne şu değişkenleri ekle:
   * `DISCORD_TOKEN` = Discord bot tokenın
   * `DISCORD_CLIENT_ID` = Discord Application ID'n
   * `DEFAULT_LANG` = `tr` *(veya `en`, `ar`, `fr`, `ru`, `de`, `es`, `pt`)*
   * `STEAM_APP_ID` = `4262460`
   * `DATABASE_URL` = *(Önerilir — aşağıya bak)*
5. **Create Web Service** butonuna tıkla!

### Önemli: Render Free Plan Notları
* **Ayarların Silinmemesi (Kalıcı Veritabanı):** Render'ın ücretsiz Web Service planında disk geçicidir (restart/redeploy sonrası yerel dosyalar sıfırlanır). Kanal ve dil ayarlarının kalıcı olması için [Neon.tech](https://neon.tech/) veya [Supabase](https://supabase.com/) üzerinden ücretsiz bir **PostgreSQL** veritabanı açıp bağlantı adresini `DATABASE_URL` ortam değişkenine yapıştırman yeterlidir. Bot tabloyu kendisi otomatik oluşturur!
* **Uyku Modu (Spin-down):** Render Free Web Service 15 dakika HTTP trafiği almazsa uyku moduna geçebilir. Botun 7/24 kesintisiz aktif kalması için ya Render Starter planı kullanabilir ya da ücretsiz bir uptime servisiyle (ör. UptimeRobot) `https://<senin-app-adin>.onrender.com/health` adresine 5–10 dakikada bir ping gönderebilirsin.

---

## 3. Veritabanı ve Dil Ekleme / Düzenleme
* **Eşya, Harita ve Soygun eklemek:** `src/data/guide.json` dosyasını açıp yeni kayıt eklemen yeterli.
* **Yeni dil eklemek:** `src/i18n/locales/en.json` dosyasını kopyalayıp örneğin `it.json` olarak kaydet, içindeki metinleri çevir — bot yeni dili otomatik algılar ve `/language` ile `/setup` menüsüne ekler!
