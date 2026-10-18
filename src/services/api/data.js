import { http } from "@/services/http";

const base = (language, applicationId) => `/${language}/applications/${applicationId}`;

export const schemaApi = {
  models: (language, token, applicationId) => http(`${base(language, applicationId)}/models`, { token }),
  model: (language, token, applicationId, modelId) => http(`${base(language, applicationId)}/models/${modelId}`, { token }),
  createModel: (language, token, applicationId, body) => http(`${base(language, applicationId)}/models`, { method: "POST", token, body }),
  updateModel: (language, token, applicationId, modelId, body) => http(`${base(language, applicationId)}/models/${modelId}`, { method: "PATCH", token, body }),
  removeModel: (language, token, applicationId, modelId, body) => http(`${base(language, applicationId)}/models/${modelId}`, { method: "DELETE", token, body }),
  modelDeletionImpact: (language, token, applicationId, modelId) => http(`${base(language, applicationId)}/models/${modelId}/deletion-impact`, { method: "POST", token }),
  createField: (language, token, applicationId, modelId, body) => http(`${base(language, applicationId)}/models/${modelId}/fields`, { method: "POST", token, body }),
  updateField: (language, token, applicationId, modelId, fieldId, body) => http(`${base(language, applicationId)}/models/${modelId}/fields/${fieldId}`, { method: "PATCH", token, body }),
  removeField: (language, token, applicationId, modelId, fieldId, body) => http(`${base(language, applicationId)}/models/${modelId}/fields/${fieldId}`, { method: "DELETE", token, body }),
  fieldDeletionImpact: (language, token, applicationId, modelId, fieldId) => http(`${base(language, applicationId)}/models/${modelId}/fields/${fieldId}/deletion-impact`, { method: "POST", token }),
  relations: (language, token, applicationId) => http(`${base(language, applicationId)}/relations`, { token }),
  createRelation: (language, token, applicationId, body) => http(`${base(language, applicationId)}/relations`, { method: "POST", token, body }),
  updateRelation: (language, token, applicationId, relationId, body) => http(`${base(language, applicationId)}/relations/${relationId}`, { method: "PATCH", token, body }),
  removeRelation: (language, token, applicationId, relationId, body) => http(`${base(language, applicationId)}/relations/${relationId}`, { method: "DELETE", token, body }),
  relationDeletionImpact: (language, token, applicationId, relationId) => http(`${base(language, applicationId)}/relations/${relationId}/deletion-impact`, { method: "POST", token }),
  exportSql: (language, token, applicationId, body) => http(`${base(language, applicationId)}/schema/sql-export`, { method: "POST", token, body }),
};

export const schemaChangeApi = {
  list: (language, token, applicationId, modelId) => {
    const query = modelId ? `?modelId=${encodeURIComponent(modelId)}` : "";
    return http(`${base(language, applicationId)}/schema-change-plans${query}`, { token });
  },
  get: (language, token, applicationId, planId) =>
    http(`${base(language, applicationId)}/schema-change-plans/${planId}`, { token }),
  create: (language, token, applicationId, modelId, fieldId, body) =>
    http(`${base(language, applicationId)}/models/${modelId}/fields/${fieldId}/change-plans`, {
      method: "POST",
      token,
      body,
    }),
  validate: (language, token, applicationId, planId, body) =>
    http(`${base(language, applicationId)}/schema-change-plans/${planId}/validate`, {
      method: "POST",
      token,
      body,
    }),
  backfill: (language, token, applicationId, planId, body) =>
    http(`${base(language, applicationId)}/schema-change-plans/${planId}/backfill`, {
      method: "POST",
      token,
      body,
    }),
  retry: (language, token, applicationId, planId, body) =>
    http(`${base(language, applicationId)}/schema-change-plans/${planId}/retry`, {
      method: "POST",
      token,
      body,
    }),
  rollback: (language, token, applicationId, planId, body) =>
    http(`${base(language, applicationId)}/schema-change-plans/${planId}/rollback`, {
      method: "POST",
      token,
      body,
    }),
};

export const recordsApi = {
  list: (language, token, applicationId, modelKey, query = "") => http(`${base(language, applicationId)}/data/${modelKey}${query ? `?${query}` : ""}`, { token }),
  query: (language, token, applicationId, modelKey, body) => http(`${base(language, applicationId)}/data/${modelKey}/query`, { method: "POST", token, body }),
  aggregate: (language, token, applicationId, modelKey, body) => http(`${base(language, applicationId)}/data/${modelKey}/aggregate`, { method: "POST", token, body }),
  principals: (language, token, applicationId, modelKey, action) => http(`${base(language, applicationId)}/data/${modelKey}/principals?action=${encodeURIComponent(action)}`, { token }),
  create: (language, token, applicationId, modelKey, body) => http(`${base(language, applicationId)}/data/${modelKey}`, { method: "POST", token, body }),
  get: (language, token, applicationId, modelKey, recordId) => http(`${base(language, applicationId)}/data/${modelKey}/${recordId}`, { token }),
  update: (language, token, applicationId, modelKey, recordId, body) => http(`${base(language, applicationId)}/data/${modelKey}/${recordId}`, { method: "PATCH", token, body }),
  remove: (language, token, applicationId, modelKey, recordId, expectedVersion) => http(`${base(language, applicationId)}/data/${modelKey}/${recordId}`, {
    method: "DELETE",
    token,
    body: Number.isInteger(expectedVersion) ? { expectedVersion } : undefined,
  }),
  related: (language, token, applicationId, modelKey, recordId, relationKey) => http(`${base(language, applicationId)}/data/${modelKey}/${recordId}/relations/${relationKey}`, { token }),
};

export const filesApi = {
  list: (language, token, applicationId) => http(`${base(language, applicationId)}/assets`, { token }),
  get: (language, token, applicationId, assetId) => http(`${base(language, applicationId)}/assets/${assetId}`, { token }),
  upload: (language, token, applicationId, file, metadata = {}) => {
    const body = new FormData();
    body.append("file", file);
    Object.entries(metadata).forEach(([key, value]) => {
      if (value !== undefined && value !== null) body.append(key, String(value));
    });
    return http(`${base(language, applicationId)}/assets`, { method: "POST", token, body });
  },
  accessUrl: (language, token, applicationId, assetId, body = {}) => http(`${base(language, applicationId)}/assets/${assetId}/access-url`, { method: "POST", token, body }),
  remove: (language, token, applicationId, assetId, body) => http(`${base(language, applicationId)}/assets/${assetId}`, { method: "DELETE", token, body }),
};
