import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { schemaApi } from "@/services/api";

export function SchemaSqlDialog({
  applicationId,
  initialRelationId,
  models = [],
  relations = [],
  onClose,
}) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [scope, setScope] = useState(
    initialRelationId ? "RELATION" : "FULL_SCHEMA",
  );
  const [relationId, setRelationId] = useState(
    initialRelationId ?? relations[0]?.id ?? "",
  );
  const [includeIndexes, setIncludeIndexes] = useState(true);
  const [artifact, setArtifact] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const selectedRelation = relations.find(
    (relation) => relation.id === relationId,
  );
  const relationOptions = useMemo(
    () =>
      relations.map((relation) => {
        const source = models.find(
          (model) => model.id === relation.sourceModelId,
        );
        const target = models.find(
          (model) => model.id === relation.targetModelId,
        );

        return {
          id: relation.id,
          label: `${source?.name ?? "Mənbə"} → ${target?.name ?? "Hədəf"} · ${relation.targetKey}`,
        };
      }),
    [models, relations],
  );

  const generate = useCallback(async () => {
    if (scope === "RELATION" && !relationId) {
      setArtifact(null);
      setLoading(false);
      setError("Əvvəlcə SQL-i göstəriləcək əlaqəni seçin.");
      return;
    }

    setLoading(true);
    setError("");
    setCopied(false);

    try {
      const response = await schemaApi.exportSql(
        language,
        token,
        applicationId,
        {
          scope,
          ...(scope === "RELATION" ? { relationId } : {}),
          dialect: "POSTGRESQL",
          includeIndexes,
        },
      );
      setArtifact(response.data.artifact);
    } catch (requestError) {
      setArtifact(null);
      setError(
        requestError.message ??
          "SQL kodu yaradıla bilmədi. Sxemi yoxlayıb yenidən cəhd edin.",
      );
    } finally {
      setLoading(false);
    }
  }, [
    applicationId,
    includeIndexes,
    language,
    relationId,
    scope,
    token,
  ]);

  useEffect(() => {
    const timeoutId = window.setTimeout(generate, 0);
    return () => window.clearTimeout(timeoutId);
  }, [generate]);

  const content = artifact?.content ?? artifact?.sql ?? "";

  async function copySql() {
    if (!content) return;

    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError("SQL kodu panoya kopyalana bilmədi.");
    }
  }

  function downloadSql() {
    if (!content) return;

    const blob = new Blob([content], {
      type: artifact?.mimeType ?? "application/sql;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = artifact?.fileName ?? artifact?.filename ?? "schema.sql";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <Modal
      description="Məlumat modelini ayrıca PostgreSQL bazasında istifadə edilə bilən DDL koduna çevirin."
      onClose={onClose}
      size="extraWide"
      title="PostgreSQL SQL ixracı"
    >
      <div className="space-y-5 p-4 sm:p-6">
        <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <p>
            Bu kod SmartWeb production bazasında icra olunan daxili sorğu deyil.
            SmartWeb qeydləri metadata və JSON record engine-də saxlayır. Nəticə
            sxemi ayrıca PostgreSQL layihəsinə köçürmək üçün normallaşdırılmış
            DDL ixracıdır.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-bold text-slate-700">
            İxrac sahəsi
            <select
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500"
              onChange={(event) => setScope(event.target.value)}
              value={scope}
            >
              <option value="FULL_SCHEMA">Bütün məlumat sxemi</option>
              <option disabled={!relations.length} value="RELATION">
                Yalnız bir əlaqə
              </option>
            </select>
          </label>

          {scope === "RELATION" ? (
            <label className="text-sm font-bold text-slate-700">
              Əlaqə
              <select
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500"
                onChange={(event) => setRelationId(event.target.value)}
                value={relationId}
              >
                {relationOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
              <p className="text-xs font-black uppercase tracking-wider text-indigo-500">
                Əhatə
              </p>
              <p className="mt-1 text-sm font-bold text-indigo-950">
                {models.length} cədvəl · {relations.length} əlaqə
              </p>
            </div>
          )}
        </div>

        <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700">
          <input
            checked={includeIndexes}
            className="size-4 accent-indigo-600"
            onChange={(event) => setIncludeIndexes(event.target.checked)}
            type="checkbox"
          />
          Unikal və axtarış indekslərini SQL-ə daxil et
        </label>

        {selectedRelation && scope === "RELATION" && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <b className="text-slate-900">{selectedRelation.name}</b>
            <span className="text-slate-300">•</span>
            <code>{selectedRelation.sourceKey}</code>
            <span>→</span>
            <code>{selectedRelation.targetKey}</code>
            <span className="text-slate-300">•</span>
            {selectedRelation.type}
          </div>
        )}

        {artifact && (
          <div className="flex flex-wrap gap-2 text-[11px] font-bold">
            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600">
              {artifact.representation ?? "NORMALIZED_DDL"}
            </span>
            <span className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-indigo-700">
              Revision {artifact.sourceRevision ?? "—"}
            </span>
            <span className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700">
              SmartWeb daxili bazasında icra etmə
            </span>
          </div>
        )}

        {error && (
          <div
            aria-live="polite"
            className="rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700"
          >
            {error}
          </div>
        )}

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Code2 className="size-4 text-cyan-300" />
              <div>
                <p className="text-sm font-black">
                  {artifact?.fileName ??
                    artifact?.filename ??
                    "PostgreSQL DDL"}
                </p>
                {artifact?.checksum && (
                  <p className="mt-0.5 font-mono text-[10px] text-slate-400">
                    SHA-256 · {artifact.checksum.slice(0, 16)}…
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-black hover:bg-white/15 disabled:opacity-40"
                disabled={!content || loading}
                onClick={copySql}
                type="button"
              >
                {copied ? (
                  <Check className="size-3.5 text-emerald-300" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                {copied ? "Kopyalandı" : "Kopyala"}
              </button>
              <button
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-3 py-2 text-xs font-black hover:bg-indigo-400 disabled:opacity-40"
                disabled={!content || loading}
                onClick={downloadSql}
                type="button"
              >
                <Download className="size-3.5" />
                .sql yüklə
              </button>
            </div>
          </header>
          <div className="max-h-[42vh] min-h-64 overflow-auto">
            {loading ? (
              <div className="grid min-h-64 place-items-center text-sm font-bold text-slate-400">
                <span className="flex items-center gap-2">
                  <RefreshCw className="size-4 animate-spin" />
                  SQL hazırlanır…
                </span>
              </div>
            ) : (
              <pre className="min-w-max whitespace-pre p-5 font-mono text-xs leading-6 text-slate-200">
                <code>{content || "-- SQL nəticəsi yoxdur"}</code>
              </pre>
            )}
          </div>
        </section>

        {!!artifact?.warnings?.length && (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <h3 className="text-sm font-black text-amber-950">
              Eksport qeydləri
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-amber-800">
              {artifact.warnings.map((warning, index) => (
                <li key={`${warning.code ?? "warning"}-${index}`}>
                  {warning.message ?? warning}
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-5">
          <Button onClick={onClose} variant="secondary">
            Bağla
          </Button>
          <Button disabled={loading} onClick={generate}>
            <RefreshCw className="size-4" />
            Yenidən yarat
          </Button>
        </div>
      </div>
    </Modal>
  );
}
