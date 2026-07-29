# SmartWeb presentation readiness audit

Tarix: 29 iyul 2026
Mühit: lokal backend `:3000`, lokal frontend `:3001`, real test məlumatı
Əhatə: Owner Studio → workspace → application builder → canlı runtime

## İcra olunan axın

| # | Addım | Sağlamlıq | Sübut |
|---|---|---|---|
| 1 | Studio-da mövcud səhifələrin yoxlanması | Yaxşı | `01-studio-pages.png` |
| 2 | Sistem icmalı və qurulum göstəriciləri | Yaxşı | `02-studio-overview.png` |
| 3 | Məlumat modeli və relation diaqramı | Yaxşı; sıx diaqramlarda xətt oxunaqlığı izlənməlidir | `03-data-model.png` |
| 4 | Canlı runtime-da relation-only qeyd və form | Düzəldildi | `08-runtime-relations-fixed.png` |
| 5 | Mobil runtime görünüşü | Yaxşı | `05-runtime-mobile.png` |
| 6 | Workspace onboarding modalı | Düzəldildi | `07-workspace-onboarding-fixed.png` |
| 7 | Səhifə və komponent idarəsi | Düzəldildi; tam səhifə metadata-sı, növə uyğun komponent sazlamaları, sıra, 12 sütunlu en və silmə işləyir | Chrome canlı yoxlaması |
| 8 | Çoxpanelli ictimai qeydiyyat auditoriyası | Düzəldildi; rol açıq seçilir, avtomatik admin seçilmir | Chrome canlı yoxlaması |
| 9 | Komponent filter və action müqaviləsi | Düzəldildi; filterlər server sorğusuna gedir, action-lar hədəf səhifə və qeyd konteksti ilə işləyir | Chrome canlı yoxlaması |
| 10 | Published və hosted runtime | Düzəldildi; eyni grid və interaktiv CRUD/action davranışı istifadə olunur | HTTP audit və Chrome canlı yoxlaması |

## Bağlanan təqdimat riskləri

- Modal artıq layout transformu altında kəsilmir; `document.body` portalında,
  viewport daxilində və öz scroll sahəsi ilə açılır.
- Relation-only cədvəldə boş sətir əvəzinə qeyd identifikatoru və əlaqəli modelin
  oxunaqlı adı göstərilir.
- Runtime formunda relation foreign key əl ilə yazılmır; bağlı qeyd select-dən
  seçilir.
- `ownerId` və `assignedTo` texniki sahələri adi istifadəçi formasından çıxarılıb.
- Sistem səhifələrinin AZ/EN/RU adları runtime menyusunda lokallaşdırılır.
- Bildiriş düyməsində saxta unread nöqtəsi göstərilmir və mövcud bildiriş
  səhifəsinə aparır.
- Refresh zamanı müvəqqəti network/`5xx` və WebSocket kəsilməsi sessiyanı silmir.
- Səhifənin adı, slug-u, ikonası, statusu, ana səhifə seçimi, görünürlük qaydası
  və presentation metadata-sı real version müqaviləsi ilə redaktə olunur.
- Komponent başlığı redaktə olunur, komponent silinir, sıralanır və masaüstü eni
  `1/12`-dən `12/12`-yə qədər təhlükəsiz dəyişir. Runtime həmin `x/y/width/height`
  və breakpoint `hidden` müqaviləsini real CSS grid kimi göstərir.
- `TABLE`, `FORM`, `DETAIL` və `STATISTIC` komponentlərinin sazlamaları backend-in
  qəbul etdiyi növə uyğun binding müqaviləsinə əsaslanır.
- Sabit filterlər runtime sorğularına avtomatik əlavə olunur. Cədvəl və detail
  action-ları səhifəyə keçid, detail, edit form və təsdiqli silmə əməliyyatlarını
  qeyd konteksti ilə icra edir.
- Səhifə sıralaması çoxpanelli sistemdə sistem səhifələrini itirmədən bütün page
  set-i backend-ə göndərir.
- Publish client-də yüklənmiş draft revision-u göndərir; paralel dəyişiklik
  avtomatik bypass olunmur və optimistic concurrency ilə bloklanır.
- Çoxpanelli RBAC tətbiqində ictimai qeydiyyat yalnız dəqiq bir aktiv panelə
  bağlanan non-owner auditoriya rolu seçildikdə aktivləşir.
- Qeydiyyat rolunun draft və published panel ID-si eyni olmalıdır; default,
  owner, inactive və başqa panelə sızan rollar fail-closed bloklanır.
- Preview, published və hosted runtime route-ları error boundary ilə qorunur;
  gözlənilməz render xətası ağ səhifə əvəzinə bərpa ekranı göstərir.
- Lokal təqdimat üçün read-only `npm run check:presentation` preflight əlavə
  edilib.

## Yoxlama nəticələri

- Backend Jest: `26/26` suite, `76/76` test.
- Backend build, TypeScript, ESLint və Prisma validation: uğurlu.
- OpenAPI audit: `197` əməliyyat, `92` schema.
- Workspace topology audit: `17/17`.
- Panel audience audit: `17/17`.
- Public registration audit: `21/21`.
- Application UI runtime audit: `30/30`.
- Hosted runtime audit: `25/25`.
- Presentation preflight: backend, PostgreSQL, Redis, Swagger və frontend uğurlu.
- Frontend ESLint və production build: uğurlu.
- Chrome canlı yoxlaması: page builder, səhifə/komponent sazlamaları, 12 sütunlu
  grid, filter/action editor və real `Mtk` runtime CRUD axını işləyir. Son təmiz
  reload-dan sonra yeni console xətası yoxdur.

## Qalan məhdudiyyətlər

- Böyük relation diaqramlarında kartları əl ilə yerləşdirmək və kəsişən xətləri
  azaltmaq üçün əlavə layout alətləri faydalı olacaq.
- Relation option siyahısı hazırda ilk 100 qeydlə məhduddur; böyük dataset üçün
  server-side axtarışlı combobox ayrıca mərhələdir.
- Səhifə builder-i təhlükəsiz sıra, grid və tam sazlama idarəsi verir; sərbəst
  drag-and-drop vizual canvas sonrakı zənginləşdirmə mərhələsidir.
- Frontend production build keçir, lakin `AuthScene` və əsas bundle üçün
  təxminən `528–550 kB` chunk xəbərdarlığı qalır; lazy split performans
  optimallaşdırması ayrıca mərhələdir.
- SMTP Mailtrap Sandbox-dadır; real Gmail inbox-a çatdırılma təqdimat ssenarisinə
  daxil deyil.
- Production domen, HTTPS və remote deployment ayrıca buraxılış yoxlaması tələb
  edir.
