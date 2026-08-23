import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export default function PrivacyPolicyPage() {
  const { t } = useTranslation();
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-12">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-3xl font-bold text-slate-900">
          {t("privacyPolicy.title")}
        </h1>
        <p className="mt-5 leading-7 text-slate-600">
          {t("privacyPolicy.paragraph1")}
        </p>
        <p className="mt-4 leading-7 text-slate-600">
          {t("privacyPolicy.paragraph2")}
        </p>
        <Link
          className="mt-7 inline-block text-sm font-semibold text-blue-600"
          to="/auth/sign-in"
        >
          {t("privacyPolicy.backToSignIn")}
        </Link>
      </article>
    </main>
  );
}
