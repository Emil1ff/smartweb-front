import {
  BellRing,
  CheckCircle2,
  Clock3,
  Link2,
  Megaphone,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  UsersRound,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { notificationApi } from "@/services/api";
import { fetchUsers } from "@/store/slices/usersSlice";
import { AutomationRules } from "@/pages/admin/notifications/AutomationRules";

const initialForm = {
  title: "",
  message: "",
  type: "INFO",
  audience: "ALL",
  actionUrl: "",
  expiresAt: "",
  templateKey: "",
};

export function AdminNotificationsPage() {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const users = useSelector((state) => state.users.items);
  const [form, setForm] = useState(initialForm);
  const [selected, setSelected] = useState([]);
  const [search, setSearch] = useState("");
  const [sent, setSent] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function loadSent() {
    try {
      setSent((await notificationApi.sent(language, token)).data.notifications);
    } catch {
      setSent([]);
    }
  }

  useEffect(() => {
    dispatch(fetchUsers({}));
  }, [dispatch, language]);
  useEffect(() => {
    let active = true;
    notificationApi
      .sent(language, token)
      .then((response) => {
        if (active) setSent(response.data.notifications);
      })
      .catch(() => {
        if (active) setSent([]);
      });
    notificationApi
      .templates(language, token)
      .then((response) => {
        if (active) setTemplates(response.data.templates ?? []);
      })
      .catch(() => {
        if (active) setTemplates([]);
      });
    return () => {
      active = false;
    };
  }, [language, token]);

  const filteredUsers = useMemo(() => {
    const value = search.trim().toLowerCase();
    return users.filter(
      (user) =>
        !value ||
        `${user.username} ${user.email} ${user.profile?.firstName ?? ""} ${user.profile?.lastName ?? ""}`
          .toLowerCase()
          .includes(value),
    );
  }, [search, users]);

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function toggleUser(id) {
    setSelected((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    );
  }

  function applyTemplate(key) {
    if (!key) {
      update("templateKey", "");
      return;
    }
    const template = templates.find((item) => item.key === key);
    if (!template) return;
    setForm((current) => ({
      ...current,
      templateKey: template.key,
      title: template.title ?? "",
      message: template.message ?? template.body ?? "",
      type: template.type ?? current.type,
    }));
  }

  async function submit(event) {
    event.preventDefault();
    if (form.audience === "SELECTED" && !selected.length) {
      setMessage("Ən azı bir istifadəçi seçin.");
      return;
    }
    setStatus("loading");
    setMessage("");
    try {
      const payload = {
        title: form.title || undefined,
        message: form.message || undefined,
        type: form.type,
        audience: form.audience,
        templateKey: form.templateKey || undefined,
        actionUrl: form.actionUrl || undefined,
        expiresAt: form.expiresAt
          ? new Date(form.expiresAt).toISOString()
          : undefined,
        userIds: form.audience === "SELECTED" ? selected : undefined,
      };
      const response = await notificationApi.send(language, token, payload);
      setMessage(
        `${response.data.recipientCount} istifadəçiyə bildiriş göndərildi${
          response.data.emailSent ? ` · ${response.data.emailSent} e-poçt` : ""
        }.`,
      );
      setForm(initialForm);
      setSelected([]);
      setStatus("succeeded");
      await loadSent();
    } catch (error) {
      setStatus("failed");
      setMessage(error.message);
    }
  }

  return (
    <div className="dashboard-page space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-indigo-950 via-slate-950 to-violet-950 p-6 text-white shadow-2xl sm:p-8">
        <div className="absolute right-0 top-0 size-72 translate-x-1/3 -translate-y-1/3 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-xs font-black uppercase tracking-[.2em] text-violet-300">
              <Megaphone className="size-4" /> Communication hub
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-4xl">
              Canlı bildirişlər
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Bütün platformaya və ya seçilmiş istifadəçilərə real vaxtda
              məqsədli bildiriş göndərin.
            </p>
          </div>
          <div className="flex gap-3">
            <Metric label="Göndəriş" value={sent.length} />
            <Metric label="İstifadəçi" value={users.length} />
          </div>
        </div>
      </header>

      <AutomationRules />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <form
          className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-7"
          onSubmit={submit}
        >
          <div className="mb-6 flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300">
              <BellRing className="size-5" />
            </span>
            <div>
              <h2 className="font-black text-slate-950 dark:text-white">
                Yeni bildiriş yarat
              </h2>
              <p className="text-xs text-slate-500">
                Mesaj outbox vasitəsilə etibarlı çatdırılır.
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field className="sm:col-span-2" label="Şablon">
              <select
                className="field w-full"
                onChange={(e) => applyTemplate(e.target.value)}
                value={form.templateKey}
              >
                <option value="">Sərbəst mətn (şablonsuz)</option>
                {templates.map((template) => (
                  <option key={template.key} value={template.key}>
                    {template.label || template.key} — {template.title}
                  </option>
                ))}
              </select>
            </Field>
            <Field className="sm:col-span-2" label="Başlıq">
              <input
                className="field w-full"
                maxLength={160}
                onChange={(e) => update("title", e.target.value)}
                required={!form.templateKey}
                value={form.title}
              />
            </Field>
            <Field className="sm:col-span-2" label="Mesaj">
              <textarea
                className="field min-h-32 w-full resize-y"
                maxLength={2000}
                onChange={(e) => update("message", e.target.value)}
                required={!form.templateKey}
                value={form.message}
              />
            </Field>
            <Field label="Bildiriş növü">
              <select
                className="field w-full"
                onChange={(e) => update("type", e.target.value)}
                value={form.type}
              >
                <option value="INFO">Məlumat</option>
                <option value="SUCCESS">Uğur</option>
                <option value="WARNING">Xəbərdarlıq</option>
                <option value="SECURITY">Təhlükəsizlik</option>
                <option value="SYSTEM">Sistem</option>
              </select>
            </Field>
            <Field label="Auditoriya">
              <select
                className="field w-full"
                onChange={(e) => update("audience", e.target.value)}
                value={form.audience}
              >
                <option value="ALL">Bütün aktiv istifadəçilər</option>
                <option value="SELECTED">Seçilmiş istifadəçilər</option>
              </select>
            </Field>
            <Field label="Daxili keçid">
              <div className="relative">
                <Link2 className="absolute left-3 top-3 size-4 text-slate-400" />
                <input
                  className="field w-full pl-10"
                  onChange={(e) => update("actionUrl", e.target.value)}
                  placeholder="/studio/workspaces"
                  value={form.actionUrl}
                />
              </div>
            </Field>
            <Field label="Bitmə vaxtı">
              <input
                className="field w-full"
                min={new Date().toISOString().slice(0, 16)}
                onChange={(e) => update("expiresAt", e.target.value)}
                type="datetime-local"
                value={form.expiresAt}
              />
            </Field>
          </div>

          {form.audience === "SELECTED" && (
            <section className="mt-5 rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="relative mb-3">
                <Search className="absolute left-3 top-3 size-4 text-slate-400" />
                <input
                  className="field w-full pl-10"
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="İstifadəçi axtar..."
                  value={search}
                />
              </div>
              <div className="max-h-56 space-y-1 overflow-y-auto">
                {filteredUsers.map((user) => (
                  <button
                    className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${selected.includes(user.id) ? "bg-indigo-50 ring-1 ring-indigo-200 dark:bg-indigo-500/10 dark:ring-indigo-500/20" : "hover:bg-slate-50 dark:hover:bg-slate-900"}`}
                    key={user.id}
                    onClick={() => toggleUser(user.id)}
                    type="button"
                  >
                    <span className="grid size-9 place-items-center rounded-xl bg-slate-100 text-xs font-black text-slate-600 dark:bg-slate-800 dark:text-slate-200">
                      {(user.username || user.email)[0].toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <strong className="block truncate text-xs text-slate-800 dark:text-slate-100">
                        {user.profile?.firstName
                          ? `${user.profile.firstName} ${user.profile.lastName ?? ""}`
                          : user.username}
                      </strong>
                      <small className="block truncate text-[10px] text-slate-400">
                        {user.email}
                      </small>
                    </span>
                    {selected.includes(user.id) && (
                      <CheckCircle2 className="size-4 text-indigo-500" />
                    )}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] font-bold text-slate-400">
                {selected.length} istifadəçi seçilib
              </p>
            </section>
          )}

          {message && (
            <p
              className={`mt-5 rounded-xl px-4 py-3 text-xs font-semibold ${status === "failed" ? "bg-red-50 text-red-600 dark:bg-red-500/10" : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10"}`}
            >
              {message}
            </p>
          )}
          <button
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-xs font-black text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 disabled:opacity-50 dark:shadow-indigo-950"
            disabled={status === "loading"}
            type="submit"
          >
            <Send className="size-4" />{" "}
            {status === "loading" ? "Göndərilir..." : "Bildirişi indi göndər"}
          </button>
        </form>

        <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-black text-slate-950 dark:text-white">
                Son göndərişlər
              </h2>
              <p className="text-xs text-slate-500">
                Platformanın bildiriş tarixçəsi
              </p>
            </div>
            <Clock3 className="size-5 text-slate-400" />
          </div>
          <div className="space-y-2">
            {sent.map((item) => (
              <article
                className="rounded-2xl border border-slate-100 p-4 dark:border-slate-800"
                key={item.id}
              >
                <div className="flex gap-3">
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-xl ${typeStyle(item.type)}`}
                  >
                    {item.type === "SECURITY" ? (
                      <ShieldAlert className="size-4" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <strong className="line-clamp-1 text-xs text-slate-900 dark:text-white">
                        {item.title}
                      </strong>
                      <span className="flex shrink-0 items-center gap-1 text-[9px] font-bold text-slate-400">
                        <UsersRound className="size-3" />{" "}
                        {item._count?.recipients ?? 0}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-slate-500">
                      {item.message}
                    </p>
                    <p className="mt-2 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {new Intl.DateTimeFormat("az-AZ", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(item.createdAt))}
                    </p>
                  </div>
                </div>
              </article>
            ))}
            {!sent.length && (
              <div className="grid min-h-64 place-items-center text-center">
                <div>
                  <Megaphone className="mx-auto size-8 text-slate-300" />
                  <p className="mt-3 text-sm font-bold text-slate-600 dark:text-slate-300">
                    Göndəriş tarixçəsi boşdur
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Field({ label, className = "", children }) {
  return (
    <label className={className}>
      <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}
function Metric({ label, value }) {
  return (
    <div className="min-w-24 rounded-2xl border border-white/10 bg-white/[.07] px-4 py-3">
      <strong className="text-xl font-black">{value}</strong>
      <p className="text-[9px] font-black uppercase tracking-wider text-slate-400">
        {label}
      </p>
    </div>
  );
}
function typeStyle(type) {
  return type === "SECURITY"
    ? "bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-300"
    : type === "WARNING"
      ? "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300"
      : "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300";
}

export default AdminNotificationsPage;
