import {
  Building2,
  Check,
  LayoutDashboard,
  PanelsTopLeft,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  createWorkspace,
  updateWorkspace,
} from "@/store/slices/workspacesSlice";

const ownershipOptions = [
  {
    value: "PERSONAL",
    title: "Şəxsi",
    description: "Fərdi layihə və şəxsi idarəetmə üçün.",
    icon: UserRound,
  },
  {
    value: "COMPANY",
    title: "Şirkət",
    description: "Komanda, müştəri və biznes layihələri üçün.",
    icon: Building2,
  },
];

const topologyOptions = [
  {
    value: "SINGLE",
    title: "Təkpanelli sistem",
    description:
      "Bir idarəetmə dashboard-u və həmin sistemə bağlı bir landing səthi.",
    detail: "Əlavə dashboard paneli yaradılmır.",
    icon: LayoutDashboard,
  },
  {
    value: "MULTIPLE",
    title: "Çoxpanelli sistem",
    description:
      "Admin, resident, operator kimi bir neçə panel eyni sistem daxilində işləyir.",
    detail:
      "Məlumat modeli, giriş, domen və rollar bütün panellər üçün ortaqdır.",
    icon: PanelsTopLeft,
  },
];

const PENDING_WORKSPACE_KEY = "smartweb.pending-workspace-upgrade";

