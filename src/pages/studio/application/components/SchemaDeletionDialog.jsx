import { AlertTriangle, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { deleteSchemaResource, previewSchemaDeletion } from "@/store/slices/builderSlice";

export function SchemaDeletionDialog({ applicationId, resource, dispatch, onClose }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    dispatch(previewSchemaDeletion({ applicationId, kind: resource.kind, modelId: resource.modelId, relationId: resource.relationId })).then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.type.endsWith("/rejected")) setError(result.payload?.message ?? "Silmə təsiri hesablana bilmədi.");
      else setPreview(result.payload);
    });
    return () => { active = false; };
  }, [applicationId, dispatch, resource.kind, resource.modelId, resource.relationId]);

  async function remove() {
    setDeleting(true);
    setError("");
    const result = await dispatch(deleteSchemaResource({ applicationId, kind: resource.kind, modelId: resource.modelId, relationId: resource.relationId, confirmation: { version: resource.version, impactToken: preview.impactToken, confirmation: preview.requiredConfirmation } }));
    setDeleting(false);
    if (result.type.endsWith("/rejected")) setError(result.payload?.message ?? "Resurs silinmədi.");
    else onClose();
  }

  const blockers = preview?.impact?.blockers ?? [];
  const warnings = preview?.impact?.warnings ?? [];
  const required = preview?.requiredConfirmation ?? "";
  return <Modal title={`${resource.name} silinsin?`} onClose={onClose}><div className="space-y-5 p-6"><div className="flex gap-3 rounded-2xl bg-amber-50 p-4 text-amber-900"><AlertTriangle className="mt-0.5 size-5 shrink-0" /><div><p className="font-black">Bu əməliyyat geri qaytarılmır</p><p className="mt-1 text-sm">Server əvvəl bütün əlaqələri və draft istifadələrini yoxlayır.</p></div></div>{loading && <p className="py-5 text-center text-sm text-slate-500">Təsir hesablanır...</p>}{preview && <><ImpactList label="Bloklayan səbəblər" items={blockers} tone="rose" /><ImpactList label="Xəbərdarlıqlar" items={warnings} tone="amber" />{!blockers.length && <label className="block text-sm font-bold text-slate-700">Təsdiq üçün <code className="rounded bg-slate-100 px-1.5 py-1 text-rose-600">{required}</code> yazın<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-mono outline-none focus:border-rose-500" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>}</>}{error && <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Ləğv et</Button><Button disabled={loading || deleting || blockers.length > 0 || confirmation !== required} onClick={remove}><Trash2 className="size-4" /> {deleting ? "Silinir..." : "Birdəfəlik sil"}</Button></div></div></Modal>;
}

function ImpactList({ label, items, tone }) {
  if (!items.length) return null;
  return <section><p className="mb-2 text-sm font-black text-slate-800">{label}</p><div className="space-y-2">{items.map((item, index) => <div className={`rounded-xl p-3 text-sm font-bold ${tone === "rose" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`} key={`${item.code}-${index}`}>{item.code}{item.count ? ` · ${item.count}` : ""}</div>)}</div></section>;
}
