export function SecurityCard({ title, description, children, action }) {
  return (
    <section className="dashboard-surface overflow-hidden">
      <header className="flex flex-col gap-3 border-b border-slate-200 p-5 dark:border-slate-800 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">
            {title}
          </h2>
          {description && (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          )}
        </div>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function InlineFeedback({ error, success }) {
  if (!error && !success) return null;
  return (
    <p
      className={`rounded-lg border p-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}
      role={error ? "alert" : "status"}
    >
      {error || success}
    </p>
  );
}
