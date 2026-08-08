# Runtime form və relation UX auditi — 2026-07-26

## Əhatə

Audit SmartLife tətbiqinin `Admin panel → Kompleks` canlı səhifəsində aparıldı.
Desktop, 1024 px, 768 px və 390 px görünüşləri yoxlanıldı. Form vasitəsilə real
qeyd yaradılmadı; buna görə mövcud istifadəçi məlumatına mutation edilmədi.

## Vizual sübut

### Əvvəl

![Əvvəlki dar və daşan form](./ux-audit/2026-07-26-runtime-form/01-before-mtk-form.png)

### Sonra — desktop

![Düzəldilmiş desktop form](./ux-audit/2026-07-26-runtime-form/02-after-complex-form-desktop.png)

### Sonra — mobile

![Düzəldilmiş mobil form](./ux-audit/2026-07-26-runtime-form/03-after-complex-form-mobile.png)

### Sonra — tablet və 1024 px

![Düzəldilmiş tablet form](./ux-audit/2026-07-26-runtime-form/04-after-complex-form-tablet.png)

![Düzəldilmiş 1024 px form](./ux-audit/2026-07-26-runtime-form/05-after-complex-form-1024.png)

## Tapıntılar və nəticə

1. **Form responsiveness — düzəldildi**

   Runtime renderer yalnız `desktop.width` istifadə edirdi. Komponentlər indi
   backend grid müqaviləsinin `mobile`, `tablet`, `desktop` width və hidden
   dəyərlərini uyğun olaraq base, `md` və `xl` breakpoint-lərində tətbiq edir.
   Form control-ları `min-width: 0` və `max-width: 100%` sərhədində qalır.

2. **Texniki `mtk_id` text input-u — düzəldildi**

   `mtk_id` adi istifadəçi məlumatı deyil, `Mtk → Complex` relation-un virtual
   target açarıdır. Runtime schema artıq əlaqəli model descriptor-unu da verir,
   relation açarı ilə toqquşan legacy scalar field-i runtime cavabından çıxarır
   və frontend onu cədvəl/form field-i kimi render etmir.

3. **Relation seçimi — düzəldildi**

   İstifadəçi UUID və ya foreign key yazmır. Form `Mtk` selector-u göstərir,
   scope-aware record sorğusu ilə uyğun MTK qeydlərini yükləyir və save zamanı
   seçimi `relations[]` kontraktı ilə göndərir.

4. **“Qeydin sahibi / Təyin olunan istifadəçi” qarışıqlığı — düzəldildi**

   Texniki `ownerId` və `assignedTo` adi create/edit formundan çıxarıldı.
   Backend bu metadata-nı cari actor əsasında avtomatik təyin edir. Gələcək
   delegation ayrıca admin əməliyyatı kimi təqdim edilməlidir.

5. **Schema key təhlükəsizliyi — düzəldildi**

   Field və relation eyni model açarını artıq paylaşa bilmir. Eyni modeldə
   source/target istiqamətindən asılı olmayaraq relation key collision transaction
   lock və validation ilə bloklanır. Aktiv relation key-ləri partial unique
   index-lərlə qorunur; soft-delete-dən sonra həmin açarı yenidən yaratmaq olur.

## Qalan məhdudiyyətlər

- Relation selector hazırda ilk 100 əlçatan qeydi gətirir. Böyük dataset üçün
  server-side axtarışlı async combobox ayrıca mərhələdir.
- SmartLife draft schema-sında əvvəl yaradılmış dörd legacy FK field qalır:
  `complex.mtk_id`, `bina.complex_id`, `blok.bina_id`, `menzil.blok_id`.
  Runtime onları göstərmir və yeni collision yaranmır. Hazırda bu modellərdə
  record olmadığı üçün kontrollu deprecation təhlükəsizdir, amma Studio schema
  cleanup ayrıca auditli əməliyyat kimi edilməlidir.
- Required relation-un qarşı modelinə `View` icazəsi olmayan RBAC rolu üçün
  permission dependency ayrıca Studio validation qaydasına çevrilməlidir.

