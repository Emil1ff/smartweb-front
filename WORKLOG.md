# Smart Front iş jurnalı

## 2026-10-18 — Vertikal-agnostik məhsul sərhədi və SmartCare decommission

- Məhsul qərarı dəqiqləşdirildi: SmartWeb hospital, klinika və ya başqa sabit
  sahəyə yönəlmiş hazır sistem deyil. İstifadəçi kod yazmadan müxtəlif biznes
  istiqamətləri üçün sistem yaradır; buna görə core UI və nüvə contract-ları
  yalnız generic builder, tenant, capability və runtime anlayışlarını daşıyır.
- Frontendə birbaşa yerləşdirilmiş SmartCare identity kataloqu, pasiyent/həkim
  profilləri və care-team idarəetmə səthi çıxarıldı. Onlara aid API client/export,
  feature helper/test və AZ/EN/RU `smartCare` locale namespace-i də silindi; Studio
  artıq həmin domain endpoint-lərini çağırmır.
- `scheduling.appointments` qorundu, amma sahədən asılı olmayan rezervasiya və
  təqvim capability-si kimi ayrıldı. Quraşdırma payload-ı və runtime uyğunluq
  müqayisəsi `requireCareRelationship` kimi klinik extension config-inə bağlı
  deyil; yalnız appointment-in öz timezone, slot, cancellation və check-in
  contract-ını müqayisə edir.
- Appointment manager-in runtime gate mətnləri `runtime.appointments` namespace-inə
  köçürüldü. AI builder nümunəsi, page slug/permission nümunələri, capability rol
  izahları, marketing auditoriyası və appointment status mətnləri neytral biznes
  dili ilə yeniləndi.
- Aşağıdakı SmartCare qeydləri əvvəlki buraxılışların tarixi sübutudur və cari
  məhsul istiqamətini ifadə etmir. Yeni domain workflow-u yalnız ayrıca,
  quraşdırılan və core-dan təcrid edilən modul sərhədi ilə geri əlavə oluna bilər.

Yoxlama:

- `npm run test` — 54/54 keçdi; appointment fokus dəsti ayrıca 14/14 keçdi.
- `npm run lint` — uğurlu, 0 xəta.
- `npm run build` — Vite `8.1.5` ilə 2652 modul uğurla build edildi; yalnız
  mövcud 500 kB `AuthScene` chunk warning-i qaldı.
- AZ/EN/RU locale parse və açar pariteti — hər dildə 636 açar, fərq 0.
- Source və production bundle üzrə SmartCare/klinik termin contract scan-i —
  təmiz; `npm audit --omit=dev` — 0 vulnerability; `git diff --check` — təmiz.

Buraxılış vəziyyəti:

- Code commit-i `c436b05f1be95523cdbf1b5c49e504b48f738c41` frontend
  `main` branch-inə push edildi. Netlify production deploy
  `6ad515ea1fa06ec443150a59` exact həmin commit-i `main@c436b05` kimi “Published
  deploy” statusunda `https://smartwebaz.netlify.app` ünvanına çıxardı.
- Canlı root, ready və OpenAPI endpoint-ləri `200` qaytardı. Edge OpenAPI-si
  `313 operation / 147 schema`, SmartCare yolu `0` və generic appointment
  provider yolu mövcud nəticə verdi. Dummy application üçün generic route
  auth-sız `401`, retired SmartCare route-u isə `404` qaytardı.
- Canlı HTML-in istinad etdiyi `46` JavaScript asset-i ayrıca scan edildi:
  case-insensitive `smartcare` hit-i `0`, `requireCareRelationship` hit-i `0`,
  generic `scheduling.appointments` hit-i `1` oldu. Beləliklə Netlify-dəki
  artefaktın retired vertical UI/client daşımadığı və generic scheduling-i
  saxladığı təsdiqləndi.
- GitHub Actions run `39156317683` account-level startup/billing blokuna görə heç
  bir job başlamadan `startup_failure` ilə bitdi. Remote CI yaşıl sayılmır;
  frontend release sübutu lokal lint/test/build gate-i, Netlify exact-commit
  metadata-sı və canlı artefakt/probe nəticələridir. Netlify edge-to-origin hop-u
  hələ HTTP olduğundan origin `443` TLS ayrıca açıq transport-hardening işidir.

## 2026-10-18 — Generic workspace komanda və sahiblik lifecycle UX-i

- SmartWeb-in məhsul sərhədi generic multi-tenant application builder kimi
  qorundu; bu iş platformanın workspace/team authority qatını tamamlayır. Həmin
  release zamanı optional capability kimi təqdim edilən SmartCare prototipi
  cari source-da decommission edilib və runtime deyil.
- İş sahəsi kartına yalnız authoritative `ROOT/OWNER/ADMIN` rolları üçün komanda
  idarəetmə səthi qoşuldu. `MEMBER` artıq backend-in rədd edəcəyi redaktə/silmə
  əməlini görmür; workspace silmə/bərpa yalnız `ROOT/OWNER`, identity redaktəsi
  isə `ROOT/OWNER/ADMIN` üçün fail-closed göstərilir.
- Komanda modalı aktiv üzvləri və bütün dəvət tarixçəsini serverdən yükləyir;
  loading, empty, partial refresh və error halları ayrıdır. Owner `ADMIN` və
  `MEMBER`, Admin yalnız `MEMBER` dəvəti yarada bilir; etibarlılıq 1–168 saat
  aralığında yoxlanır və plan seat limiti account planına keçidlə göstərilir.
- Role update və member removal exact membership `version` ilə göndərilir.
  `WORKSPACE_MEMBERSHIP_VERSION_CONFLICT` zamanı son snapshot yenidən yüklənir,
  lakin təhlükəli mutation avtomatik təkrarlanmır. Üzv silinmə təsdiqi descendant
  application access-lərinin də suspend olunacağını açıq bildirir.
- Workspace xülasəsindəki actor-only `currentMembership` metadata-sı ilə MEMBER
  üçün kart səviyyəli self-leave real əmələ çevrildi. Effektiv `ROOT` rolu ayrıca
  saxlanır; Root faktiki Owner membership-i daşıyırsa `COMPANY` transferi açılır,
  membership yoxdursa fail-closed qalır.
