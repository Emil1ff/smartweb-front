import {
  AlertCircle,
  ArchiveRestore,
  Boxes,
  Pencil,
  Plus,
  Trash2,
  ExternalLink,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import {
  deleteWorkspace,
  fetchWorkspaces,
  restoreWorkspace,
  setIncludeDeleted,
} from "@/store/slices/workspacesSlice";
import { WorkspaceFormModal } from "./components/WorkspaceFormModal";

export function WorkspacesPage({ adminMode = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const { items, status, mutationStatus, includeDeleted, error } = useSelector(
    (state) => state.workspaces,
  );
  const [editor, setEditor] = useState(undefined);

  useEffect(() => {
    dispatch(fetchWorkspaces(includeDeleted));
  }, [dispatch, includeDeleted, language]);

  async function remove(workspace) {
    if (!window.confirm(`“${workspace.name}” iş sahəsi silinsin?`)) return;
    await dispatch(deleteWorkspace(workspace.id));
  }

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className={`text-sm font-semibold ${adminMode ? "text-indigo-600" : "text-cyan-700"}`}
          >
            {adminMode ? "Platforma reyestri" : "Layihə studiyası"}
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">
            {adminMode ? "Bütün iş sahələri" : "İş sahələrim"}
          </h1>
          <p className="mt-2 text-slate-500">
            {adminMode
              ? "SmartWeb daxilində yaradılmış workspace-ləri sistem səviyyəsində izləyin."
              : "Dashboard və landing layihələriniz üçün ayrılmış iş sahələrini idarə edin."}
          </p>
        </div>
        {!adminMode && (
          <Button onClick={() => setEditor(null)}>
            <Plus className="size-4" />
            Yeni iş sahəsi
          </Button>
        )}
      </header>
      <div className="dashboard-toolbar mb-4 flex items-center justify-between">
        <span className="text-sm text-slate-500">{items.length} nəticə</span>
        <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-600">
          <input
            checked={includeDeleted}
            className="size-4 accent-indigo-600"
            onChange={(event) =>
              dispatch(setIncludeDeleted(event.target.checked))
            }
            type="checkbox"
          />
          Silinənləri göstər
        </label>
      </div>
      {error && items.length > 0 && (
        <p
          className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          <AlertCircle className="size-4 shrink-0" />
          {error.message}
        </p>
      )}
      {status === "loading" && items.length === 0 ? (
        <PageState type="loading" title="İş sahələri yüklənir" />
      ) : status === "failed" && items.length === 0 ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={error?.message}
          onAction={() => dispatch(fetchWorkspaces(includeDeleted))}
          title="İş sahələri alınmadı"
          type="error"
        />
      ) : items.length === 0 ? (
        <PageState
          actionLabel={adminMode ? undefined : "İlk iş sahəsini yarat"}
          description={
            adminMode
              ? "Sistemdə workspace tapılmadı."
              : "Dashboard və landing layihələri bu iş sahələrinin daxilində qurulacaq."
          }
          onAction={adminMode ? undefined : () => setEditor(null)}
          title="Hələ iş sahəsi yoxdur"
          type="empty"
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((workspace) => (
            <article
              className={`dashboard-card p-5 ${workspace.deletedAt ? "border-red-200 opacity-70" : ""}`}
              key={workspace.id}
            >
              <div className="flex items-start gap-4">
                <span
                  className={`grid size-11 place-items-center rounded-xl ${adminMode ? "bg-indigo-50 text-indigo-600" : "bg-cyan-50 text-cyan-700"}`}
                >
                  <Boxes className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-slate-900">
                    {workspace.name}
                  </h2>
                  <p className="mt-1 truncate text-sm text-slate-500">
                    {workspace.slug}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                  {workspace.type}
                </span>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold text-emerald-700">
                  {workspace.membershipRole}
                </span>
                {!adminMode && (
                  <div className="flex gap-1">
                    {workspace.deletedAt ? (
                      <Button
                        aria-label="Bərpa et"
                        className="px-3"
                        disabled={mutationStatus === "loading"}
                        onClick={() => dispatch(restoreWorkspace(workspace.id))}
                        variant="ghost"
                      >
                        <ArchiveRestore className="size-4" />
                      </Button>
                    ) : (
                      <>
                        <Button
                          aria-label="Studioya keç"
                          className="px-3 text-indigo-600"
                          onClick={() =>
                            window.open(
                              `/studio/workspaces/${workspace.id}/applications`,
                              "_blank",
                              "noopener,noreferrer",
                            )
                          }
                          variant="ghost"
                        >
                          <ExternalLink className="size-4" />
                        </Button>
                        <Button
                          aria-label="Redaktə et"
                          className="px-3"
                          onClick={() => setEditor(workspace)}
                          variant="ghost"
                        >
                          <Pencil className="size-4" />
                        </Button>
                        <Button
                          aria-label="Sil"
                          className="px-3 text-red-600"
                          disabled={mutationStatus === "loading"}
                          onClick={() => remove(workspace)}
                          variant="ghost"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
      {!adminMode && editor !== undefined && (
        <WorkspaceFormModal
          onClose={() => setEditor(undefined)}
          onCreated={(workspace) =>
            navigate(`/studio/workspaces/${workspace.id}/applications`, {
              state: { createApplication: true },
            })
          }
          workspace={editor}
        />
      )}
    </div>
  );
}

export default WorkspacesPage;
