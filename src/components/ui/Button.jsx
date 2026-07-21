export function Button({ className = "", variant = "primary", ...props }) {
  const variants = {
    primary:
      "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-[0_8px_20px_rgba(79,70,229,0.18)] hover:-translate-y-0.5 hover:shadow-[0_12px_26px_rgba(79,70,229,0.25)] disabled:bg-blue-300",
    secondary:
      "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
    danger: "bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300",
    ghost:
      "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
  };

  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      type="button"
      {...props}
    />
  );
}