- `COMPANY` owner başqa aktiv non-owner membership-ə sahibliyi ötürə bilir;
  `PERSONAL` workspace-də əməl göstərilmir. Transfer yeni sahib və köhnə sahib
  rollarını UI state-də yeniləyir, `RECENT_AUTH_REQUIRED` isə seçilmiş workspace-i
  return path-də saxlayan yenidən giriş axınına yönləndirir.
- `/auth/workspace-invitation?token=...` route-u əlavə edildi. 256-bit base64url
  token login/register boyunca yalnız allow-list edilmiş same-origin return path
  kimi qorunur; qəbul serverdə email identity, expiry, replay və quota qaydaları
  ilə yoxlanır və uğurdan sonra həmin workspace-in sistemləri açılır.
- Raw invitation token Redux state-də saxlanmır. Backend dəvət məktubunu auth mail
  queue-su ilə göndərir; UI yalnız serverin safe invitation metadata-sını saxlayır.
- Logout və authenticated identity dəyişikliyi bütün tenant-scoped Redux state-i
  sıfırlayır; əvvəlki auth scope-da başlayan gecikmiş async cavablar yeni hesabın
  state-inə yazılmır. Workspace team list refresh-i də mutation başlayanda
  invalidasiya edilir və köhnə snapshot uğurlu dəyişikliyi geri yaza bilmir.
- Application/workspace invitation return path-i yalnız exact route, tək `token`
  query-si və 43 simvolluq base64url contract-ı ilə qəbul olunur. Invalid/stale
  storage silinir; token və ya hesab dəyişdikdə əvvəlki async completion UI və
  navigation-a təsir etmir.
- Authority matrisi, dəvət token contract-ı və stale/quota/recent-auth xəta
  təsnifatı pure helper-ə çıxarıldı. Yeni səth və qəbul route-u AZ/EN/RU locale
  parity-si və keyboard/dialog semantikası ilə tamamlandı.

Yoxlama:

- `npm run test` — 56/56 keçdi.
- `npm run lint` — uğurlu, 0 xəta.
- `npm run build` — Vite `8.1.5` ilə 2655 modul uğurla build edildi; yalnız
  mövcud 500 kB chunk ölçüsü barədə qeyri-bloklayıcı warning qaldı.
- AZ/EN/RU locale parse və açar pariteti — hər dildə 708 açar, fərq 0.
- `npm audit --omit=dev` — 0 vulnerability; `git diff --check` — təmiz.

Buraxılış vəziyyəti:

- Frontend release commit-i
  `3b926644bd24517758dcbaac47cab8b6806c58e0` `main` və `origin/main`
  üzərindədir.
- Lokal production build-in giriş asset-i `assets/index-dXO-sOjd.js`, workspace
  invitation route chunk-u isə `assets/workspace-invitation-DgkqrBqV.js`-dir.
- Netlify deploy `6ad50694a53347afb9971bdf` production `main@3b92664` üçün
  **Published** oldu. Production build mühitinə görə canlı asset hash-ları lokal
  build-dən fərqlidir: giriş asset-i `assets/index-BXhBnHJc.js`, invitation route
  chunk-u `assets/workspace-invitation-CJnomBXs.js`, Workspace UI və state
  chunk-ları isə `assets/workspaces-Dk3vefYJ.js` və
  `assets/workspacesSlice-DdJbkYJB.js`-dir. Bu üç lazy chunk `200` və
  `application/javascript` qaytardı; Workspace chunk-larında
  `currentMembership` contract-ı təsdiqləndi.
- Canlı `/auth/workspace-invitation?token=invalid` SPA route-u və edge üzərindən
  `/api/health/live`, `/api/health/ready`, `/api/docs-json` probe-ları `200`
  qaytardı.
- GitHub Actions hər iki repo üçün billing lock səbəbilə release commit-də
  startup-dan əvvəl dayandı. Buna görə remote CI yaşıl kimi təqdim edilmir;
  release sübutu yuxarıdakı lokal gate-lər və ayrıca Netlify production
  deploy/probe nəticələridir.

## 2026-10-18 — Generic release-safe sxem dəyişikliyi UX-i

- SmartWeb-in generic multi-tenant application builder məlumat modeli üçün real
  field redaktə səthi əlavə edildi. `required`, `unique`, `indexed`, `searchable`
  və `sortable` qaydalarının gücləndirilməsi yayımlanmış və ya qeydləri olan
  modeldə release-safe dəyişiklik planına yönəlir. Client record sayını authority
  saymır: əvvəl optimistic `PATCH` sınanır, yalnız backend-in
  `SCHEMA_CHANGE_PLAN_REQUIRED` cavabı plan dialoqunu açır. Buna görə yayımlanmış
  application daxilindəki boş, draft-only model lazımsız yerə bloklanmır.
- Propose request backend contract-ına tam versiya bağlıdır:
  `expectedPublishedVersion`, `expectedDraftRevision`, `expectedModelVersion` və
  `expectedFieldVersion` flat target constraint-lərlə göndərilir. Backfill
  default-u üçün “göndərilməyib”, tipli dəyər və explicit JSON `null` fərqləndirilir;
  default təqdim etmək `required` gücləndirməsində qabaqcadan məcburi deyil —
  mövcud dəyərlərin kifayət edib-etmədiyinə server validation qərar verir —,
  ancaq `required` hədəfində explicit `null` UI-dan bloklanır. Dəstəklənən
  `MULTI_SELECT` default-u yalnız string-lərdən ibarət JSON array kimi parse
  olunur. System, `RELATION`, `FILE`, `IMAGE` və `MULTIPLE_FILES` sahələri üçün
  v1 migration planı açılmır; label-only save qorunur. Label və breaking
  constraint dəyişikliyi eyni request-də qarışdırılmır.
- `SchemaChangeDialog` serverin authoritative impact, blocker və
  `allowedActions` nəticələrini göstərir. UI
  `PROPOSED → VALIDATED → BACKFILLING → READY → ACTIVE/FAILED` gedişini,
  1–500-lük explicit backfill batch-lərini, retry və non-destructive rollback-u
  idarə edir. Rollback target constraint/release activation-u dayandırır, daha
  əvvəl yazılmış etibarlı optional dəyərləri isə məcburi şəkildə silmir.
