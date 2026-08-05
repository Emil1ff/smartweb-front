import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  compactLandingConfig,
  componentDefinition,
  landingAssetUrl,
} from "@/features/landing/landingComponents";
import { filesApi } from "@/services/api";

export function LandingComponentModal({
  applicationId,
  component,
  onClose,
  onSave,
  pages,
  sections,
  saving,
  structureMode,
}) {
  const definition = componentDefinition(component.type);
  const [config, setConfig] = useState(() =>
    structuredClone(component.config ?? {}),
  );
  const [error, setError] = useState("");
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [assets, setAssets] = useState([]);
  const [mediaState, setMediaState] = useState({
    loading: true,
    uploading: false,
  });

  useEffect(() => {
    let active = true;
    filesApi
      .list(language, token, applicationId)
      .then((response) => {
        if (active)
          setAssets(
            (response.data.assets ?? []).filter(
              (asset) =>
                asset.access === "APPLICATION_PUBLIC" &&
                asset.mimeType?.startsWith("image/"),
            ),
          );
      })
      .catch((cause) => active && setError(cause.message))
      .finally(() =>
        active &&
        setMediaState((state) => ({ ...state, loading: false })),
      );
    return () => {
      active = false;
    };
  }, [applicationId, language, token]);

  async function uploadImage(file) {
    if (!file) return null;
    setError("");
    setMediaState((state) => ({ ...state, uploading: true }));
    try {
      const response = await filesApi.upload(
        language,
        token,
        applicationId,
        file,
        { access: "APPLICATION_PUBLIC" },
      );
      const asset = response.data.asset;
      setAssets((current) => [
        asset,
        ...current.filter(({ id }) => id !== asset.id),
      ]);
      return asset.id;
    } catch (cause) {
      setError(cause.message);
      return null;
    } finally {
      setMediaState((state) => ({ ...state, uploading: false }));
    }
  }
  const set = (key, value) =>
    setConfig((current) => ({ ...current, [key]: value }));
  const setMedia = (key, legacyKey, value) =>
    setConfig((current) => {
      const next = { ...current, [key]: value };
      delete next[legacyKey];
      return next;
    });
  const setAction = (key, value) =>
    setConfig((current) => {
      const next = { ...current };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });

  async function submit(event) {
    event.preventDefault();
    setError("");
    const result = await onSave({
      config: compactLandingConfig(config),
      binding: {},
      version: component.version,
    });
    if (result?.error) setError(result.error);
  }

  return (
    <Modal
      description={definition.description}
      onClose={onClose}
      size="wide"
      title={`${definition.label} bölməsini redaktə et`}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="grid gap-4 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:grid-cols-2">
          <Field
            label="Bölmənin adı"
            maxLength={120}
            onChange={(value) => set("sectionName", value)}
            required
            value={config.sectionName ?? definition.label}
          />
          <Field
            disabled
            help="Header keçidlərində istifadə olunan sabit ünvan."
            label="Bölmə açarı"
            value={config.sectionKey ?? component.key}
          />
        </div>
        <ComponentFields
          config={config}
          media={{ applicationId, assets, language, mediaState, uploadImage }}
          pages={pages}
          sections={sections}
          set={set}
          setMedia={setMedia}
          setAction={setAction}
          structureMode={structureMode}
          type={component.type}
        />
        {error && <ErrorMessage message={error} />}
        <footer className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={saving} type="submit">
            {saving ? "Saxlanılır..." : "Bölməni saxla"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function ComponentFields({
  type,
  config,
  media,
  pages,
  sections,
  set,
  setMedia,
  setAction,
  structureMode,
}) {
  const navigationProps = { pages, sections, structureMode };
  if (type === "NAVBAR")
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Brend adı"
            maxLength={120}
            onChange={(value) => set("brandName", value)}
            value={config.brandName ?? ""}
          />
          <Field
            help="https:// və ya saytdaxili / ünvan."
            label="Loqo URL-i"
            mediaLabel="Loqo faylı"
            onChange={(value) => setMedia("logoAssetId", "logoUrl", value)}
            value={config.logoAssetId ?? ""}
            {...media}
          />
        </div>
        <Field
          label="Loqo üçün alt mətn"
          maxLength={240}
          onChange={(value) => set("logoAlt", value)}
          value={config.logoAlt ?? ""}
        />
        <ActionList
          items={config.items}
          label="Naviqasiya linkləri"
          onChange={(items) => set("items", items)}
          {...navigationProps}
        />
        <ActionField
          action={config.action}
          label="Əsas düymə"
          onChange={(value) => setAction("action", value)}
          {...navigationProps}
        />
      </>
    );

  if (type === "HERO")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <AlignmentField config={config} set={set} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ActionField
            action={config.primaryAction}
            label="Əsas düymə"
            onChange={(value) => setAction("primaryAction", value)}
            {...navigationProps}
          />
          <ActionField
            action={config.secondaryAction}
            label="İkinci düymə"
            onChange={(value) => setAction("secondaryAction", value)}
            {...navigationProps}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            help="https:// və ya saytdaxili / ünvan."
            label="Şəkil URL-i"
            mediaLabel="Hero şəkli"
            onChange={(value) => setMedia("imageAssetId", "imageUrl", value)}
            value={config.imageAssetId ?? ""}
            {...media}
          />
          <Field
            label="Şəkil üçün alt mətn"
            maxLength={240}
            onChange={(value) => set("imageAlt", value)}
            value={config.imageAlt ?? ""}
          />
        </div>
      </>
    );

  if (type === "TEXT")
    return (
      <>
        <HeadingFields config={config} set={set} />
        <Textarea
          label="Mətn"
          maxLength={20000}
          onChange={(value) => set("body", value)}
          rows={8}
          value={config.body ?? ""}
        />
        <AlignmentField config={config} set={set} />
      </>
    );

  if (type === "IMAGE")
    return (
      <>
        <Field
          help="https:// və ya saytdaxili / ünvan."
          label="Şəkil URL-i"
          mediaLabel="Şəkil faylı"
          onChange={(value) => setMedia("assetId", "src", value)}
          value={config.assetId ?? ""}
          {...media}
        />
        <Field
          label="Alt mətn"
          maxLength={240}
          onChange={(value) => set("alt", value)}
          value={config.alt ?? ""}
        />
        <Field
          label="Şəkil açıqlaması"
          maxLength={500}
          onChange={(value) => set("caption", value)}
          value={config.caption ?? ""}
        />
        <Select
          label="Şəklin yerləşməsi"
          onChange={(value) => set("fit", value)}
          options={[
            ["COVER", "Sahəni doldur"],
            ["CONTAIN", "Tam göstər"],
            ["FILL", "Sahəyə uyğunlaşdır"],
          ]}
          value={config.fit ?? "COVER"}
        />
        <ActionField
          action={config.action}
          label="Şəkilə klik keçidi"
          onChange={(value) => setAction("action", value)}
          {...navigationProps}
        />
      </>
    );

  if (type === "CTA")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <AlignmentField config={config} set={set} />
        <div className="grid gap-4 sm:grid-cols-2">
          <ActionField
            action={config.primaryAction}
            label="Əsas düymə"
            onChange={(value) => setAction("primaryAction", value)}
            {...navigationProps}
          />
          <ActionField
            action={config.secondaryAction}
            label="İkinci düymə"
            onChange={(value) => setAction("secondaryAction", value)}
            {...navigationProps}
          />
        </div>
      </>
    );

  if (type === "FEATURES")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <ColumnsField config={config} set={set} />
        <CardList
          items={config.items}
          itemName="üstünlük"
          onChange={(items) => set("items", items)}
          withIcon
        />
      </>
    );

  if (type === "FAQ")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <CardList
          descriptionKey="answer"
          descriptionLabel="Cavab"
          descriptionMaxLength={4000}
          items={config.items}
          itemName="sual"
          onChange={(items) => set("items", items)}
          titleKey="question"
          titleLabel="Sual"
          titleMaxLength={240}
        />
      </>
    );

  if (type === "TESTIMONIALS")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <ColumnsField config={config} set={set} />
        <TestimonialList
          items={config.items}
          media={media}
          onChange={(items) => set("items", items)}
        />
      </>
    );

  if (type === "CONTACT_FORM")
    return (
      <>
        <HeadingFields config={config} set={set} titleRequired />
        <Textarea
          label="Açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <ContactFieldList
          fields={config.fields}
          onChange={(fields) => set("fields", fields)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Düymə mətni"
            maxLength={80}
            onChange={(value) => set("submitLabel", value)}
            value={config.submitLabel ?? ""}
          />
          <Field
            label="Uğur mesajı"
            maxLength={500}
            onChange={(value) => set("successMessage", value)}
            value={config.successMessage ?? ""}
          />
        </div>
        <Textarea
          label="Məxfilik mətni"
          maxLength={2000}
          onChange={(value) => set("privacyText", value)}
          value={config.privacyText ?? ""}
        />
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
          Canlı saytda göndərilən məlumatlar təhlükəsiz landing endpoint-i ilə
          saxlanılır və Studio-dakı “Mesajlar” bölməsindən idarə olunur.
        </p>
      </>
    );

  if (type === "FOOTER")
    return (
      <>
        <Field
          label="Brend adı"
          maxLength={120}
          onChange={(value) => set("brandName", value)}
          value={config.brandName ?? ""}
        />
        <Textarea
          label="Qısa açıqlama"
          maxLength={2000}
          onChange={(value) => set("description", value)}
          value={config.description ?? ""}
        />
        <Field
          label="Copyright"
          maxLength={500}
          onChange={(value) => set("copyright", value)}
          value={config.copyright ?? ""}
        />
        <ActionList
          items={config.links}
          label="Footer linkləri"
          onChange={(items) => set("links", items)}
          {...navigationProps}
        />
      </>
    );

  return null;
}

