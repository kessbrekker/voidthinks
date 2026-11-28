# void

Kendine bir alan aç. Minimal bir Pomodoro alanı; Next.js, React ve Cloudflare Workers Static Assets üzerinde çalışır.

**Canlı:** https://void.netherite.me

## Özellikler

- Ayarlanabilir odaklanma, kısa mola ve uzun mola süreleri (1–180 dakika).
- Başlat, duraklat, devam et, sıfırla ve seans değiştir. Sekme arka plandayken de duvar saatine göre doğru ilerler.
- Manuel ve isteğe bağlı otomatik tam ekran. Space: başlat/duraklat, F: tam ekran, Escape: paneli kapat.
- Türkçe ve İngilizce arayüz. Dil, Ayarlar panelinden seçilir ve tercih tarayıcıda saklanır.
- Üç manzara, döngü halinde HD video, YouTube bağlantıları ve kendi HTTPS MP4/WebM bağlantını kullanma. Üç hazır 4K YouTube kaynağı eklenmiştir. Kaliteyi YouTube belirler; oynatıcının kalite menüsü uygulamadan açılabilir. Zorunlu 4K API'si yoktur.
- Howler.js ile bağımsız ses karıştırıcısı: gerçek yağmur, şömine, dalga ve kuş kayıtları; ayrıca pembe ve beyaz gürültü. Kayıtlar Blanket arşivinden alınır ve bu projede barındırılır. OGG ve MP3 sürümleri bulunur; yalnızca seçilen kayıt indirilir.
- Video sesi için bağımsız kapatma ve seviye ayarı. Kaynak video ses kanalı içermiyorsa sessiz kalır.
- Bilgi simgesinde toplam ve bugünkü odak süresi ile tamamlanan seanslar. Molalar çalışma süresine eklenmez; kısmi odak seansları da süreye eklenir.
- Bilgi simgesine tıklayınca GitHub etkinlik tablosu tarzı çalışma takvimi: 16 hafta / 1 yıl, günlük süreler, yoğunluk renkleri ve klavye/dokunma desteği. Boş günlere örnek veri eklenmez.
- Tercihler ve istatistikler localStorage'da tutulur. Hesap veya sunucu veritabanı yoktur; tarayıcı verileri silinirse kayıtlar da silinir.
- Tek ekran, mobil uyumlu düzen; cam yüzeyler ve azaltılmış hareket/transparanlık tercihleri.

## Cam yüzeyler