- Bir model üçün yalnız bir unresolved plan UX-də qorunur. `FAILED` plan yeni
  təkliflə üstələnmir; retry və ya rollback tələb olunur. Backend-in active
  release/populated kimi təsdiqləyib plan tələb etdiyi sahədə constraint
  zəiflətməsi gələcək dual-schema migration işi kimi açıq bloklanır; draft-only
  model barədə client özü qərar vermir.
- Plan state-i `builder.schema_change_plan.*` live event-ləri ilə yenilənir;
  avtomatik sonsuz polling yoxdur. Plan/source optimistic conflict-i son server
  snapshot-unu yükləyir və stale əməliyyatın təkrar göndərilməsinə imkan vermir.
- `VALIDATED` dataset-wide zəmanət kimi göstərilmir. Server
  `validationComplete=false` qaytardıqda scanned/total və limit ilə bounded
  preflight xəbərdarlığı görünür; resumable backfill dataset üzrə final authority
  kimi təqdim edilir. Action xətasının body-si planı daşımadıqda GET ilə son plan
  yenidən yüklənir, HTTP 200 özü unresolved `FAILED` qaytarsa yaşıl uğur mesajı
  əvəzinə server failure-i göstərilir.
- Bütün unresolved statuslarda yalnız affected model-in field/model/relation
  schema control-ları disable edilir; unrelated modellər və digər Studio
  bölmələri açıq qalır. Runtime record-write freeze ayrıca və daha dardır:
  `BACKFILLING`, `READY` və unresolved `FAILED`. Builder-də model/field artıq
  görünməsə belə plan listindəki identity snapshot-u rollback dialoqunu açır.
- Publish səthi plan siyahısını serverdən yenidən yoxlamadan publish etmir.
  `PROPOSED`, `VALIDATED`, `BACKFILLING` və unresolved `FAILED` statusları
  publish blocker-dir; refresh xətası da fail-closed davranır. `READY` isə blocker
  deyil və uğurlu publish zamanı backend tərəfindən atomik `ACTIVE` edilir.
- Plan-list HTTP 200 cavabında canonical `data.plans` array-i yoxdursa payload
  boş siyahıya çevrilmir; hook error vəziyyətinə keçir, builder və publish
  fail-closed qalır.
- Runtime record DELETE çağırışı backend-in concurrency contract-ına uyğun
  `{ expectedVersion: record.version }` göndərir; stale delete ayrıca aydın
  version-conflict mesajı göstərir. Mövcud record PATCH contract-ı geriyə
  uyğun olaraq `{ version }` saxlanılıb.
- Yeni workflow helper-i strengthening/weakening təsnifatı, plan/publish
  guard-ları, exact propose body, typed backfill UX parsing-i, impact projection-u
  və conflict təsnifatını UI-dan ayrı pure funksiyalarla saxlayır. String default-
  lar trim edilmir və boş TEXT qorunur; numeric/boolean yalnız parse üçün trim
  edilir, batch ölçüsü yalnız 1–500 aralığında tam ədəd qəbul edir. Yeni səthlər
  AZ/EN/RU parity və keyboard/screen-reader label-ları ilə tamamlandı.

Yoxlama:

- `npm run test` — 36/36 keçdi.
- `npm run lint` — uğurlu, 0 xəta.
- `npm run build` — Vite `8.1.5` ilə 2650 modul uğurla build edildi; yalnız
  mövcud 500 kB chunk ölçüsü barədə qeyri-bloklayıcı warning qaldı.
- AZ/EN/RU JSON parse və locale parity — uğurlu, missing/extra `0`.
- `git diff --check` — təmiz.
- Feature commit-i `0e269da3c97846aa138b8ead6eeee106bd85c59b`
  frontend `main` branch-inə push edildi və Netlify auto-deploy ilə
  `https://smartwebaz.netlify.app` üzərində canlıya çıxdı. Canlı HTML yeni
  `index-CyGxQbas.js`, schema-plan API contract-ı `api-vdGVCf9z.js`, Studio UX-i
  isə `application-CVjoB__K.js` asset-ləri ilə xidmət edir.
- Netlify edge live/ready/docs-json probe-ları `200`, OpenAPI `319 operation /
  151 schema` və `7` schema-change yolu qaytardı; schema-plan list token-siz
  gözlənildiyi kimi `401` oldu. Backend əvvəl deploy edildi, sonra frontend
  aktivləşdiyi üçün müvəqqəti DELETE/version compatibility pəncərəsi bağlandı.
- GitHub Actions frontend run-u `39146402837` workflow xətasına görə deyil,
  hesabın uğursuz ödəniş/spending-limit billing lock-u səbəbilə job başlamadan
  dayandı. Buna görə remote CI green kimi qeyd edilmir; yuxarıdakı lokal gate-lər
  və canlı Netlify probe-ları faktiki release sübutudur.
- Netlify browser edge HTTPS olsa da onun VM origin-ə proxy hop-u hələ HTTP-dir.
  Origin `443` TLS və ya ekvivalent secured path qurulana qədər bu rollout tam
  transport-hardened/production-ready kimi təqdim edilmir.

## 2026-10-18 — SmartCare randevu əməliyyat axınının sərtləşdirilməsi

- Runtime və Studio randevu səthlərinin fərqli lifecycle qaydaları istifadə etməsi
  aradan qaldırıldı. Ortaq pure workflow helper-i backend state machine-ni tətbiq
  edir: `PENDING → CONFIRMED → CHECKED_IN → COMPLETED`; `NO_SHOW` yalnız başlamış
  `CONFIRMED` görüş, `COMPLETE` yalnız başlamış `CHECKED_IN` görüş üçün göstərilir.
- Provider/moderator worklist-i artıq pasiyentin kimliyini və görüş səbəbini,
  pasiyent görünüşü isə xidmət göstərənin kimliyini göstərir. Studio manager-də
  əvvəlki səhv `CONFIRMED → COMPLETE` əməliyyatı çıxarıldı.
