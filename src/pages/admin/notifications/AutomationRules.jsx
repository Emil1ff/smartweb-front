import {
  Activity,
  BellRing,
  Clock3,
  Mail,
  Play,
  Plus,
  Power,
  Trash2,
  Workflow,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notificationApi } from "@/services/api";

const PRESETS = {
  BILLING_PAST_DUE: {
    label: "Gecikmiş ödəniş",
    description:
      "Vaxtı keçmiş hesabları tapır, planı PAST_DUE edir və workspace sahiblərinə bildirir.",
    templateKey: "BILLING_OVERDUE",
    config: {},
  },
  EMAIL_VERIFICATION_REMINDER: {
    label: "E-poçt təsdiqi xatırlatması",
    description:
      "Müəyyən yaşdan köhnə, təsdiqlənməmiş aktiv hesablara xatırlatma göndərir.",
    templateKey: "EMAIL_VERIFICATION_REMINDER",
    config: { minimumAccountAgeHours: 24, maxRecipients: 200 },
  },
  WORKSPACE_STORAGE_THRESHOLD: {
    label: "Storage həddi",
    description:
      "Fayl istifadəsi həddi keçən workspace sahiblərini xəbərdar edir.",
    templateKey: "WORKSPACE_STORAGE_THRESHOLD",
    config: { thresholdMb: 1024, maxWorkspaces: 100 },
  },
  OUTBOX_FAILURE: {
    label: "Çatdırılma növbəsi xətası",
    description:
      "Dead-letter növbəsində xəta həddi keçilərsə Root istifadəçilərinə təhlükəsizlik bildirişi göndərir.",
    templateKey: "OUTBOX_FAILURE",
    config: { lookbackMinutes: 60, thresholdCount: 1 },
  },
};

const buildForm = (trigger = "BILLING_PAST_DUE") => ({
  name: PRESETS[trigger].label,
  description: PRESETS[trigger].description,
  trigger,
  templateKey: PRESETS[trigger].templateKey,
  isActive: false,
  sendInApp: true,
  sendEmail: true,
  intervalMinutes: 60,
  cooldownMinutes: 1440,
  config: { ...PRESETS[trigger].config },
});

