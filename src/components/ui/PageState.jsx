import { AlertCircle, Inbox, LoaderCircle } from "lucide-react";
import { Button } from "./Button";

export function PageState({ type, title, description, actionLabel, onAction }) {
  const Icon =
    type === "loading" ? LoaderCircle : type === "error" ? AlertCircle : Inbox;

  return (
    <div className="dashboard-state flex min-h-72 flex-col items-center justify-center p-8 text-center">
      <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-500 shadow-inner dark:bg-slate-800">
        <Icon
          className={`size-6 ${type === "loading" ? "animate-spin" : ""}`}
        />
      </span>
      <h2 className="text-base font-bold text-slate-900 dark:text-white">
        {title}
      </h2>
      {description && (
        <p className="mt-2 max-w-md text-sm text-slate-500">{description}</p>
      )}
      {actionLabel && (
        <Button className="mt-5" variant="secondary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
