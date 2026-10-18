# SmartWeb Frontend

SmartWeb generic, multi-tenant tətbiq qurucusunun React, Redux Toolkit, React
Router və Tailwind CSS əsaslı istifadəçi interfeysidir. Hər workspace öz
application-larını, məlumat modellərini, panellərini, rollarını və buraxılışlarını
digər tenant-lardan ayrılmış şəkildə idarə edir. Frontend üç ayrı təcrübəni vahid
məhsul daxilində saxlayır:

- platforma administrator paneli;
- layihə sahibinin no-code Builder Studio-su;
- yaradılmış sistemlərin panel və rol əsaslı canlı runtime-ı.

SmartWeb heç bir sabit biznes vertikalına bağlanmır. Eyni platforma xidmət,
ticarət, təhsil, logistika, daxili əməliyyatlar və sonradan yaranacaq digər
istiqamətlər üçün kod yazmadan sistem qurmağa imkan verir. Məhsul nüvəsi generic
builder, tenant authority, versiyalı capability və yayımlanmış runtime qatlarından
ibarətdir; sahəyə xas termin və workflow-lar nüvənin kimliyinə çevrilməməlidir.

Əvvəllər frontendə birbaşa daxil edilmiş SmartCare klinik profili və care-team
səthləri decommission edilib. Ümumi `scheduling.appointments` capability-si
klinikadan asılı olmayan rezervasiya/təqvim imkanı kimi saxlanılıb. Gələcəkdə hər
hansı sahəyə xas həll yalnız ayrıca, quraşdırılan və nüvədən təcrid edilmiş modul
contract-ı ilə əlavə olunmalıdır.

## Lokal başlatma

Backend `http://127.0.0.1:3000` ünvanında işlədikdən sonra:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

Frontend standart olaraq `http://localhost:3001` ünvanında açılır.

`.env` daxilində frontend üçün lazım olan dəyişənləri saxlayın. Backend
secret-lərini və SMTP məlumatlarını frontend mühitinə köçürməyin.

## Əsas məhsul axını

1. İstifadəçi qeydiyyatdan keçir və ya hesabına daxil olur.
2. Şəxsi və ya şirkət iş sahəsi yaradır.
3. İş sahəsi üçün təkpanelli və ya çoxpanelli sistem quruluşunu seçir.
4. Studio daxilində panelləri, məlumat modelini, əlaqələri və səhifələri qurur.
5. Dəyişiklikləri önizləyir və versiya kimi yayımlayır.
6. Canlı runtime istifadəçiyə verilən panel rollarına və icazələrə görə açılır.

## Workspace komandası

`COMPANY` və komanda ilə işləyən digər workspace-lərdə tenant authority tətbiq
üzvlüyündən ayrıdır. Workspace Owner/Admin kartdakı **Komandanı idarə et** səthində
üzvləri və dəvət tarixçəsini görür, 1–168 saatlıq dəvət yaradır, icazə iyerarxiyası
daxilində rol dəyişir və üzvü çıxarır. Üzvün workspace-dən çıxarılması həmin
istifadəçinin descendant application access-lərini də suspend edir.

Adi Member workspace kartından yalnız öz cari membership id/version-u ilə
komandadan çıxa bilər; bu əməl də descendant application access-lərini suspend
edir. Effektiv `ROOT` authority-si real tenant membership rolundan ayrı saxlanır,
ona görə Root faktiki Owner-dirsə `COMPANY` ownership transfer-i görünür, tenant-a
üzv deyilsə həmin əməl fail-closed qalır.

Owner yalnız `COMPANY` workspace üçün sahibliyi başqa aktiv üzvə ötürə bilər və bu
həssas əməl recent authentication tələb edir. Bütün role/remove/transfer əməli
membership-in cari optimistic `version` dəyərini göndərir; conflict zamanı UI son
server snapshot-unu yükləyir, mutation-u avtomatik təkrarlamır.

Workspace dəvət linki `/auth/workspace-invitation?token=...` route-unda qəbul
olunur. Return path yalnız bu exact same-origin auth route-u üçün allow-list
edilib; server token replay/expiry, dəvət olunan e-poçt və plan seat limitini
yenidən yoxlayır. Raw token frontend state-də saxlanmır.

## Release-safe sxem dəyişiklikləri

