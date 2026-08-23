import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function NotFound() {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 p-6 text-center">
      <div>
        <strong className="text-7xl text-blue-600">404</strong>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          {t("common.notFound.title")}
        </h1>
        <Link
          className="mt-6 inline-block rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
          to="/"
        >
          {t("common.notFound.action")}
        </Link>
      </div>
    </main>
  );
}

export default NotFound;