export function AutomationRules() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(buildForm);
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const submitLock = useRef(false);

  const load = useCallback(async () => {
    const response = await notificationApi.automationRules(language, token);
    setRules(response.data.rules ?? []);
  }, [language, token]);

  useEffect(() => {
    let active = true;
    notificationApi
      .automationRules(language, token)
      .then((response) => {
        if (active) setRules(response.data.rules ?? []);
      })
      .catch((error) => {
        if (active) setFeedback({ type: "error", text: error.message });
      });
    return () => {
      active = false;
    };
  }, [language, token]);

  const availableTriggers = useMemo(
    () =>
      Object.keys(PRESETS).filter(
        (key) => !rules.some((rule) => rule.trigger === key),
      ),
    [rules],
  );

  function chooseTrigger(trigger) {
    const preset = PRESETS[trigger];
    setForm((current) => ({
      ...current,
      trigger,
      name: preset.label,
      description: preset.description,
      templateKey: preset.templateKey,
      config: { ...preset.config },
    }));
  }

  function toggleCreate() {
    if (expanded) {
      setExpanded(false);
      return;
    }
    const firstAvailable = availableTriggers[0];
    if (!firstAvailable) return;
    setForm(buildForm(firstAvailable));
    setFeedback({ type: "", text: "" });
    setExpanded(true);
  }

  async function create(event) {
    event.preventDefault();
    if (submitLock.current) return;
    const existing = rules.find((rule) => rule.trigger === form.trigger);
    if (existing) {
      setExpanded(false);
      setFeedback({
        type: "error",
        text: `Bu trigger üçün “${existing.name}” qaydası artıq mövcuddur. Aşağıdakı kartdan onu aktivləşdirə bilərsiniz.`,
      });
      return;
    }
    submitLock.current = true;
    setBusy("create");
    setFeedback({ type: "", text: "" });
    try {
      await notificationApi.createAutomationRule(language, token, form);
      await load();
      setExpanded(false);
      setFeedback({
        type: "success",
        text: "Avtomatik bildiriş qaydası yaradıldı.",
      });
    } catch (error) {
      if (error.code === "NOTIFICATION_AUTOMATION_TRIGGER_EXISTS") {
        await load();
        setExpanded(false);
        setFeedback({
          type: "error",
          text: "Bu avtomatlaşdırma artıq yaradılıb. Aşağıdakı mövcud qaydanı aktivləşdirin və ya sazlamalarını dəyişin.",
        });
      } else {
        setFeedback({ type: "error", text: error.message });
      }
    } finally {
      submitLock.current = false;
      setBusy("");
    }
  }

  async function update(rule, patch) {
    setBusy(rule.id);
    try {
      await notificationApi.updateAutomationRule(language, token, rule.id, {
        ...patch,
        version: rule.version,
      });
      await load();
      setFeedback({ type: "success", text: "Qayda yeniləndi." });
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setBusy("");
    }
  }

  async function run(rule) {
    setBusy(`run:${rule.id}`);
    try {
      const response = await notificationApi.runAutomationRule(
        language,
        token,
        rule.id,
      );
      const result = response.data.run;
      await load();
      setFeedback({
        type: "success",
        text: response.data.deduplicated
          ? "Bu cooldown pəncərəsində qayda artıq icra edilmişdi; təkrar göndəriş edilmədi."
          : `İcra tamamlandı: ${result.matchedCount} uyğun obyekt, ${result.recipientCount} in-app, ${result.emailSent} e-poçt.`,
      });
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setBusy("");
    }
  }

  async function remove(rule) {
    setBusy(rule.id);
    try {
      await notificationApi.deleteAutomationRule(language, token, rule.id);
      await load();
      setFeedback({ type: "success", text: "Qayda silindi." });
      setConfirmDelete(null);
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-950 sm:p-7">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300">
            <Workflow className="size-5" />
          </span>
          <div>
            <h2 className="font-black text-slate-950 dark:text-white">
              Avtomatik bildiriş qaydaları
            </h2>
            <p className="mt-1 max-w-3xl text-xs leading-5 text-slate-500">
              Sistem hadisələrini periodik yoxlayır. Cooldown eyni hadisənin
              təkrar göndərilməsini, outbox isə canlı çatdırılmanın itməsini
              önləyir.
            </p>
          </div>
        </div>
        <Button
          disabled={!availableTriggers.length}
          onClick={toggleCreate}
          variant="secondary"
        >
          <Plus className="size-4" /> Yeni qayda
        </Button>
      </div>

      {feedback.text && (
        <p
          className={`mt-4 rounded-xl px-4 py-3 text-xs font-bold ${feedback.type === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}
        >
          {feedback.text}
        </p>
      )}

      {expanded && availableTriggers.length > 0 && (
        <form
          className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-2 xl:grid-cols-4"
          onSubmit={create}
        >
          <Field label="Trigger">
            <select
              className="field w-full"
              onChange={(event) => chooseTrigger(event.target.value)}
              value={form.trigger}
            >
              {availableTriggers.map((trigger) => (
                <option key={trigger} value={trigger}>
                  {PRESETS[trigger].label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Qaydanın adı">
            <input
              className="field w-full"
              maxLength={120}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
              value={form.name}
            />
          </Field>
          <Field label="Yoxlama intervalı (dəqiqə)">
            <input
              className="field w-full"
              min="5"
              max="10080"
              onChange={(event) =>
                setForm({
                  ...form,
                  intervalMinutes: Number(event.target.value),
                })
              }
              type="number"
              value={form.intervalMinutes}
            />
          </Field>
          <Field label="Təkrar bloklama (dəqiqə)">
            <input
              className="field w-full"
              min="5"
              max="43200"
              onChange={(event) =>
                setForm({
                  ...form,
                  cooldownMinutes: Number(event.target.value),
                })
              }
              type="number"
              value={form.cooldownMinutes}
            />
          </Field>
          <div className="sm:col-span-2 xl:col-span-4">
            <TriggerConfig form={form} setForm={setForm} />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input
              checked={form.sendInApp}
              onChange={(event) =>
                setForm({ ...form, sendInApp: event.target.checked })
              }
              type="checkbox"
            />{" "}
            <BellRing className="size-4" /> In-app + canlı popup
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input
              checked={form.sendEmail}
              onChange={(event) =>
                setForm({ ...form, sendEmail: event.target.checked })
              }
              type="checkbox"
            />{" "}
            <Mail className="size-4" /> E-poçt
          </label>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input
              checked={form.isActive}
              onChange={(event) =>
                setForm({ ...form, isActive: event.target.checked })
              }
              type="checkbox"
            />{" "}
            <Power className="size-4" /> Yaradılan kimi aktiv et
          </label>
          <Button
            disabled={busy === "create" || (!form.sendInApp && !form.sendEmail)}
            type="submit"
          >
            Yarat
          </Button>
        </form>
      )}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {rules.map((rule) => {
          const last = rule.runs?.[0];
          return (
            <article
              className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800"
              key={rule.id}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-indigo-600">
                    {PRESETS[rule.trigger]?.label ?? rule.trigger}
                  </p>
                  <h3 className="mt-1 font-black text-slate-900 dark:text-white">
                    {rule.name}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    {rule.description || PRESETS[rule.trigger]?.description}
                  </p>
                </div>
                <button
                  aria-label="Aktivliyi dəyiş"
                  className={`relative h-7 w-12 rounded-full transition ${rule.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
                  disabled={busy === rule.id}
                  onClick={() => update(rule, { isActive: !rule.isActive })}
                  type="button"
                >
                  <span
                    className={`absolute top-1 size-5 rounded-full bg-white shadow transition ${rule.isActive ? "left-6" : "left-1"}`}
                  />
                </button>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-500 sm:grid-cols-4">
                <Meta
                  icon={Clock3}
                  label="Interval"
                  value={`${rule.intervalMinutes} dəq`}
                />
                <Meta
                  icon={Activity}
                  label="Cooldown"
                  value={`${rule.cooldownMinutes} dəq`}
                />
                <Meta
                  icon={BellRing}
                  label="In-app"
                  value={rule.sendInApp ? "Aktiv" : "Sönülü"}
                />
                <Meta
                  icon={Mail}
                  label="E-poçt"
                  value={rule.sendEmail ? "Aktiv" : "Sönülü"}
                />
              </div>
              <div className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-slate-900">
                <strong
                  className={
                    last?.status === "FAILED"
                      ? "text-rose-600"
                      : "text-slate-700 dark:text-slate-200"
                  }
                >
                  {last ? `Son icra: ${last.status}` : "Hələ icra edilməyib"}
                </strong>
                {last && (
                  <span className="ml-2 text-slate-400">
                    {last.matchedCount} uyğun · {last.recipientCount} in-app ·{" "}
                    {last.emailSent} email
                  </span>
                )}
                {rule.lastError && (
                  <p className="mt-1 text-rose-600">{rule.lastError}</p>
                )}
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  disabled={!rule.isActive || busy === `run:${rule.id}`}
                  onClick={() => run(rule)}
                >
                  <Play className="size-4" /> İndi işə sal
                </Button>
                <Button
                  disabled={busy === rule.id}
                  onClick={() => setConfirmDelete(rule)}
                  variant="secondary"
                >
                  <Trash2 className="size-4" /> Sil
                </Button>
              </div>
            </article>
          );
        })}
        {!rules.length && (
          <p className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 lg:col-span-2">
            Avtomatik qayda yoxdur. Hazır triggerlərdən birini əlavə edin.
          </p>
        )}
      </div>
      {confirmDelete && (
        <ConfirmDialog
          busy={busy === confirmDelete.id}
          confirmLabel="Sil"
          description={`“${confirmDelete.name}” qaydası silinsin? İcra tarixçəsi audit üçün saxlanacaq.`}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => remove(confirmDelete)}
          title="Qaydanı sil"
        />
      )}
    </section>
  );
}

