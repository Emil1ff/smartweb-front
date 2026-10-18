# SmartWeb Frontend

SmartWeb-in React, Redux Toolkit, React Router və Tailwind CSS əsaslı istifadəçi
interfeysidir. Tətbiq üç ayrı təcrübəni bir frontend daxilində saxlayır:

- platforma administrator paneli;
- layihə sahibinin no-code Builder Studio-su;
- yaradılmış sistemlərin panel və rol əsaslı canlı runtime-ı.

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

Bu komanda lint və production build-i birlikdə işlədir. Ayrı yoxlamalar:

```powershell
npm run lint
npm run build
```

Eyni gate-lər pull request və `main`/`master` push-larında GitHub Actions-da
işlədilir.

Lokal təqdimat ssenarisi backend repository-sindəki
`docs/technical/PRESENTATION-RUNBOOK.md` sənədində saxlanılır.