- Hər iki siyahı capability saat qurşağına görə bu günün əvvəlindən qarşıdakı
  rezervasiya pəncərəsini `from`/`to` ilə serverdən soruşur; `Bu gün`/
  `Qarşıdakı` və status filtrləri backend query-sinə ötürülür. Beləliklə köhnə
  ilk 100 qeyd bugünkü aktiv işi gizlətmir; 100 nəticəyə çatdıqda dar filtr
  seçilməsi üçün açıq xəbərdarlıq göstərilir.
- Check-in düyməsi capability-nin early/late pəncərəsini, pasiyentin cancel
  əməliyyatı isə cancellation window-u nəzərə alır; provider/moderator üçün
  backend authority qaydası saxlanılır.
- Stale optimistic version ayrıca aydın mesajla göstərilir və UI son server
  vəziyyətini yenidən yükləyir. Çoxpanelli capability üçün Studio manager-də
  panel seçimi əlavə edildi.
- Studio manager-də serverin eyni boş-slot endpoint-i və optimistic version-u ilə
  randevu vaxtını dəyişmə axını tamamlandı. Panel və filtr dəyişəndə köhnə
  reschedule seçimi təmizlənir; tarix və saatlar randevunun capability timezone-u
  ilə göstərilir.
- Ləğv, tamamlanma və `NO_SHOW` kimi terminal əməliyyatlara lokallaşdırılmış
  təsdiq dialoqu əlavə edildi. Reschedule panelləri tab/expanded semantikası və
  required form nəzarətləri ilə accessibility baxımından sərtləşdirildi.
- Studio daxilində tenant-scoped SmartCare pasiyent və həkim profilləri, care-team
  təyinatı/bitirmə axını və `requireCareRelationship` qoruması üçün real API
  idarəetmə səthi qoşuldu. Deaktiv üzvlər yeni təyinatdan çıxarılır, eyni aktiv
  care-team cütlüyü UI-da qabaqcadan bloklanır və stale profil versiyasından sonra
  forma server snapshot-u ilə sinxronlaşır.
- SmartCare protection draft-ı açıldığı server `version` və config snapshot-ını
  saxlayır. Pristine form uzaq dəyişikliklə sinxronlaşır, dirty form isə stale
  save etmədən konflikti göstərir. Application scope dəyişəndə və access request
  rədd olunanda köhnə member/role state-i təmizlənir.
- Capability lifecycle əməliyyatları workspace `ROOT/OWNER/ADMIN`, SmartCare
  idarəsi isə authoritative application Owner/Root access-i ilə ayrıldı. Runtime
  appointment action-ları hər sətirdə provider/customer/moderator roluna görə
  hesablanır və application membership-i olmayan platform root booking edə bilmir.
- Studio appointment manager yalnız yayımlanmış və cari installation config-i
  ilə uyğun runtime manifest-i üzərində işləyir. Published access-in vermədiyi
  panel seçilə bilmir, access itəndə açıq reschedule form-u bağlanır.
- Netlify-də exact `/api/docs-json` proxy-si wildcard `/api/*` qaydasından əvvəl
  əlavə edildi ki, Swagger JSON frontend HTTPS origin-i üzərindən doğru backend
  `/docs-json` endpoint-inə çatsın.
- Əlavə dependency gətirmədən Node-un built-in test runner-i qoşuldu və Netlify
  build gate-i `npm run check`-ə keçirildi. Pure helper üçün Baku/New York DST
  query sərhədləri, lifecycle və zaman pəncərələri, terminal state-lər, actor-a
  uyğun display tərəfi, care-protection draft staleness-i və version-conflict
  mesajını əhatə edən 17 fokuslu test
  əlavə edildi.

Yoxlama:

- `npm run test` — 17/17 keçdi.
- `npm run lint` — uğurlu.
- `npm run build` — 2646 modul ilə uğurlu; yalnız mövcud `AuthScene` chunk ölçüsü
  barədə qeyri-bloklayıcı xəbərdarlıq qaldı.
- `npm audit --omit=dev` — `0` zəiflik.
- AZ/EN/RU JSON parse və `521` açarlı locale parity — uğurlu.
- Release code commit-i `362f666` frontend `main` branch-inə push edildi və
  Netlify auto-deploy ilə `https://smartwebaz.netlify.app` üzərində canlıya
  çıxdı. Yeni deploy əsas `index-BYf4vSwv.js` asset-i ilə xidmət olunur.
- Root, sign-in, admin, Studio və account-billing SPA route-ları `200` qaytardı.
  Netlify live/ready proxy-ləri və yeni exact `/api/docs-json` qaydası da `200`
  oldu; edge OpenAPI `312 operation / 147 schema` və altı SmartCare yolu verdi.
- Yayımlanmış application/runtime chunk-larında SmartCare, strict
  `requireCareRelationship` və `CHECK_IN` lifecycle kodu təsdiqləndi. Token-siz
  SmartCare sorğusu həm origin, həm Netlify proxy üzərindən gözlənildiyi kimi
  `401` qaytardı.

## 2026-10-18 — Root Resend idarəetmə səthinin hazırlanması

- Root **Sistem inteqrasiyaları** səhifəsinə production transactional mail üçün
  Resend provider kartı əlavə edildi. `From`, optional `Reply-To`, API key və
  webhook signing secret eyni idarəetmə axınından yazılır; secret-lər UI-a geri
  qaytarılmır, yalnız ayrıca configured statusu göstərilir.
- Test recipient-i persist edilmədən real delivery testi üçün ötürülür. UI açıq
  şəkildə provider acceptance-in mailbox delivery zəmanəti olmadığını bildirir
  və material save-dən sonra yeni uğurlu test olmadan aktivləşdirməyə icazə
  vermir.
- Panel public HTTPS webhook URL-i, tələb olunan lifecycle event-ləri, verified
  sending domain/SPF/DKIM tələbi və `onboarding@resend.dev` məhdudiyyəti barədə
  operator təlimatı göstərir. Resend aktivləşdirilərkən cari mail provider-inin
  əvəz olunacağı əvvəlcədən xəbər verilir.