Studio-da mövcud və ya yayımlanmış məlumat modelinin sahə qaydalarını
gücləndirmək (`required`, `unique`, `indexed`, `searchable`, `sortable`) üçün
field redaktoru əvvəl optimistic `PATCH` göndərir. Draft-only və boş modeldə
server dəyişikliyi birbaşa qəbul edə bilər; yalnız authoritative
`SCHEMA_CHANGE_PLAN_REQUIRED` cavabı gəldikdə versiyaya bağlı dəyişiklik planı
açılır və operator onu `PROPOSED → VALIDATED → BACKFILLING → READY`
mərhələlərindən keçirir. Backfill 1–500 qeyddən ibarət, istifadəçinin açıq əməli
ilə başlayan batch-lərlə davam edir; frontend sonsuz polling etmir və live domain
event gələndə server snapshot-unu yeniləyir.

Operator üçün əsas semantika:

- serverin `allowedActions`, impact və blocker nəticələri authority-dir;
- `VALIDATED` yalnız bounded preflight-ın keçdiyini bildirir;
  `validationComplete=false` olduqda UI scanned/total xəbərdarlığı göstərir və
  dataset üzrə son qərarı resumable backfill/server yoxlamasına saxlayır;
- default-un göndərilməməsi, tipli dəyər və explicit JSON `null` ayrı seçimlərdir;
  `required` hədəfi üçün `null` seçilə bilməz, amma default təqdim etmək məcburi
  deyil — mövcud qeydlərin dolu olub-olmadığını server validation müəyyən edir;
- `FAILED` plan yeni planla əvəz edilmir; əvvəl retry və ya rollback edilməlidir;
- `READY` publish blocker deyil: növbəti uğurlu publish planı atomik olaraq
  `ACTIVE` edir;
- digər unresolved planlar və plan siyahısının serverdən yoxlana bilməməsi
  publish-i fail-closed bloklayır;
- malformed uğurlu cavab boş plan siyahısı kimi qəbul edilmir; canonical
  `data.plans` olmadıqda builder və publish fail-closed qalır;
- unresolved plan affected model-in field/model/relation schema idarələrini
  dondurur, lakin unrelated modellər və Studio bölmələri açıq qalır; runtime
  record write freeze isə yalnız `BACKFILLING`, `READY` və unresolved `FAILED`
  statuslarına aiddir;
- yayımlanmış və ya qeydləri olan sahədə constraint zəiflətməsi v1 axınında
  dəstəklənmir və ayrıca dual-schema migration tələb edir.
- sistem, `RELATION`, `FILE`, `IMAGE` və `MULTIPLE_FILES` sahələri üçün v1 data
  migration planı açılmır; label-only redaktə və təhlükəsiz draft-only dəyişiklik
  ayrıca saxlanılır.

Developer inteqrasiyası optimistic version-ları qoruyur. Plan əməliyyatları stale
version zamanı son snapshot-u yenidən yükləyir; runtime record silinməsi isə
`{ expectedVersion: record.version }` body-si göndərir. Endpoint və state-machine
detalları üçün backend-dəki authoritative
[release-safe sxem dəyişikliyi müqaviləsinə](https://github.com/Emil1ff/smartweb-back/blob/main/docs/technical/SCHEMA-CHANGE-WORKFLOW.md),
[Data Engine müqaviləsinə](https://github.com/Emil1ff/smartweb-back/blob/main/docs/platform/DATA-ENGINE.md),
[Publishing müqaviləsinə](https://github.com/Emil1ff/smartweb-back/blob/main/docs/platform/PUBLISHING.md) və
[Builder/runtime API xəritəsinə](https://github.com/Emil1ff/smartweb-back/blob/main/docs/technical/API-BUILDER-RUNTIME.md)
baxın; frontend sənədi backend qaydalarını əvəz etmir.

## Qovluq istiqamətləri

```text
src/
├── components/   Ortaq UI, auth qoruması və canlı yeniləmələr
├── configs/      Frontend mühit konfiqurasiyası
├── layouts/      Platforma və Studio layout-ları
├── pages/        Auth, dashboard, Studio və runtime səhifələri
├── services/     HTTP və backend API adapterləri
└── store/        Redux store və feature slice-ları
```

## Keyfiyyət yoxlaması

```powershell
npm run check
```

Bu komanda test, lint və production build-i birlikdə işlədir. Ayrı yoxlamalar:

```powershell
npm run lint
npm run test
npm run build
```

Eyni gate-lər pull request və `main`/`master` push-larında GitHub Actions-da
işlədilir.

Lokal təqdimat ssenarisi backend repository-sindəki
`docs/technical/PRESENTATION-RUNBOOK.md` sənədində saxlanılır.