function HeadingFields({ config, set, titleRequired = false }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field
        label="Üst etiket"
        maxLength={80}
        onChange={(value) => set("eyebrow", value)}
        value={config.eyebrow ?? ""}
      />
      <Field
        label="Bölmə başlığı"
        maxLength={160}
        onChange={(value) => set("title", value)}
        required={titleRequired}
        value={config.title ?? ""}
      />
    </div>
  );
}

function AlignmentField({ config, set }) {
  return (
    <Select
      label="Mətn düzülüşü"
      onChange={(value) => set("alignment", value)}
      options={[
        ["LEFT", "Sol"],
        ["CENTER", "Mərkəz"],
        ["RIGHT", "Sağ"],
      ]}
      value={config.alignment ?? "LEFT"}
    />
  );
}

function ColumnsField({ config, set }) {
  return (
    <Select
      label="Desktop sütun sayı"
      onChange={(value) => set("columns", Number(value))}
      options={[
        ["1", "1 sütun"],
        ["2", "2 sütun"],
        ["3", "3 sütun"],
        ["4", "4 sütun"],
      ]}
      value={String(config.columns ?? 3)}
    />
  );
}

function ActionField({
  action,
  label,
  onChange,
  pages,
  sections = [],
  structureMode,
}) {
  const enabled = Boolean(action);
  return (
    <fieldset className="rounded-2xl border border-slate-200 p-4">
      <legend className="px-2 text-sm font-black text-slate-800">
        {label}
      </legend>
      <label className="mb-3 flex items-center gap-2 text-xs font-bold text-slate-600">
        <input
          checked={enabled}
          onChange={(event) =>
            onChange(
              event.target.checked
                ? defaultLandingAction(structureMode, pages, sections)
                : undefined,
            )
          }
          type="checkbox"
        />
        Düyməni göstər
      </label>
      {enabled && (
        <div className="grid gap-3">
          <Field
            label="Düymə mətni"
            maxLength={80}
            onChange={(value) => onChange({ ...action, label: value })}
            value={action.label ?? ""}
          />
          <ActionTargetFields
            action={action}
            onChange={onChange}
            pages={pages}
            sections={sections}
            structureMode={structureMode}
          />
        </div>
      )}
    </fieldset>
  );
}