- Save/test/activate əməliyyatları eyni vaxtda təkrar request yaranmaması üçün
  busy-lock istifadə edir. Frontend lint və production build-dən ibarət
  `npm run check` uğurla keçdi; mövcud `AuthScene` ölçü warning-i build-i
  dayandırmır.
- Dependency lock-u təhlükəsiz patch versiyalarına yeniləndi; həm production,
  həm də tam `npm audit` `220` dependency üzrə `0` zəiflik qaytardı. Final build
  Vite `8.1.5` ilə `2642` modulu uğurla topladı.
- Release `d314f8c` frontend `main` branch-inə push edildi və Netlify auto-deploy
  ilə `https://smartwebaz.netlify.app` ünvanında canlıya çıxdı. Root, sign-in,
  integration idarəsi və account-billing SPA route-ları `200`; backend readiness
  proxy-si və public marketing API-si də HTTPS üzərindən `200` qaytardı. Live
  integration chunk-unda Resend onboarding/webhook idarəsi, runtime chunk-unda
  appointment `CHECKED_IN` axını yoxlanıldı.
- UI production-a çıxsa da, Resend credential/domain/webhook secret, real inbox
  testi və provider activation ayrıca operator addımı olaraq qalıb; panel həmin
  addımlar tamamlanmadan activation-u bloklayır.

## 2026-08-08 — Professional public site routes

- Published applications now open through `/sites/{siteSlug}` instead of UUID-bearing `/app/{applicationId}/site` URLs.
- The frontend resolves the global slug through the public backend endpoint before loading the existing runtime.
- Page navigation and landing authentication links preserve the readable site slug.
- Legacy UUID routes remain supported and automatically canonicalize to the professional URL.
- Legacy canonicalization now uses the backend ID resolver, so stale cached runtime metadata cannot produce an outdated slug.
- Studio settings, domain cards and system cards now generate the same canonical site address.
- Frontend production build completed successfully.

## 2026-07-17 — Platform panelinin ilk skeleti

- Frontend üçün Tailwind CSS məcburi texniki standart seçildi.
- Tailwind CSS və rəsmi Vite plugin-i quraşdırıldı.
- Birbaşa AdminKit CSS istifadəsi çıxarıldı; AdminKit yalnız vizual referans kimi
  saxlanıldı və bütün panel Tailwind utility class-ları ilə yenidən yazıldı.
- Vite demo səhifəsi çıxarıldı.
- AdminKit-in MIT lisenziyası yoxlanıldı və mövcud AdminKit CSS asset-i React
  panelində istifadə edildi.
- Responsive sidebar, workspace switcher, axtarış, bildiriş və profil sahələri
  quruldu.
- Dashboard statistikaları, recent users, activity və security score hazırlandı.
- Applications, Workspaces, Users, Roles, Permissions, Modules, Audit və Settings
  bölmələri arasında işlək keçid əlavə edildi.
- Bu mərhələdə dashboard məlumatları UI skeleti üçündür; API inteqrasiyası növbəti
  mərhələdir.
- Backend və production server dəyişdirilmədi.

Yoxlama:

- Frontend ESLint uğurlu.
- Production build uğurlu.

## 2026-07-18 — Redux əsaslı işlək frontend nüvəsi

- Statik və saxta məlumatlı tək `App.jsx` maketi tam çıxarıldı.
- `@reduxjs/toolkit`, `react-redux`, `react-router-dom` və `lucide-react` əlavə edildi.
- Redux store real istifadə sahələrinə görə `auth`, `workspaces` və `ui` state-lərinə
  bölündü; boş və gələcək üçün yaradılmış feature qovluqları əlavə edilmədi.
- Login, sessiyanın bərpası, access token bitdikdə refresh, cari user və logout
  axınları Smart Back endpoint-lərinə bağlandı.
- Route guard əlavə edildi; sessiyası olmayan istifadəçi `/login` səhifəsinə qaytarılır.
- Responsive root dashboard shell, mobil sidebar, light/dark theme və `az/en/ru`
  seçimləri quruldu. UI seçimləri Redux üzərindən idarə olunur və saxlanılır.
- Dashboard-dakı saxta statistikalar çıxarıldı; workspace sayı və hesab statusu real
  API cavabından hesablanır.
- Workspace list/create/update/soft-delete/restore UI axınları backend-in DTO və
  optimistic version kontraktına uyğun qoşuldu.
- Loading, empty, API error və mutation error vəziyyətləri ayrıca işlək göstərilir.
- API client JSON olmayan xəta cavablarını da təhlükəsiz emal edir və secure-context
  olmayan mühit üçün request ID fallback yaradır.
- Vite development serveri `3001` portuna və `/api -> localhost:3000` proxy-sinə
  sazlandı; production üçün eyni-origin `/api` bazası seçildi.
- Köhnə `App.css`, Vite/React demo asset-ləri, istifadə olunmayan hero və icon asset-i
  silindi. `src` altında boş qovluq saxlanılmadı.
- Backend və production server dəyişdirilmədi.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta.
- `npm run build` — uğurlu, 1808 modul build edildi.
- Vite runtime `/login` — HTTP 200 və root mount təsdiqləndi.
- API proxy işlək route-a yönləndi; yoxlama anında lokal backend bağlı olduğuna görə
  proxy gözlənilən `502` qaytardı.

## 2026-07-18 — SmartLife-web standartına tam frontend restrukturizasiyası

Referans: `D:\vivex\projects\SmartLife-web`

- Əvvəlki `src/app` və `src/features` arxitekturası tam çıxarıldı.
- Frontend referans layihənin işlək bölgüsünə keçirildi: `pages`, `layouts`, `configs`,
  `routes.jsx`, `services`, `store/slices`, `store/hooks`, `i18n`, `hooks`, `utils`,
  `components/common`, `components/ui` və `widgets/layout`.
- Səhifələr referansdakı `pages/<layout>/<page>/index.jsx` qaydasına keçirildi.
  Workspace və Users səhifəsinə aid modallar həmin səhifələrin `components` qovluğuna
  yerləşdirildi.
