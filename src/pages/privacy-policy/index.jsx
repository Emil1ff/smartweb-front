import { Link } from "react-router-dom";

export default function PrivacyPolicyPage() {
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-900">Məxfilik siyasəti</h1>
        <p className="mt-5 leading-7 text-slate-600">
          SmartWeb hesab, təhlükəsizlik sessiyası və istifadəçinin yaratdığı
          platforma məlumatlarını xidməti təqdim etmək və hesabı qorumaq
          məqsədilə emal edir. Şifrələr açıq formada saxlanılmır.
        </p>
        <p className="mt-4 leading-7 text-slate-600">
          İstifadəçi aktiv sessiyalarını görə, seçilmiş sessiyanı və ya bütün
          sessiyaları bağlaya, profil məlumatlarını yeniləyə bilər.
        </p>
        <Link
          className="mt-7 inline-block text-sm font-semibold text-blue-600"
          to="/auth/sign-in"
        >
          Giriş səhifəsinə qayıt
        </Link>
      </article>
    </main>
  );
}