function ActionList({
  items = [],
  label,
  onChange,
  pages,
  sections = [],
  structureMode,
}) {
  const rows = Array.isArray(items) ? items : [];
  return (
    <Repeater
      addDisabled={rows.length >= 20}
      addLabel="Keçid əlavə et"
      label={label}
      onAdd={() =>
        onChange([
          ...rows,
          defaultLandingAction(structureMode, pages, sections),
        ])
      }
    >
      {rows.map((item, index) => (
        <RepeaterRow
          key={`${item.type}-${item.targetPageId ?? item.targetSectionKey ?? index}`}
          onRemove={() =>
            onChange(rows.filter((_, itemIndex) => itemIndex !== index))
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Ad"
              maxLength={80}
              onChange={(value) =>
                updateItem(rows, index, { ...item, label: value }, onChange)
              }
              value={item.label ?? ""}
            />
            <ActionTargetFields
              action={item}
              onChange={(value) => updateItem(rows, index, value, onChange)}
              pages={pages}
              sections={sections}
              structureMode={structureMode}
            />
          </div>
        </RepeaterRow>
      ))}
    </Repeater>
  );
}

function ActionTargetFields({
  action,
  onChange,
  pages,
  sections,
  structureMode,
}) {
  const options = [
    ...(structureMode === "SINGLE_PAGE"
      ? [["SCROLL_SECTION", "Səhifədə bölməyə keç"]]
      : [["NAVIGATE", "Başqa səhifəyə keç"]]),
    ["AUTH_LOGIN", "Giriş səhifəsini aç"],
    ["AUTH_REGISTER", "Qeydiyyat səhifəsini aç"],
    ["OPEN_URL", "Xarici link aç"],
  ];
  return (
    <div className="grid gap-3">
      <Select
        label="Keçid növü"
        onChange={(type) =>
          onChange(actionForType(type, action.label, pages, sections))
        }
        options={options}
        value={action.type}
      />
      {action.type === "NAVIGATE" && (
        <PageSelect
          label="Səhifə"
          onChange={(targetPageId) => onChange({ ...action, targetPageId })}
          pages={pages}
          value={action.targetPageId}
        />
      )}
      {action.type === "SCROLL_SECTION" && (
        <Select
          label="Bölmə"
          onChange={(targetSectionKey) =>
            onChange({ ...action, targetSectionKey })
          }
          options={sections.map((section) => [
            section.config?.sectionKey ?? section.key,
            section.config?.sectionName ?? componentDefinition(section.type).label,
          ])}
          value={action.targetSectionKey ?? ""}
        />
      )}
      {action.type === "OPEN_URL" && (
        <>
          <Field
            label="URL"
            onChange={(url) => onChange({ ...action, url })}
            placeholder="https://example.com"
            required
            type="url"
            value={action.url ?? ""}
          />
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600">
            <input
              checked={Boolean(action.newTab)}
              onChange={(event) =>
                onChange({ ...action, newTab: event.target.checked })
              }
              type="checkbox"
            />
            Yeni tabda aç
          </label>
        </>
      )}
    </div>
  );
}

function defaultLandingAction(structureMode, pages, sections) {
  const preferred =
    structureMode === "SINGLE_PAGE" && sections.length
      ? "SCROLL_SECTION"
      : "NAVIGATE";
  return actionForType(preferred, "", pages, sections);
}

function actionForType(type, label, pages, sections) {
  if (type === "SCROLL_SECTION")
    return {
      type,
      label,
      targetSectionKey: sections[0]?.config?.sectionKey ?? sections[0]?.key ?? "",
    };
  if (type === "NAVIGATE")
    return { type, label, targetPageId: pages[0]?.id ?? "" };
  if (type === "OPEN_URL") return { type, label, url: "https://" };
  return { type, label };
}

function CardList({
  descriptionKey = "description",
  descriptionLabel = "Açıqlama",
  descriptionMaxLength = 500,
  items = [],
  itemName,
  onChange,
  titleKey = "title",
  titleLabel = "Başlıq",
  titleMaxLength = 160,
  withIcon = false,
}) {
  const rows = Array.isArray(items) ? items : [];
  return (
    <Repeater
      addDisabled={rows.length >= 24}
      addLabel={`${itemName} əlavə et`}
      label={`${itemName[0].toUpperCase()}${itemName.slice(1)} siyahısı`}
      onAdd={() =>
        onChange([
          ...rows,
          {
            ...(withIcon ? { icon: "" } : {}),
            [titleKey]: "",
            [descriptionKey]: "",
          },
        ])
      }
    >
      {rows.map((item, index) => (
        <RepeaterRow
          disableRemove={rows.length === 1}
          key={index}
          onRemove={() =>
            onChange(rows.filter((_, itemIndex) => itemIndex !== index))
          }
        >
          {withIcon && (
            <Field
              label="İkon açarı"
              maxLength={64}
              onChange={(value) =>
                updateItem(rows, index, { ...item, icon: value }, onChange)
              }
              value={item.icon ?? ""}
            />
          )}
          <Field
            label={titleLabel}
            maxLength={titleMaxLength}
            onChange={(value) =>
              updateItem(
                rows,
                index,
                { ...item, [titleKey]: value },
                onChange,
              )
            }
            required
            value={item[titleKey] ?? ""}
          />
          <Textarea
            label={descriptionLabel}
            maxLength={descriptionMaxLength}
            onChange={(value) =>
              updateItem(
                rows,
                index,
                { ...item, [descriptionKey]: value },
                onChange,
              )
            }
            required
            value={item[descriptionKey] ?? ""}
          />
        </RepeaterRow>
      ))}
    </Repeater>
  );
}

function TestimonialList({ items = [], onChange, media }) {
  const rows = Array.isArray(items) ? items : [];
  return (
    <Repeater
      addDisabled={rows.length >= 24}
      addLabel="Rəy əlavə et"
      label="Rəylər"
      onAdd={() =>
        onChange([
          ...rows,
          { quote: "", name: "", role: "", avatarAssetId: "" },
        ])
      }
    >
      {rows.map((item, index) => (
        <RepeaterRow
          disableRemove={rows.length === 1}
          key={index}
          onRemove={() =>
            onChange(rows.filter((_, itemIndex) => itemIndex !== index))
          }
        >
          <Textarea
            label="Rəy"
            maxLength={1500}
            onChange={(value) =>
              updateItem(rows, index, { ...item, quote: value }, onChange)
            }
            required
            value={item.quote ?? ""}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Ad"
              maxLength={120}
              onChange={(value) =>
                updateItem(rows, index, { ...item, name: value }, onChange)
              }
              required
              value={item.name ?? ""}
            />
            <Field
              label="Vəzifə"
              maxLength={160}
              onChange={(value) =>
                updateItem(rows, index, { ...item, role: value }, onChange)
              }
              value={item.role ?? ""}
            />
          </div>
          <Field
            label="Avatar URL-i"
            mediaLabel="Avatar faylı"
            onChange={(value) =>
              updateItem(rows, index, withoutLegacyAvatar(item, value), onChange)
            }
            value={item.avatarAssetId ?? ""}
            {...media}
          />
        </RepeaterRow>
      ))}
    </Repeater>
  );
}

function ContactFieldList({ fields = [], onChange }) {
  const rows = Array.isArray(fields) ? fields : [];
  return (
    <Repeater
      addDisabled={rows.length >= 20}
      addLabel="Sahə əlavə et"
      label="Forma sahələri"
      onAdd={() =>
        onChange([
          ...rows,
          {
            key: `field${rows.length + 1}`,
            label: "",
            type: "TEXT",
            required: false,
            placeholder: "",
          },
        ])
      }
    >
      {rows.map((field, index) => (
        <RepeaterRow
          disableRemove={rows.length === 1}
          key={`${field.key}-${index}`}
          onRemove={() =>
            onChange(rows.filter((_, itemIndex) => itemIndex !== index))
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              help="Kiçik hərflə başlayır; yalnız hərf, rəqəm və _."
              label="Texniki açar"
              maxLength={64}
              onChange={(value) =>
                updateItem(rows, index, { ...field, key: value }, onChange)
              }
              pattern="[a-z][a-zA-Z0-9_]{0,63}"
              required
              value={field.key ?? ""}
            />
            <Field
              label="Görünən ad"
              maxLength={120}
              onChange={(value) =>
                updateItem(rows, index, { ...field, label: value }, onChange)
              }
              required
              value={field.label ?? ""}
            />
            <Select
              label="Sahə növü"
              onChange={(type) =>
                updateItem(
                  rows,
                  index,
                  withContactFieldType(field, type),
                  onChange,
                )
              }
              options={[
                ["TEXT", "Mətn"],
                ["EMAIL", "E-poçt"],
                ["TEL", "Telefon"],
                ["TEXTAREA", "Uzun mətn"],
                ["SELECT", "Seçim siyahısı"],
                ["CHECKBOX", "Checkbox"],
              ]}
              value={field.type ?? "TEXT"}
            />
            <Field
              label="Placeholder"
              maxLength={160}
              onChange={(value) =>
                updateItem(
                  rows,
                  index,
                  { ...field, placeholder: value },
                  onChange,
                )
              }
              value={field.placeholder ?? ""}
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
            <input
              checked={Boolean(field.required)}
              onChange={(event) =>
                updateItem(
                  rows,
                  index,
                  { ...field, required: event.target.checked },
                  onChange,
                )
              }
              type="checkbox"
            />
            Məcburi sahə
          </label>
          {field.type === "SELECT" && (
            <Field
              help="Seçimləri vergüllə ayırın. Təkrar dəyər qəbul edilmir."
              label="Seçimlər"
              onChange={(value) =>
                updateItem(
                  rows,
                  index,
                  {
                    ...field,
                    options: uniqueOptions(value).slice(0, 50),
                  },
                  onChange,
                )
              }
              required
              value={array(field.options).join(", ")}
            />
          )}
        </RepeaterRow>
      ))}
    </Repeater>
  );
}

function PageSelect({ label, onChange, pages, value }) {
  return (
    <Select
      label={label}
      onChange={onChange}
      options={pages.map((page) => [page.id, page.name])}
      required
      value={value ?? ""}
    />
  );
}

function Repeater({
  addDisabled = false,
  addLabel,
  children,
  label,
  onAdd,
}) {
  return (
    <fieldset className="rounded-2xl border border-slate-200 p-4">
      <legend className="px-2 text-sm font-black text-slate-800">
        {label}
      </legend>
      <div className="space-y-3">{children}</div>
      <Button
        className="mt-3"
        disabled={addDisabled}
        onClick={onAdd}
        variant="secondary"
      >
        <Plus className="size-4" />
        {addLabel}
      </Button>
    </fieldset>
  );
}

function RepeaterRow({ children, disableRemove = false, onRemove }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="space-y-3">{children}</div>
      <button
        className="mt-3 inline-flex items-center gap-1 text-xs font-black text-rose-600 disabled:cursor-not-allowed disabled:opacity-40"
        disabled={disableRemove}
        onClick={onRemove}
        type="button"
      >
        <Trash2 className="size-3.5" />
        Sil
      </button>
    </div>
  );
}

function Field({ help, label, mediaLabel, onChange, ...props }) {
  if (mediaLabel)
    return (
      <MediaAssetField
        label={mediaLabel}
        onChange={onChange}
        {...props}
      />
    );
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      {help && (
        <span className="mt-1 block text-xs font-normal leading-5 text-slate-400">
          {help}
        </span>
      )}
    </label>
  );
}