- Dashboard layout-u ayrıca `Sidenav`, `DashboardNavbar` və `Footer` widget-lərinə
  bölündü. Kliklənirmiş kimi görünən, amma işləməyən statik workspace switcher çıxarıldı.
- Route kataloqu `src/routes.jsx`, lazy page import-ları `src/configs` altında toplandı.
- `@` import alias-ı Vite və `jsconfig.json` səviyyəsində tətbiq edildi.
- Redux referansdakı formada `store/index.js`, `store/exports.js`, `store/hooks.js`,
  `store/hooks/useAuth.js` və `store/slices` strukturuna keçirildi.
- API qatları `services/http.js` və `services/api.js` altında ayrıldı. Validation
  cavabındakı `errors[]` artıq gizlədilmir və istifadəçiyə konkret xəta göstərilir.
- Workspace növü backend enum-u ilə uyğunlaşdırıldı: UI-dakı səhv `TEAM/ENTERPRISE`
  dəyərləri çıxarıldı, yalnız `PERSONAL/COMPANY` saxlanıldı.
- Real HTTP ssenarisində `COMPANY` workspace create və delete uğurlu yoxlanıldı.
- Auth səhifəsi SmartLife-web sign-in ekranının iki sütunlu kompozisiyası, animasiyası,
  dil menyusu, mobil xəbərdarlığı, store badge-ləri, QR paneli və footer quruluşuna uyğun
  yenidən yazıldı; SmartWeb branding tətbiq edildi.
- İstəyə uyğun olaraq auth səhifəsindən dark-mode switch və bütün auth dark-mode
  variantları çıxarıldı.
- Referansdakı App Store və Google Play light badge asset-ləri lokal layihədən götürüldü
  və işlək auth səhifəsində istifadə edildi.
- Referansdakı saxta xarici QR şəkli istifadə edilmədi. Auth səhifəsi Smart Back-in
  `auth/qr/sessions`, status polling və exchange endpoint-lərinə qoşuldu; QR kod backend
  tərəfindən data URL kimi yaradılır.
- QR StrictMode və yenidən-yaratma yarışlarına qarşı generation guard və timer cleanup
  əlavə edildi.
- `az`, `en`, `ru` auth tərcümələri ayrıca JSON fayllarında yaradıldı və i18next Redux
  dili ilə sinxronlaşdırıldı.
- `ReduxInitializer`, protected dashboard, privacy policy və 404 axınları işlək route-lara
  çevrildi.
- Köhnə importlar və boş qovluqlar tam təmizləndi.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu, 2266 modul build edildi.

## 2026-07-18 — Frontend skeleti və tam yeni auth dizaynı

Struktur:

- `App.jsx` SmartLife yanaşmasına uyğun yalnız əsas router və `Suspense` sərhədi saxlayan
  22 sətirlik tətbiq girişinə çevrildi; səhifə və dashboard təqdimat kodu buradan çıxarıldı.
- Müvəqqəti statik `/dashboard/prototype` route-u və böyük dashboard prototipi əsas tətbiq
  girişindən çıxarıldı. Real səhifələr yenə `routes` və layout modulları ilə idarə olunur.
- Login daxilində yığılmış QR polling/countdown məntiqi `useQrLogin` hook-una, QR görünüşü
  isə `QrLoginCard` komponentinə ayrıldı.
- Bütün auth səhifələrinin istifadə etdiyi `AuthFormPage`, form field, password field,
  feedback və submit komponentləri yenidən quruldu.

Yeni dizayn:

- SmartLife auth görünüşü kopyalanmadı; SmartWeb üçün sıfırdan fərqli “access workspace”
  konsepti hazırlandı.
- Desktop-da tünd navy məhsul/QR paneli, ağ form paneli, incə grid teksturası və mavi-cyan
  işıq effektləri yaradıldı; əvvəlki qırmızı/pink görünüş tam çıxarıldı.
- Məhsul panelində no-code platformanın vizual builder, auth/permission və layihə izolyasiyası
  üstünlükləri göstərilir.
- Login üçün real QR statusları, 20 saniyəlik countdown, scan/confirm/expired halları və
  manual refresh vahid kartda göstərilir.
- Mobil görünüşdə sol panel gizlənir və QR giriş əlçatan, yığıla bilən ayrıca bölmədə qalır.
- Form input, focus, loading, error/success, disabled Google OAuth və primary action halları
  vahid mavi komponent dili ilə yeniləndi.
- Dil seçimi və bütün yeni auth mətnləri Azərbaycan, ingilis və rus JSON fayllarına əlavə
  edildi; dark-mode switch auth ekranına əlavə edilmədi.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu, 1881 modul transform edildi.
- `/auth/sign-in` Vite runtime — HTTP 200.
- Sign-in source modulunun Vite transform-u — HTTP 200.
- Brauzer inteqrasiyası bu sessiyada mövcud browser instance qaytarmadığı üçün avtomatik
  screenshot yoxlaması aparılmadı; lint, production build və runtime yoxlamaları tamamlandı.
- Production serverə dəyişiklik edilmədi.

## 2026-07-18 — Auth split-screen və mobil QR qaydası

- Əvvəlki floating glass-card kompozisiyası çıxarıldı; auth ekranı real məhsul tipli tam
  hündürlüklü split-screen quruluşa keçirildi.
- Sol tərəf tam ağ, fokuslanmış auth iş sahəsidir; logo, dil seçimi, form və footer burada
  vahid şaquli sistemlə yerləşdirildi.
- Sağ tərəf ayrıca tünd visual studio sahəsidir; Three.js səhnəsi, platforma mesajı və
  desktop QR terminalı yalnız bu hissədə göstərilir.
- Süni orb/noise/glass effektləri auth formundan çıxarıldı, tipoqrafiya və boşluqlar daha
  sakit editorial məhsul dilinə keçirildi.
- Telefon və tablet görünüşündən QR bölməsi tam çıxarıldı; əvvəlki mobil `<details>` QR
  komponenti silindi.
- Mobil cihazda QR sadəcə gizlədilmir: `useQrLogin(language, enabled)` kontraktı əlavə
  edildi və `min-width: 1024px` media query ödənmədikdə QR create/poll/countdown işləmir.