function TriggerConfig({ form, setForm }) {
  const update = (key, value) =>
    setForm({ ...form, config: { ...form.config, [key]: Number(value) } });
  if (form.trigger === "EMAIL_VERIFICATION_REMINDER")
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Hesabın minimum yaşı (saat)">
          <input
            className="field w-full"
            min="1"
            max="720"
            onChange={(event) =>
              update("minimumAccountAgeHours", event.target.value)
            }
            type="number"
            value={form.config.minimumAccountAgeHours}
          />
        </Field>
        <Field label="Bir icrada maksimum istifadəçi">
          <input
            className="field w-full"
            min="1"
            max="500"
            onChange={(event) => update("maxRecipients", event.target.value)}
            type="number"
            value={form.config.maxRecipients}
          />
        </Field>
      </div>
    );
  if (form.trigger === "WORKSPACE_STORAGE_THRESHOLD")
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Xəbərdarlıq həddi (MB)">
          <input
            className="field w-full"
            min="1"
            onChange={(event) => update("thresholdMb", event.target.value)}
            type="number"
            value={form.config.thresholdMb}
          />
        </Field>
        <Field label="Bir icrada maksimum workspace">
          <input
            className="field w-full"
            min="1"
            max="500"
            onChange={(event) => update("maxWorkspaces", event.target.value)}
            type="number"
            value={form.config.maxWorkspaces}
          />
        </Field>
      </div>
    );
  if (form.trigger === "OUTBOX_FAILURE")
    return (
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Yoxlanılan müddət (dəqiqə)">
          <input
            className="field w-full"
            min="5"
            max="10080"
            onChange={(event) => update("lookbackMinutes", event.target.value)}
            type="number"
            value={form.config.lookbackMinutes}
          />
        </Field>
        <Field label="Xəta həddi">
          <input
            className="field w-full"
            min="1"
            max="10000"
            onChange={(event) => update("thresholdCount", event.target.value)}
            type="number"
            value={form.config.thresholdCount}
          />
        </Field>
      </div>
    );
  return (
    <p className="text-xs text-slate-500">
      Gecikmiş ödəniş qaydası açıq və vaxtı keçmiş invoice-ları təhlükəsiz
      şəkildə emal edir.
    </p>
  );
}

function Field({ label, children }) {
  return (
    <label>
      <span className="mb-2 block text-xs font-bold text-slate-600 dark:text-slate-300">
        {label}
      </span>
      {children}
    </label>
  );
}
function Meta({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2 dark:bg-slate-900">
      <span className="flex items-center gap-1 text-slate-400">
        <Icon className="size-3" /> {label}
      </span>
      <strong className="mt-1 block text-slate-700 dark:text-slate-200">
        {value}
      </strong>
    </div>
  );
}
