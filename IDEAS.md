# Tamamlanan geliştirme: Odak Videosu Keşfet

Kaydedildi: 28 Kasım 2026.

Durum: 28 Kasım 2026 tarihinde kullanıcının “IDEAS.md’deki şeyi yap” talebiyle uygulandı. Ortak liste ve oylar Cloudflare D1 üzerinde, kişisel liste tarayıcıda saklanıyor.

## Kullanıcının istediği deneyim

- Video seçme ekranındaki küçük “YouTube · odak videoları” yazısı kaldırılacak.
- Yerine tasarımla uyumlu **“Odak Videosu Keşfet”** butonu gelecek.
- Buton geniş bir modal/popup açacak.
- En üstte **“Odak videosu ekle”** alanı olacak: YouTube bağlantısı yapıştırılacak ve ekleme düğmesiyle topluluk listesine gönderilecek.
- Alt bölümde diğer kullanıcıların eklediği videolar gösterilecek.
- Her videonun yanında kişisel listeye eklemek için **+**, **like** ve **uygun değil** düğmeleri olacak.
- Videolar like sayısına göre azalan sırada gösterilecek; en çok beğenilenler üstte olacak.
- Uygun değil oyları like oylarından fazlaysa (eşitlikte değil), kartın üzerinde kırmızı **“Kullanıcılar bu videoyu uygun bulmadı”** etiketi gösterilecek.
- Uygun değil oyları videoyu otomatik silmeyecek; istenen davranış etiket göstermek.

## Başlandığında değerlendirilecek uygulama ayrıntıları

Bunlar kullanıcı tarafından kesinleştirilmiş ek özellikler değil, uygulama sırasında çözülecek konulardır:

- Farklı kullanıcıların aynı listeyi ve oy sayılarını görmesi için Cloudflare üzerinde ortak kalıcı veri gerekir; yalnızca tarayıcı depolaması yeterli değildir.
- Mevcut kişisel video listesi ile topluluk listesi ilişkilendirilecek; karttaki + kişisel listeye ekleyecek.
- Aynı YouTube videosunun tekrar eklenmesi, oyların tekrar kullanımı ve spam önlemleri tasarlanacak.
- Başlık, kanal, küçük resim, süre ve bulunabiliyorsa kalite için mevcut metadata altyapısı kullanılacak; erişim kısıtları gözetilecek.
- Modal mevcut liquid glass tasarımı, içeri alınmış scrollbarlar ve erişilebilir klavye davranışıyla uyumlu olacak.

## Kapsam sınırı

Keşfet düğmesi, geniş modal, video paylaşımı, kişisel listeye ekleme, oy değiştirme/geri alma, beğeni sıralaması ve kırmızı uygunluk etiketi tamamlandı. Topluluk listesi gerçek kullanıcı paylaşımlarıyla oluşur; örnek kullanıcı veya yapay oy eklenmez. Hesap zorunluluğu yoktur: imzalı tarayıcı çerezi ve ağ başına hız sınırları temel kötüye kullanım önlemini sağlar; kişi başına kesin oy doğrulaması iddiası yoktur.
