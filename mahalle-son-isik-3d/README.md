# Mahalle: Son Işık

**Mahalle: Son Işık**, fırtınanın ardından karanlığa gömülen bir sahil mahallesinde kayıp sakinleri aradığımız, karakterleri tanıdığımız ve mahalledeki gizemi çözdüğümüz anlatı odaklı keşif-macera oyunudur.

Oyuncu; evleri, sokakları ve önemli mekânları keşfeder, sakinlerle konuşur, çelişkili ifadeleri ve geçmişe ait izleri karşılaştırır. Bulunan ipuçları not defterinde ilişkilendirilir; mantık ve gözlem bulmacaları yeni konuşma seçenekleri ile keşif alanlarının kilidini açar.

> Bir mahalleyi yeniden aydınlatmak, önce onun hikâyesini ortaya çıkarmakla başlar.

## Ürün yönü

- **Tür:** Anlatı-macera / gizem / keşif.
- **Ana döngü:** Keşfet → konuş → ipucu bul → bağlantı kur → çıkarım yap → yeni alan veya hikâye aç.
- **Kalıcı ilerleme:** Çözülen bulmacalar, önemli ipuçları ve hikâye keşifleri oturumlar arasında korunmalıdır.
- **Oturum yaklaşımı:** Kısa oturumlarda oynanabilirlik hedeflenir; bölümün tamamlanması tek oturuma zorlanmaz.
- **Baskı unsurları:** Ana gizem döngüsünde zorunlu geri sayım, enerji satışı veya ilerlemeyi silen başarısızlık döngüsü hedeflenmez.
- **Bulmacalar:** Karakter ve olay örgüsüne bağlı; gözlem, mantık, şifre, ses/radyo, mekanik ve elektrik temelli olabilir.

## Platform ve prototip kapsamı

Uzun vadeli ürün hedefi iOS ve Android desteğidir. Bu depodaki Google AI Studio kaynaklı 3D prototip ise şu an web/Android prototip kapsamındadır. Bu prototipin kapsamı, iOS ürün hedefinin kaldırıldığı anlamına gelmez.

## Mevcut prototipin gözlemlenebilir teknik yapısı

| Katman | Depodaki teknoloji |
| --- | --- |
| İstemci | React 19, TypeScript |
| 3D | Three.js |
| Geliştirme sunucusu/API | Node.js, Express, tsx |
| Derleme | Vite, TypeScript |
| Eski backend taslakları | Python, FastAPI, SQLAlchemy, Alembic, Redis/ARQ için henüz tamamlanmamış iskeletler |

src/game/engine.ts, src/game/models.ts ve src/components/GameHud.tsx mevcut 3D prototipin ana parçalarıdır. Kodda hâlâ eski keşif/run/checkpoint ve jeneratör akışına ait davranışlar bulunur. Bunlar yeni anlatı-macera tasarımının tamamlandığı veya onaylandığı anlamına gelmez; pivotun kod karşılığı henüz tamamlanmamıştır.

## Tasarım pivotu ve geçiş notu

Önceki roguelite/run odaklı tasarım, yeni ürün yönünün bağlayıcı tasarımı değildir. Özellikle ACTIVE / EXTRACTED / COLLAPSED / EXPIRED, çöküşte kaynak kaybı, LostBag kaybı ve zorunlu 300 saniyelik fırtına sayacı ana gizem döngüsüne taşınmamalıdır.

Yeni hikâye, karakterler, ipucu ilişkileri, bulmaca zincirleri ve bölüm akışı tasarlanıp karara bağlanmadan eski backend TDD'si yeni oyunun gereksinimi gibi uygulanmamalıdır. TDD v0.2.3 bu pivot nedeniyle kısmen geçersiz/eski tasarım olarak ele alınmalıdır. Yeni TDD sürümü, ilk bulmaca ve ilerleme kuralları yeterince tasarlanmadan tamamlanmış kabul edilmez.

## Geliştirme ve doğrulama durumu

| Alan | Mevcut durum |
| --- | --- |
| 3D prototip kaynakları | Depoda mevcut |
| Anlatı-macera pivotunun kodlanması | Tamamlanmadı |
| Hikâye/bölüm/bulmaca tasarımı | Tasarım çalışması gerekiyor |
| Python backend ve Alembic | İskelet/yer tutucu; çalışır backend veya migration olarak kabul edilmez |
| Otomatik testler | Test klasörlerinde şu an yalnızca yer tutucular var |
| GitHub Actions | Workflow dosyası şu an yalnızca açıklama satırı; çalışan CI yapılandırması değil |
| Build / test / cihaz doğrulaması | Bu README güncellemesi kapsamında çalıştırılmadı; **NOT RUN** |

Depoda dosyanın bulunması, özelliğin çalıştığını veya test edildiğini kanıtlamaz. Build, test, cihaz kontrolü ve bağımsız doğrulama ayrı ayrı raporlanmalıdır.

## Geliştirme komutları

Depodaki package.json komutları:

```bash
npm install
npm run dev
npm run build
npm run lint
```

Bu komutlar burada çalıştırılmadı. Bağımlılık kurulumu veya build başarısı iddia edilmemektedir.

## Proje ilkesi

Tasarım kararı, uygulama izni, kodun depoda bulunması ve doğrulanmış tamamlanma birbirinden ayrıdır. Raporlarda yalnızca mevcut kanıtın desteklediği durum yazılır.

**Mahalle: Son Işık — Bir mahalleyi yeniden aydınlatmak, onu yeniden hatırlamakla başlar.**