function MediaAssetField({
  applicationId,
  assets = [],
  label,
  language,
  mediaState,
  onChange,
  uploadImage,
  value,
}) {
  const selected = assets.find((asset) => asset.id === value);

  async function upload(event) {
    const file = event.target.files?.[0];
    const assetId = await uploadImage(file);
    if (assetId) onChange(assetId);
    event.target.value = "";
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-slate-700">{label}</p>
          <p className="mt-1 text-xs text-slate-400">
            Fayl tətbiqin media kitabxanasında saxlanılır.
          </p>
        </div>
        <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-indigo-50 px-3 text-xs font-black text-indigo-700">
          <ImagePlus className="size-4" />
          {mediaState?.uploading ? "Yüklənir..." : "Yeni şəkil"}
          <input
            accept="image/*"
            className="hidden"
            disabled={mediaState?.uploading}
            onChange={upload}
            type="file"
          />
        </label>
      </div>
      {selected && (
        <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3">
          <img
            alt=""
            className="size-14 rounded-lg object-cover"
            src={landingAssetUrl(applicationId, selected.id, language)}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{selected.originalName}</p>
            <p className="text-xs text-slate-400">Seçilmiş fayl</p>
          </div>
          <button
            aria-label="Şəkli çıxart"
            className="grid size-8 place-items-center rounded-lg text-slate-500 hover:bg-white"
            onClick={() => onChange("")}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
      <select
        className="mt-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"
        disabled={mediaState?.loading}
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">
          {mediaState?.loading ? "Kitabxana yüklənir..." : "Şəkil seçilməyib"}
        </option>
        {assets.map((asset) => (
          <option key={asset.id} value={asset.id}>
            {asset.originalName}
          </option>
        ))}
      </select>
    </div>
  );
}

function Textarea({ label, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <textarea
        className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

function Select({ label, options, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <select
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      >
        {!props.required && <option value="">Seçilməyib</option>}
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ErrorMessage({ message }) {
  return (
    <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700">
      {message}
    </p>
  );
}

function updateItem(items, index, value, onChange) {
  onChange(items.map((item, itemIndex) => (itemIndex === index ? value : item)));
}

function withoutLegacyAvatar(item, avatarAssetId) {
  const next = { ...item, avatarAssetId };
  delete next.avatarUrl;
  return next;
}

function uniqueOptions(value) {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

function withContactFieldType(field, type) {
  const { options, ...rest } = field;
  return {
    ...rest,
    type,
    ...(type === "SELECT"
      ? { options: options?.length ? options : ["Seçim"] }
      : {}),
  };
}

function array(value) {
  return Array.isArray(value) ? value : [];
}
