import { FileUp } from "lucide-react";
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { PageState } from "@/components/ui/PageState";
import { fetchAssets, uploadAsset } from "@/store/slices/applicationResourcesSlice";

export { SettingsSection } from "./ApplicationSettingsSection";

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

function Heading({ title, text, actions }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-black text-slate-950">{title}</h1><p className="mt-1 text-sm text-slate-500">{text}</p></div><div className="flex gap-2">{actions}</div></header>;
}

function Card({ children }) {
  return <section className="dashboard-card p-5">{children}</section>;
}

function formatSize(value = 0) {
  return value < 1024 * 1024 ? `${Math.ceil(value / 1024)} KB` : `${(value / 1024 / 1024).toFixed(1)} MB`;
}
