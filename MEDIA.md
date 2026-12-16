# Medya düzeni

- `images/brand/`: One More Design logoları; navbar ve footer SVG kullanır.
- `images/projects/`: Proje görsellerinin 640, 1280 ve 1920 piksel WebP sürümleri. Detay sayfaları ve ana sayfa proje kartları responsive görselleri `srcset` ile seçer. `images/projects/details/` proje detay galerilerinde kullanılan Drive kaynaklı optimize görselleri içerir.
- `images/references/`: Referans logoları (WebP, near-lossless); etraflarındaki şeffaf boşluklar kırpılmıştır.
- `images/posters/`: Videoların yüklenmesi veya otomatik oynatmanın engellenmesi durumunda görünen kapaklar (WebP).
- `images/originals/`: Eklenen fotoğraf ve referans logolarının değiştirilmemiş kaynakları.
- `videos/hero-desktop.mp4`: Yatay H.264 video, 1600×900, CRF 28; ses kanalı kaldırılmış ve hızlı başlangıç etkinleştirilmiştir. Not: `videos/originals/onemoredesginco.sonhali.mp4` dosyasının sonu bozuk (10. saniyeden sonrası okunamıyor); bu sürüm önceki 1920 px yayın dosyasından üretilmiştir.
- `videos/hero-mobile.mp4`: Dikey H.264 video (720×1280, CRF 29, `videos/originals/dikey-hevcmp4.mp4` kaynağından); en fazla 900 px genişlikteki dikey ekranlarda kullanılır.
- `videos/originals/`: İki videonun değiştirilmemiş kaynakları.
- `docs/Referanslar.pdf`: Eklenen referans dokümanı.

Video seçimi `js/main.js` içindeki `matchMedia` ile yapılır. Ekran boyutu/yönü değişince kaynak güncellenir; aynı anda iki video indirilmez. Hareket azaltma tercihinde veya tarayıcının veri tasarrufu modunda video yerine kapak gösterilir. Video görünümden çıktığında veya sekme arka plana geçtiğinde duraklatılır.

Altı ana sayfa proje kartı: Ecopak, Robomation, Kuver Professional, Zeron Lock, Skyart ve Ecopak TRX. Kartlarda önce kapak görseli görünür; masaüstünde hover/klavye odağında ilgili projenin detay fotoğrafları yumuşak crossfade, hafif zoom ve çapraz yatay hareketle döner. Dokunmatik cihazlarda görünür kartlar hareket eder. Hareket azaltma tercihinde statik kapak görseli korunur. Kareler `data-project-frames` içinde 640 px detay görsellerinden seçilir; `js/project-previews.js` sıralı oynatımı yönetir. Her kart kendi `proje-*.html` detay sayfasına bağlıdır. Güncel bölümündeki Ecopak kartı yerel görsel kullanır. Henüz ilgili fotoğrafları sağlanmayan Hakkımızda ve diğer Güncel kartlarının mevcut görselleri korunmuştur.

`guncel.html`, ana sayfadaki Güncel kartlarının bağlandığı içerik sayfasıdır. Başlıklar mevcut site metinlerinden, içerik notları ürün tasarımı ve üretim yaklaşımından hazırlanmıştır; yeni şirket tarihleri veya doğrulanmamış başarı verileri eklenmemiştir.

`projeler.html`, navigasyondaki Projeler bağlantısının hedefidir. Projeleri tam ekran bölümlerde listeler; görünür olan tek proje videosu oynatılır, diğerleri poster görsellerinde bekler. Şimdilik bütün maddelerde örnek video kullanılır; proje bazlı videolar sonradan `src/pages/projeler.main.html` içindeki `data-src` değerlerinden atanabilir.

Yerel çalıştırma: proje klasöründe `python3 -m http.server 8000`, ardından `http://localhost:8000`.

Sayfa iskeleti `src/` altındaki partial ve içerik dosyalarından üretilir. Düzenleme sonrası `python3 build.py` çalıştırın; ayrıntılar için `README.md` dosyasına bakın.


## Ürün detayları ve iletişim