export function WorkspaceFormModal({
  workspace,
  initialDraft,
  onClose,
  onCreated,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const mutationStatus = useSelector(
    (state) => state.workspaces.mutationStatus,
  );
  const ownedWorkspaceId = useSelector((state) => {
    const rows = state.workspaces.items ?? [];
    const owned = rows.find(
      (item) =>
        !item.deletedAt &&
        (item.membershipRole === "OWNER" || item.membershipRole === "ROOT"),
    );
    return owned?.id ?? rows.find((item) => !item.deletedAt)?.id ?? null;
  });
  const [error, setError] = useState("");
  const [planLimitHit, setPlanLimitHit] = useState(false);
  const [deletedConflict, setDeletedConflict] = useState(null);
  const [form, setForm] = useState({
    name: workspace?.name ?? initialDraft?.name ?? "",
    slug: workspace?.slug ?? initialDraft?.slug ?? "",
    type: workspace?.type ?? initialDraft?.type ?? "PERSONAL",
    panelMode: workspace?.panelMode ?? initialDraft?.panelMode ?? "SINGLE",
  });

  async function submit(event) {
    event.preventDefault();
    setError("");
    setPlanLimitHit(false);
    setDeletedConflict(null);
    const name = form.name.trim();
    if (!name) {
      setError("Ad boş ola bilməz.");
      return;
    }

    const input = workspace
      ? null
      : {
          name,
          type: form.type,
          panelMode: form.panelMode,
          ...(form.slug.trim() ? { slug: form.slug.trim().toLowerCase() } : {}),
        };

    try {
      if (workspace) {
        await dispatch(
          updateWorkspace({
            id: workspace.id,
            name,
            version: workspace.version,
          }),
        ).unwrap();
        onClose();
        return;
      }

      const created = await dispatch(createWorkspace(input)).unwrap();
      window.sessionStorage.removeItem(PENDING_WORKSPACE_KEY);
      onClose();
      onCreated?.(created, { restored: false });
    } catch (requestError) {
      if (requestError?.code === "WORKSPACE_DELETED_NAME_CONFLICT") {
        setDeletedConflict({
          input: {
            name,
            type: form.type,
            panelMode: form.panelMode,
            ...(form.slug.trim()
              ? { slug: form.slug.trim().toLowerCase() }
              : {}),
          },
          workspace: requestError.checks,
        });
        return;
      }
      if (requestError?.code === "WORKSPACE_PLAN_LIMIT_REACHED") {
        setError(
          requestError.message ??
            "Pulsuz planda yalnız 1 iş sahəsi yarada bilərsiniz. Əlavə iş sahəsi üçün mövcud iş sahənizin Plan səhifəsindən yüksəldin.",
        );
        setPlanLimitHit(true);
        return;
      }
      if (requestError?.code === "MULTI_PANEL_PLAN_REQUIRED") {
        window.sessionStorage.setItem(
          PENDING_WORKSPACE_KEY,
          JSON.stringify(input),
        );
        navigate(
          `/studio/plans?intent=multi-panel&returnTo=${encodeURIComponent("/studio/workspaces?resumeWorkspace=1")}`,
        );
        return;
      }
      setError(requestError?.message ?? "Əməliyyat tamamlanmadı.");
    }
  }

  async function resolveDeletedConflict(conflictResolution) {
    setError("");
    try {
      const created = await dispatch(
        createWorkspace({
          ...deletedConflict.input,
          conflictResolution,
        }),
      ).unwrap();
      window.sessionStorage.removeItem(PENDING_WORKSPACE_KEY);
      onClose();
      onCreated?.(created, {
        restored: conflictResolution === "RESTORE",
      });
    } catch (requestError) {
      setError(requestError?.message ?? "Əməliyyat tamamlanmadı.");
    }
  }

  return (
    <Modal
      description={
        workspace
          ? "Workspace adı dəyişdirilə bilər. Sistem quruluşu yaradıldıqdan sonra sabit qalır."
          : "Sahibliyi və bütün sistem üçün keçərli panel quruluşunu bir dəfə seçin."
      }
      onClose={onClose}
      title={workspace ? "İş sahəsini redaktə et" : "Yeni iş sahəsi"}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <label className="block text-sm font-medium text-slate-700">
          İş sahəsinin adı
          <input
            autoFocus
            className="field mt-2 w-full"
            maxLength={120}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
            required
            value={form.name}
          />
        </label>

        {!workspace && (
          <>
            <label className="block text-sm font-medium text-slate-700">
              Slug{" "}
              <span className="font-normal text-slate-400">
                (boş olsa avtomatik yaranır)
              </span>
              <input
                className="field mt-2 w-full"
                maxLength={80}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    slug: event.target.value.replace(/[^a-z0-9-]/g, ""),
                  }))
                }
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                placeholder="meselen-acme-studio"
                value={form.slug}
              />
            </label>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">
                Sahiblik
              </legend>
              <p className="mt-1 text-xs text-slate-500">
                Bu seçim workspace-in kim üçün yaradıldığını göstərir.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {ownershipOptions.map((option) => (
                  <ChoiceCard
                    key={option.value}
                    checked={form.type === option.value}
                    name="workspace-ownership"
                    onChange={() =>
                      setForm((current) => ({
                        ...current,
                        type: option.value,
                      }))
                    }
                    option={option}
                  />
                ))}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-sm font-semibold text-slate-700">
                Sistem quruluşu
              </legend>
              <p className="mt-1 text-xs text-slate-500">
                Bu seçim workspace daxilindəki bütün dashboard sisteminə tətbiq
                olunur.
              </p>
              <div className="mt-3 space-y-3">
                {topologyOptions.map((option) => (
                  <ChoiceCard
                    key={option.value}
                    checked={form.panelMode === option.value}
                    name="workspace-panel-mode"
                    onChange={() =>
                      setForm((current) => ({
                        ...current,
                        panelMode: option.value,
                      }))
                    }
                    option={option}
                    wide
                  />
                ))}
              </div>
            </fieldset>
          </>
        )}

        {workspace && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
              Sistem quruluşu
            </p>
            <p className="mt-2 font-semibold text-slate-900">
              {workspace.panelMode === "MULTIPLE"
                ? "Çoxpanelli sistem"
                : "Təkpanelli sistem"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Məlumat və giriş sərhədlərini qorumaq üçün bu seçim sonradan
              dəyişdirilmir.
            </p>
          </div>
        )}

        {deletedConflict && (
          <div
            className="rounded-2xl border border-amber-200 bg-amber-50 p-4"
            role="alert"
          >
            <p className="font-semibold text-amber-950">
              “{deletedConflict.workspace?.name ?? form.name}” adlı iş sahəsi
              əvvəllər yaradılıb və silinib.
            </p>
            <p className="mt-1 text-sm leading-6 text-amber-800">
              Silinmiş iş sahəsini bərpa edə və ya eyni adla tamamilə yeni iş
              sahəsi yarada bilərsiniz.
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                disabled={mutationStatus === "loading"}
                onClick={() => resolveDeletedConflict("RESTORE")}
                type="button"
                variant="secondary"
              >
                Bəli, bərpa et
              </Button>
              <Button
                disabled={mutationStatus === "loading"}
                onClick={() => resolveDeletedConflict("CREATE_NEW")}
                type="button"
              >
                Xeyr, yeni olaraq yarat
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
            {planLimitHit && ownedWorkspaceId && (
              <Link
                className="mt-2 block font-bold underline"
                to="/studio/plans"
              >
                Planlara bax və yüksəlt
              </Link>
            )}
          </p>
        )}

        <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 flex flex-col-reverse gap-3 border-t border-slate-200 bg-white/95 px-6 py-4 backdrop-blur sm:flex-row sm:justify-end">
          <Button
            className="w-full sm:w-auto"
            onClick={onClose}
            variant="secondary"
          >
            Ləğv et
          </Button>
          <Button
            className="w-full sm:w-auto"
            disabled={mutationStatus === "loading"}
            type="submit"
          >
            {mutationStatus === "loading"
              ? "Saxlanılır..."
              : workspace
                ? "Dəyişikliyi saxla"
                : "İş sahəsini yarat"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ChoiceCard({ checked, name, onChange, option, wide = false }) {
  const Icon = option.icon;

  return (
    <label
      className={`relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${
        checked
          ? "border-indigo-500 bg-indigo-50 shadow-[0_8px_24px_rgba(79,70,229,0.1)]"
          : "border-slate-200 bg-white hover:border-slate-300"
      } ${wide ? "items-start" : "items-center"}`}
    >
      <input
        checked={checked}
        className="sr-only"
        name={name}
        onChange={onChange}
        type="radio"
        value={option.value}
      />
      <span
        className={`grid size-10 shrink-0 place-items-center rounded-xl ${
          checked ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-500"
        }`}
      >
        <Icon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold text-slate-900">
          {option.title}
        </span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">
          {option.description}
        </span>
        {option.detail && (
          <span className="mt-1 block text-xs font-medium text-slate-600">
            {option.detail}
          </span>
        )}
      </span>
      {checked && (
        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
          <Check className="size-3.5" />
        </span>
      )}
    </label>
  );
}