[glassy-liquid](https://github.com/9und30/glassy-liquid) gerçek kenar kırılması, ışık yansıması ve hafif renk ayrışması sağlar. Kontrollerde 4 px, büyük panellerde 8 px blur kırılmadan önce uygulanır. Chromium'da canlı arka plan SVG filtresiyle, destekleyen diğer tarayıcılarda fotoğraf/video sahnesi üzerinden WebGL ile işlenir. Optik motor kullanılamazsa CSS bulanıklığına dönülür. Yüksek kontrast veya azaltılmış saydamlık tercihinde optik katmanlar kaldırılır. Yüzeyler yalnızca açıldıklarında oluşturulur ve kapandıklarında temizlenir.

Hazır MP4 videolarda cam, WebGL ile doğrudan oynatılan video karelerinden çizilir. Kaynak değiştiğinde sahne yeni video öğesine bağlanır. YouTube ve CORS izni bilinmeyen özel videolarda tarayıcının canlı arka plan filtresi kullanılır; eski manzara fotoğrafı cam kaynağı olarak kullanılmaz. Chromium canlı kırılmayı destekler; diğer tarayıcılarda bu kaynaklar canlı blur'a düşebilir. YouTube iframe kareleri JavaScript'e açılmadığı için WebGL ile kopyalanmaz. Panel içeriği cam yüzeyinden ayrı kaydırılır.

Paneller açıldığında yalnızca panelin altına denk gelen ön plan pikselleri maskelenir; panel dışındaki sayaç ve kontroller görünür kalır. Cam doğrudan manzarayı/videoyu gösterir. Dağ, orman ve kıyı manzaraları sabit görseldir; videolar ayrı YouTube listesinden veya bağlantıyla açılır. YouTube arka planı pencerenin oranına göre merkezden `cover` biçiminde kırpılır, esnetilmez; oynatma kalitesi değiştirilmez. Kalite/oynatma kontrolleri açıldığında ise tüm oynatıcı görünür. Videolar açıldığında ses %50'ye ayarlanır; tarayıcı sesli otomatik oynatmayı engellerse başlat düğmesi gösterilir.

## Geliştirme

Node.js 22 veya üzeri:

```sh
npm ci
npm run dev
```

http://127.0.0.1:3000 adresini aç. Düzenlemeler canlı olarak güncellenir.

```sh
npm run check
npm run build
```

Next.js `output: 'export'` ile `out/` altında statik dosyalar üretir. Çalışma anında Node.js sunucusu gerekmez; sayaç, ses ve kayıtlar tarayıcıda çalışır.

## Cloudflare yayını

`CLOUDFLARE_ACCOUNT_ID` ve `CLOUDFLARE_API_TOKEN` ortam değişkenlerini tanımla; token için Workers Scripts Write izni gerekir. Token'ı kaynak koduna veya Git'e ekleme.

```sh
npm run deploy
```

Bu komut derler, statik dosyaları Cloudflare'ın Direct Upload API'siyle yükler ve `voidthinks` Worker'ını günceller. Loglar ve örneklemeli izler etkinleştirilir. `void.netherite.me` bu Worker'a özel alan adı olarak bağlanmıştır; sonraki yayınlarda tekrar DNS ayarı gerekmez.

## Medya

Fotoğraflar Unsplash, doğrudan videolar Pexels CDN üzerinden yüklenir. YouTube için resmi IFrame Player API ve youtube-nocookie.com kullanılır; videolar indirilmez veya yeniden barındırılmaz. YouTube videolarında reklamlar, gömme kısıtları ve bağlantıya göre kalite değişimleri olabilir. Yükleme veya gömme hatasında fotoğrafa dönülür. Hazır video listesi `app/youtube-background.tsx` içindedir.

Ses kaynakları, düzenleyen kişiler, lisanslar ve MP3 dönüştürme bilgileri `public/audio/credits.html` içindedir. Pembe/beyaz gürültünün frekans analizi `public/audio/spectrum.json` dosyasındadır; `python scripts/analyze-audio.py` ile tekrarlanabilir (NumPy ve ffmpeg gerekir). 80–8000 Hz bandında ölçülen eğimler sırasıyla yaklaşık −3,31 ve −0,13 dB/oktavdır. Bunlar laboratuvar kalibrasyonlu sinyaller değildir ve uygulama özel frekansların herkeste odaklanmayı artırdığını iddia etmez. Araştırma: https://pubmed.ncbi.nlm.nih.gov/38428577/

Sayaç çevrimdışıyken çalışır. Önceden yüklenen ses kaydı sekme açıkken çalmayı sürdürebilir; yeni sesler, görseller ve videolar bağlantı gerektirir.

Tam ekran tarayıcı desteğine ve kullanıcı etkileşimine bağlıdır. Desteklenmeyen tarayıcılarda uygulama bilgi mesajı gösterir. Sayfa yenilendiğinde sayaç durur; toplam istatistikler saklanır. Sesler kullanıcı etkileşimi olmadan otomatik başlamaz.

Alt paneldeki hoparlör düğmesi Base UI popover ses mikserini açar. Ana ses, video, ortam grubu ve altı ayrı ortam kaydı, odak ve mola bitiş bildirimleri ayrı ayarlanır. Bildirimlerin önizlemesi vardır; tercihler yerel depolamada saklanır.

Son seçilen YouTube veya doğrudan video kaynağı ve ses seviyesi yerel depolamada tutulur; yenilemede aynı arka plan geri yüklenir. Tarayıcı otomatik oynatmayı engellerse başlat düğmesi gösterilir.

YouTube, bazı Cloudflare isteklerinde oynatıcı meta verisini kısıtlar. Bu durumda bilgiler tahmin edilmez; eksik yanıtlar 30 saniye sonra yeniden denenebilir. Tüm herkese açık videolarda süreyi daha güvenilir almak için Worker üzerinde `YOUTUBE_API_KEY` secret desteği vardır (YouTube Data API v3). API anahtarı yalnızca sunucu istek başlığında kullanılır; istemciye gönderilmez. Kesin maksimum kalite API tarafından sağlanmaz; yalnızca oynatıcı yanıtındaki mevcut kalite listesinde bulunursa gösterilir.

## Topluluk videoları

Manzara panelindeki **Odak Videosu Keşfet** düğmesi ortak video listesini açar. YouTube bağlantıları doğrulanır ve video kimliğine göre tekilleştirilir. Beğeniler sıralamayı belirler; uygun değil oyları beğenileri geçtiğinde kırmızı etiket gösterilir, video otomatik silinmez. Karttaki + yalnızca tarayıcıdaki kişisel listeye ekler. Türkçe ve İngilizce desteklenir.

Veriler `COMMUNITY_DB` D1 binding'inde tutulur. Kaynak bilgileri `cloudflare-resources.json`, idempotent başlangıç şeması `migrations/0001_community.sql` içindedir. Yeni bir hesaba kurulumda D1 veritabanı oluştur, bu SQL'i uygula ve JSON'daki kimliği güncelle. Dağıtım scripti binding'i ve Worker modüllerini birlikte yükler; mevcut secret'ları korur. D1 kurulumu için D1 Write, çalışma dağıtımı için Workers Scripts Write izni gerekir.

Oylar bir yıllık HttpOnly, Secure, SameSite=Lax imzalı tarayıcı çereziyle ilişkilendirilir. Aynı tarayıcı oyunu değiştirebilir/geri alabilir. Bu, kişi doğrulaması değildir; çerez silinmesi veya farklı cihaz yeni kimlik oluşturabilir. Ağ adresleri ham biçimde saklanmaz; HMAC özeti üzerinden ağ başına saatte 6 paylaşım, dakikada 60 oy işlemi ve 120 liste isteği sınırı uygulanır. Süresi geçen hız kayıtları yazma işlemlerinde temizlenir. Topluluk API'si önbelleğe alınmaz. Bu özellik çevrimiçi bağlantı ve çerez gerektirir.

`node --test scripts/community.test.mjs` gerçek SQLite şeması üzerinde tekilleştirme, oylar, sıralama, sayfalama, çerez doğrulaması, istek sınırı ve hatalı girdileri doğrular. `next dev` topluluk isteklerini mevcut canlı API'ye proxy eder: geliştirme ekranından paylaşım/oy işlemi de gerçek topluluk verisini değiştirir; otomatik testler yalnızca bellekteki veritabanını kullanır.

## Otomatik sürüm bilgisi

Destek popoverı `Open Source · v1.1.0 · abc12345` biçiminde otomatik semantik sürümü ve commit kimliğini gösterir. `npm run version:show` mevcut sürümü yazar. Sürüm, `release.config.json` içindeki 1.0.0 başlangıcı sonrasındaki Git geçmişinden hesaplanır:

- `feat: ...` / `feat(kapsam): ...` → minor artar; patch sıfırlanır.
- `fix: ...` ve diğer normal commitler → patch artar.
- `feat!: ...` veya `BREAKING CHANGE:` açıklaması → major artar; minor ve patch sıfırlanır.
- Merge commitleri ayrıca sayılmaz. Aynı commit tekrar derlendiğinde sürüm değişmez.

Önce commit, sonra derleme ve dağıtım yapılır; elle sürüm artırma veya sürüm için ek bot commiti gerekmez. CI tam geçmişi almalıdır (`fetch-depth: 0`). Eksik geçmişte derleme açıklayıcı hatayla durur; sürümü yanlışlıkla sıfırlamaz. Git içermeyen bir kaynak arşivinde açıkça `APP_VERSION` verilmelidir. Tarayıcıdan GitHub isteği yapılmaz.