- Ekran desktop-dan mobilə dəyişdikdə mövcud QR polling timer-i və generation dərhal
  dayandırılır; desktop-a qayıtdıqda yeni challenge təhlükəsiz şəkildə yaradılır.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu.
- Mobil QR markup-u sign-in səhifəsindən çıxarıldı və QR hook desktop media şərti ilə
  qorundu.
- In-app browser aktiv instance qaytarmadığı üçün avtomatik desktop/mobile screenshot
  yoxlaması aparılmadı.
- Production serverə dəyişiklik edilmədi.

## 2026-07-18 — Three.js auth studio redesign

- Əvvəlki klassik split-card auth görünüşü tam çıxarıldı və bütöv qaranlıq “visual system
  studio” kompozisiyası ilə əvəz edildi.
- Layihəyə `three` dependency-si əlavə edildi; 3D kod React-dan birbaşa, əlavə render
  framework-u olmadan idarə olunur.
- `AuthScene.jsx` yaradıldı: əlaqəli node-lar, wireframe sistem nüvəsi, səhifə blokları,
  məlumat əlaqələri və particle sahəsi platformanın no-code məntiqini vizuallaşdırır.
- 3D dünya pointer hərəkətinə yumşaq parallax reaksiyası verir; `prefers-reduced-motion`
  aktiv olduqda davamlı animasiya minimuma endirilir.
- Canvas ölçüsü `ResizeObserver` ilə konteynerə uyğunlaşır, device pixel ratio limitlənir və
  unmount zamanı geometry/material/renderer resursları tam dispose olunur.
- WebGL yaradıla bilməyən cihazlar üçün təhlükəsiz CSS fallback saxlanıldı; auth formunun
  işləməsi 3D səhnədən asılı deyil.
- Three.js səhnəsi `React.lazy` ilə ayrıca chunk-a ayrıldı və dashboard bundle-na daxil edilmir.
- Auth layout üzən ağ iş panelinə, qlobal şüşə dil seçiminə və yeni indigo/blue/cyan form
  komponent dilinə keçirildi.
- Login QR paneli daha kompakt təhlükəsizlik terminalı kimi yenidən quruldu; real QR,
  countdown, scanned/expired və refresh funksiyaları qorundu.
- Mobil görünüşdə 3D canvas yüklənmir/göstərilmir, form tam en istifadə edir və QR giriş
  əvvəlki kimi ayrıca açılan bölmədən əlçatandır.

Yoxlama:

- `npm install three` — uğurlu, audit nəticəsi 0 vulnerability.
- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu; Three.js ayrıca lazy chunk kimi yaradıldı.
- `/auth/sign-in` Vite runtime — HTTP 200.
- `AuthScene.jsx` Vite transform — HTTP 200.
- Three.js səhnəsi ayrıca 136.79 kB gzip lazy chunk-dır; Vite minified chunk ölçüsü üçün
  500 kB məlumat warning-i verir, lakin build uğurla tamamlanır və bu chunk yalnız auth
  desktop səhnəsi tələb ediləndə yüklənir.
- In-app browser bu sessiyada aktiv browser instance qaytarmadığı üçün avtomatik screenshot
  yoxlaması aparılmadı.
- Production serverə dəyişiklik edilmədi.

## 2026-07-18 — Backend auth imkanlarının tam frontend inteqrasiyası

Public auth səhifələri:

- Login səhifəsinə register, forgot password, email verification və Google OAuth keçidləri
  əlavə edildi.
- Register səhifəsi backend-in username/email/password/phone/profile contract-ına qoşuldu
  və uğurlu qeydiyyatdan sonra yaranan sessiyanı Redux-da aktivləşdirir.
- Forgot password və reset password səhifələri real request/reset endpoint-lərinə bağlandı.
- Email verification səhifəsi həm məktub istəmə, həm token confirmation rejimini dəstəkləyir.
- Login `requiresTwoFactor` qaytardıqda challenge sessionStorage-da saxlanılır və ayrıca 2FA
  səhifəsində TOTP və ya recovery code ilə giriş tamamlanır.
- Google callback səhifəsi URL-də token daşımayan birdəfəlik handoff ticket-i exchange edir.
- Bütün public auth səhifələri responsive, ortaq auth form komponentləri və `az/en/ru`
  JSON tərcümələri ilə quruldu.

Authenticated auth idarəsi:

- Dashboard-a `Hesab və təhlükəsizlik` səhifəsi əlavə edildi.
- Hesab məlumatları, email verification request, password change, TOTP setup/enable/disable,
  recovery code regenerate, aktiv session list/revoke, logout-all və auth audit UI-ları real
  endpoint-lərə qoşuldu.
- QR mobile deep-link/token üçün scan → device review → approve/deny səhifəsi əlavə edildi.
- Password və 2FA security rotation-dan sonra etibarsız qalan sessiya UI-dan da düzgün
  təmizlənir və istifadəçi login səhifəsinə yönləndirilir.

Sessiya və router:

- HTTP qatına access-token bitdikdə tək refresh request işlədən concurrency-safe rotation,
  request retry, Redux token synchronization və uğursuz refresh zamanı avtomatik session
  cleanup əlavə edildi.
- Protected route-un səhv `/login` redirect-i `/auth/sign-in` ilə düzəldildi.
- Paralel yaradılmış statik root dashboard prototipi silinmədi; `/dashboard/prototype`
  route-unda qorundu və əsas React Router yenidən aktivləşdirildi.
- Google düyməsi `VITE_GOOGLE_OAUTH_ENABLED` flag-i ilə server konfiqurasiyasına bağlandı.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu, 2281 modul build edildi.
- `az/en/ru` JSON parse — uğurlu.
- Boş frontend source qovluğu — 0.
- Production preview-də 10 auth/security/prototype route-u — 10/10 HTTP 200 və app root.
- Backend real system audit — 105/105 HTTP ssenarisi uğurlu.
- Backend xüsusi auth audit — 28/28 auth ssenarisi uğurlu.
- Test prosesləri dayandırıldı, test database məlumatları cleanup edildi və production
  serverə dəyişiklik edilmədi.

## 2026-07-18 — QR yenilənmə müddəti

