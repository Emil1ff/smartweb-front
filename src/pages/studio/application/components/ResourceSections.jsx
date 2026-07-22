import { FileUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { applicationSystemApi } from "@/services/api";
import { fetchAssets, uploadAsset } from "@/store/slices/applicationResourcesSlice";

export function FilesSection({ applicationId }) {
  const dispatch = useDispatch();
  const { assets, status, error } = useSelector((state) => state.applicationResources);

  useEffect(() => {
    dispatch(fetchAssets(applicationId));
  }, [applicationId, dispatch]);

  async function upload(event) {
    const file = event.target.files?.[0];
    if (file) await dispatch(uploadAsset({ applicationId, file }));
    event.target.value = "";
  }

  return <>
    <Heading title="Fayllar" text="Şəkil və sənədləri tətbiqin təhlükəsiz fayl anbarında saxlayın." actions={<label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white"><FileUp className="size-4" /> Fayl yüklə<input className="hidden" type="file" onChange={upload} /></label>} />
    {error?.message && <p className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error.message}</p>}
    {status === "loading" && !assets.length ? <PageState type="loading" title="Fayllar yüklənir" /> : <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{assets.map((asset) => <Card key={asset.id}><div className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><FileUp className="size-5" /></div><h2 className="mt-4 truncate font-bold">{asset.originalName ?? asset.fileName}</h2><p className="mt-1 text-xs text-slate-400">{asset.mimeType} · {formatSize(asset.size)}</p></Card>)}</div>}
  </>;
}

export function SettingsSection({ application }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [settings, setSettings] = useState(null);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    applicationSystemApi.settings(language, token, application.id)
      .then((response) => {
        if (active) {
          setSettings(response.data.settings);
          setStatus("ready");
        }
      })
      .catch((error) => {
        if (active) {
          setMessage(error.message);
          setStatus("error");
        }
      });
    return () => { active = false; };
  }, [application.id, language, token]);

  if (status === "loading") return <PageState type="loading" title="Tənzimləmələr yüklənir" />;
  if (status === "error") return <PageState type="error" title="Tənzimləmələr alınmadı" description={message} />;

  const set = (key, value) => setSettings((current) => ({ ...current, [key]: value }));

  async function save(event) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");
    try {
      const response = await applicationSystemApi.updateSettings(language, token, application.id, {
        supportEmail: settings.supportEmail || undefined,
        defaultTimezone: settings.defaultTimezone || undefined,
        dateFormat: settings.dateFormat || undefined,
        timeFormat: settings.timeFormat || undefined,
        currency: settings.currency || undefined,
        allowMemberProfileEditing: settings.allowMemberProfileEditing,
        notificationRetentionDays: Number(settings.notificationRetentionDays),
        version: settings.version,
      });
      setSettings(response.data.settings);
      setMessage("Tənzimləmələr saxlanıldı.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setStatus("ready");
    }
  }

  return <>
    <Heading title="Sistem tənzimləmələri" text="Tətbiqin ümumi regional və idarəetmə qaydaları." />
    <form className="dashboard-card max-w-3xl space-y-5 p-6" onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Dəstək e-poçtu" type="email" value={settings.supportEmail ?? ""} onChange={(value) => set("supportEmail", value)} />
        <TextField label="Standart saat qurşağı" value={settings.defaultTimezone ?? "Asia/Baku"} onChange={(value) => set("defaultTimezone", value)} />
        <TextField label="Tarix formatı" value={settings.dateFormat ?? "dd.MM.yyyy"} onChange={(value) => set("dateFormat", value)} />
        <TextField label="Saat formatı" value={settings.timeFormat ?? "HH:mm"} onChange={(value) => set("timeFormat", value)} />
        <TextField label="Valyuta" maxLength={3} value={settings.currency ?? "AZN"} onChange={(value) => set("currency", value.toUpperCase())} />
        <TextField label="Bildiriş saxlanma günü" type="number" min="1" max="3650" value={settings.notificationRetentionDays ?? 90} onChange={(value) => set("notificationRetentionDays", Number(value))} />
      </div>
      <label className="flex items-center gap-3 text-sm font-semibold text-slate-700"><input className="size-4 accent-indigo-600" checked={settings.allowMemberProfileEditing ?? true} onChange={(event) => set("allowMemberProfileEditing", event.target.checked)} type="checkbox" />Üzvlər profilini redaktə edə bilsin</label>
      {message && <p className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-700">{message}</p>}
      <Button disabled={status === "saving"} type="submit">{status === "saving" ? "Saxlanılır..." : "Dəyişiklikləri saxla"}</Button>
    </form>
  </>;
}

function TextField({ label, onChange, ...props }) {
  return <label className="block text-sm font-semibold text-slate-700">{label}<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" onChange={(event) => onChange(event.target.value)} {...props} /></label>;
}

function Heading({ title, text, actions }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-black text-slate-950">{title}</h1><p className="mt-1 text-sm text-slate-500">{text}</p></div><div className="flex gap-2">{actions}</div></header>;
}

function Card({ children }) {
  return <section className="dashboard-card p-5">{children}</section>;
}

function formatSize(value = 0) {
  return value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
}