- `proje-ecopak.html`, `proje-robomation.html`, `proje-kuver.html`, `proje-zeron.html`, `proje-skyart.html`, `proje-ecopak-trx.html`: altı detay sayfası; başlık, tam genişlik görsel, tanıtım ve künye, iki fotoğraf galerisi (aralarında projeye özel “İhtiyaç / Çözüm” bölümü) ve iletişim bağlantısı.
- `iletisim.html`: iletişim bilgileri ve proje briefi formu.
- `css/pages.css`: iç sayfaların responsive stilleri; `css/product.css`: ürün detay sayfaları.
- `js/contact.js`: form doğrulama ve FormSubmit ile gönderim; başarısız olursa e-posta bağlantısı.
- `hizmetler.html`: hizmet özeti (6 bağlantılı kart) ve her hizmet için örnek proje görseli, kısa özet, 4 öne çıkan madde ve “Tüm kapsamı gör” açılır listesi. Görseller `{{img:yol|alt|sizes}}` etiketiyle eklenir; `build.py` bunu 640/1280/1920 WebP setine çevirir.
- `kvkk.html`: KVKK aydınlatma metni (taslak; `src/pages/kvkk.main.html`). Footer'dan ve iletişim formundaki zorunlu açık rıza kutusundan bağlantı verilir.

İletişim formu FormSubmit (formsubmit.co) üzerinden doğrudan e-posta gönderir. Alıcı, `src/pages/iletisim.main.html` içindeki formun `action` adresidir (şu an test için `yyahyabir@gmail.com`; yayından önce `hello@onemoredesign.com.tr` yapın). Yeni bir alıcıya ilk gönderimde FormSubmit o adrese bir etkinleştirme e-postası yollar; onaylanana kadar mesajlar iletilmez. Gönderim başarısız olursa ziyaretçiye `hello@onemoredesign.com.tr` için hazır bir e-posta bağlantısı gösterilir. Gizli `_honey` alanı spam botlarını ayıklar. Adres, telefon, müşteri sonuçları veya teknik ürün özellikleri eklenmemiştir.

Kontroller: `python3 build.py --check` ve `python3 scripts/check_site.py`. `check_site.py` ayrıca “Yayın öncesi uyarılar” listesi yazar: yorumla işaretli örnek içerikler, `[DOLDURUN: …]` alanları, İngilizce kalıntılar ve formun yayın adresine gitmemesi. Bunlar derlemeyi durdurmaz ama yayından önce sıfırlanmalıdır. Diğer kontroller: yerel dosya ve sayfa bağlantıları, fragment hedefleri, görsel ölçüleri, JavaScript davranışı ve form doğrulaması. Görsel kontrol Chrome ile masaüstü ve mobil ekran görüntüleri üzerinden yapılmıştır.

## Ürün detay sayfalarının medya alanları
Ürün sayfaları görsel ağırlıklıdır ve fotoğraflar `src/projects.json` dosyasından üretilir (`python3 build.py`):
- `hero`: başlığın altındaki tam genişlik görsel. Ekranı doldurmak için kırpılır; `position` kırpma odağıdır (CSS `object-position`). `tone: "light"` açık renkli fotoğraflarda proje listesindeki yazı gölgesini koyulaştırır.
- `gallery_a`: tanıtım metninin altındaki galeri; `gallery_b`: “İhtiyaç / Çözüm” bölümünün altındaki galeri. Bu bölümün metni `src/pages/proje-*.main.html` içindedir.
- Her galeri satırı (`images`) 1–4 fotoğraf alır. Fotoğraflar kırpılmaz: aynı satırdakiler ortak bir yüksekliğe getirilir ve genişlikleri kendi en-boy oranlarına göre paylaşılır. `"bleed": true` olan satır ekranın tam genişliğine yayılır. Mobilde 3–4 fotoğraflı satırlar ikişerli dizilir.
- Proje listesi sayfası (`projeler.html`) her ürün için `hero` görselini, dikey telefon ekranında ise kare `cover` görselini gösterir.

Görsel yolları `images/` altına göredir ve uzantısız yazılır (`projects/details/zeron-01`). Her görselin `-640.webp`, `-1280.webp` ve `-1920.webp` sürümleri bulunmalıdır; boyutlar build sırasında WebP dosyasından okunur. Fotoğraflar en az 1920 piksel genişliğinde olmalıdır; aksi hâlde büyük ekranda küçük ve bulanık görünür.

Ana sayfa hero videosu H.264, sessiz ve fast-start olarak sıkıştırılmıştır; kaynak dosyalar `videos/originals/` altında tutulur ve deploy dışında bırakılır. Navbar aşağı kaydırmada gizlenir, yukarı kaydırmada görünür.