- QR login kodunun frontend sayğacı backend-in 20 saniyəlik real etibarlılıq müddətinə
  bağlandı.
- Müddət tamamlandıqdan 250 ms sonra frontend avtomatik yeni QR challenge yaradır;
  istifadəçinin manual refresh düyməsinə basması tələb olunmur.
- `npm run lint` və `npm run build` uğurlu tamamlandı.
- Boş source qovluğu — 0.
- Köhnə `features/app/router/api-client` import referansı — 0.
- `/auth/sign-in` Vite runtime — HTTP 200.
- Auth source modulunun Vite transform-u — HTTP 200.
- Frontend `/api` proxy üzərindən real QR create — uğurlu və PNG data URL təsdiqləndi.
- Backend QR create/status ayrıca yoxlandı: status `CREATED`, poll intervalı 1500 ms.
- In-app browser səthi mövcud olmadığı üçün avtomatik vizual screenshot müqayisəsi
  aparılmadı; build, runtime, modul transform və API inteqrasiya yoxlamaları tamamlandı.
- Production serverə dəyişiklik edilmədi.

## 2026-07-18 — Auth ekranının referensə uyğunlaşdırılması

- Sign-in kartının desktop hündürlüyü referens kompozisiyaya uyğunlaşdırıldı: header,
  604px əsas content sahəsi və ayrıca footer quruldu.
- QR hissəsindəki çəhrayı fon tam çıxarıldı; panel ağ fonda, sol sərhəd xətti ilə login
  formasından ayrıldı.
- Login düyməsi referensdəki qırmızı, böyük hərfli və yüngül kölgəli formaya gətirildi.
- QR kartının ölçüsü və kölgəsi referensə yaxınlaşdırıldı, backend-in `expiresAt` dəyərindən
  hesablanan real saniyəlik geri sayım əlavə edildi.
- QR status və geri sayım mətnləri hardcode saxlanmadı; `az`, `en`, `ru` JSON
  tərcümələrinə keçirildi.
- Azərbaycan dili üçün başlıq və identifier sahəsi referens mətnlərinə uyğunlaşdırıldı.
- Əvvəlki tələbə əsasən dark-mode switch əlavə edilmədi.

Yoxlama:

- `npm run lint` — uğurlu, 0 xəta və 0 warning.
- `npm run build` — uğurlu, 2266 modul build edildi.
## 2026-07-19 — Google OAuth frontend activation contract

- Frontend Google login düyməsinin yalnız backend Google credential-ləri hazır olduqdan sonra
  aktivləşdirilməsi `.env.example` daxilində açıq qeyd edildi.
- Aktivləşdirmə contract-ı `VITE_GOOGLE_OAUTH_ENABLED=true` olaraq saxlanıldı; real secret
  frontend-ə əlavə edilmir.
- Google Client Secret yalnız backend `.env` daxilində qalır.

## 2026-08-08 — Netlify canlı Socket.IO transport düzəlişi

- Netlify redirect proxy-si WebSocket upgrade-i origin VM-ə ötürmədiyi üçün production build-də
  Socket.IO transportu `polling` olaraq konfiqurasiya edildi.
- Lokal development üçün `websocket,polling` kombinasiyası saxlanıldı.
- Transport seçimi `VITE_SOCKET_TRANSPORTS` environment contract-ına çıxarıldı.
- Netlify production endpoint-i üzərindən Socket.IO handshake və gateway-ə çatdırılma yoxlandı:
  transport açıldı, gözlənilən `LIVE_AUTH_INVALID` cavabı gateway-dən alındı.
- `npm run build` uğurlu tamamlandı. Mövcud, bu dəyişikliklə əlaqəsiz 9 lint xətası ayrıca qalır.

## 2026-08-08 — Saytlar bölməsinin Root panelinə ayrılması

- Platformadakı bütün yayımlanmış saytları göstərən `Saytlar` bölməsi Owner Studio menyusundan və
  `/studio/sites` route ağacından çıxarıldı.
- `/admin/sites` səhifəsi `rootOnly` ilə qorundu; Root olmayan platform adminləri menyunu görmür və
  route-a birbaşa daxil ola bilmir.
- Frontend production build uğurla tamamlandı.

## 2026-08-08 — Production sayt linklərinin localhost fallback düzəlişi

- Studio tənzimləmələri və domen kartlarındakı canlı sayt linkləri vahid
  `publicApplicationUrl` helper-inə keçirildi.
- Public frontend-də `.localhost` platform mapping-i olduqda link artıq işləməyən subdomainə deyil,
  `/app/{applicationId}/site` runtime route-na yönəlir.
- Lokal development-də `*.localhost:3001`, real custom domen olduqda isə `https://domain` davranışı
  saxlanıldı.
- Frontend production build uğurla tamamlandı.

## 2026-10-18 — SmartCare və appointment frontend buraxılış sərtləşdirməsi

- SmartCare qoruma parametrinin redaktəsi installation versiyasına bağlandı; paralel uzaq
  dəyişiklik olduqda köhnə draft yeni versiya ilə saxlanmır və istifadəçidən son vəziyyəti
  yükləmək tələb olunur.
- Application access məlumatı tətbiq dəyişəndə və access sorğusu uğursuz olduqda dərhal
  təmizlənir; capability lifecycle əməliyyatları workspace `ROOT/OWNER/ADMIN`, SmartCare
  idarəetməsi isə authoritative application owner icazəsi ilə məhdudlaşdırıldı.
- Runtime appointment əməliyyatları hər sətir üzrə real iştirakçı/provider/moderator
  münasibətindən hesablanır; aktiv application membership-i olmayan root booking edə bilmir.
- Studio appointment idarəetməsi yalnız yayımlanmış release və cari installation manifesti
  uyğun olduqda runtime konfiqurasiyası ilə işləyir; uyğunluq sübut olunmadıqda əməliyyatlar
  izahlı şəkildə bloklanır.
- Appointment capability üçün RBAC tələbi install ekranında izah edilir və RBAC-dan kənarda
  quraşdırma deaktivdir.
- Netlify proxy qaydalarına wildcard-dan əvvəl dəqiq `/api/docs-json` yönləndirməsi əlavə edildi.
