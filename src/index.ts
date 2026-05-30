import { definePlugin, PluginKind, type Subject, type SubjectBackend, type SubjectListParams, type SubjectStatus } from "@launchapp-dev/animus-plugin-sdk";

const NAME = "animus-subject-openalex-institution-types";
const VERSION = "0.1.0";
const SUBJECT_KIND = "openalex.institution_type";
const DEFAULT_API_URL = "https://api.openalex.org";
const DEFAULT_SEARCH = "education";

interface Config {
  apiUrl: string;
  search: string;
  filter?: string;
  sort?: string;
  mailto?: string;
  localQuery?: string;
  limit: number;
}

interface OpenAlexInstitutionType {
  id?: string;
  display_name?: string;
  description?: string;
  works_count?: number | null;
  cited_by_count?: number | null;
  works_api_url?: string;
  updated_date?: string;
  created_date?: string;
}

interface OpenAlexListResponse {
  meta?: { count?: number; per_page?: number; page?: number; next_cursor?: string };
  results?: OpenAlexInstitutionType[];
}

function optionalEnv(name: string): string | undefined {
  const raw = process.env[name]?.trim();
  return raw === "" ? undefined : raw;
}

function normalizeBaseUrl(raw: string | undefined, fallback: string): string {
  return (raw ?? fallback).replace(/\/+$/, "");
}

function readPositiveInt(raw: string | undefined, fallback: number, max: number): number {
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value) || value < 1) return fallback;
  return Math.min(value, max);
}

function readConfig(): Config {
  return {
    apiUrl: normalizeBaseUrl(optionalEnv("OPENALEX_API_URL"), DEFAULT_API_URL),
    search: optionalEnv("OPENALEX_INSTITUTION_TYPE_SEARCH") ?? optionalEnv("OPENALEX_SEARCH") ?? DEFAULT_SEARCH,
    filter: optionalEnv("OPENALEX_INSTITUTION_TYPE_FILTER") ?? optionalEnv("OPENALEX_FILTER"),
    sort: optionalEnv("OPENALEX_INSTITUTION_TYPE_SORT") ?? optionalEnv("OPENALEX_SORT"),
    mailto: optionalEnv("OPENALEX_MAILTO"),
    localQuery: optionalEnv("OPENALEX_INSTITUTION_TYPE_LOCAL_QUERY") ?? optionalEnv("OPENALEX_LOCAL_QUERY"),
    limit: readPositiveInt(optionalEnv("OPENALEX_INSTITUTION_TYPE_LIMIT") ?? optionalEnv("OPENALEX_LIMIT"), 25, 100),
  };
}

function encodePart(value: string): string {
  return encodeURIComponent(value);
}

function decodePart(value: string): string {
  return decodeURIComponent(value);
}

function normalizeLabelValue(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "unknown";
}

function institutionTypeId(institutionType: OpenAlexInstitutionType): string {
  return institutionType.id ?? "";
}

function shortInstitutionTypeId(id: string): string {
  return id.replace(/^https?:\/\/openalex\.org\//, "").replace(/^institution-types\//, "").replace(/^types\//, "");
}

function institutionTypeSubjectId(id: string): string {
  return `${SUBJECT_KIND}:${encodePart(id)}`;
}

function parseInstitutionTypeSubjectId(id: string): string {
  const raw = id.startsWith(`${SUBJECT_KIND}:`) ? id.slice(`${SUBJECT_KIND}:`.length) : id;
  const value = decodePart(raw).trim();
  if (!value) throw new Error(`expected id '${SUBJECT_KIND}:<openalex-institution-type-id>', got '${id}'`);
  return value;
}

function toIso(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value) ? `${value}Z` : value;
  const millis = Date.parse(normalized);
  return Number.isFinite(millis) ? new Date(millis).toISOString() : undefined;
}

function titleFromInstitutionType(institutionType: OpenAlexInstitutionType): string {
  return institutionType.display_name || shortInstitutionTypeId(institutionTypeId(institutionType));
}

function nativeStatus(institutionType: OpenAlexInstitutionType): string {
  const shortId = shortInstitutionTypeId(institutionTypeId(institutionType));
  return shortId ? normalizeLabelValue(shortId) : "institution-type";
}

function statusFromInstitutionType(institutionType: OpenAlexInstitutionType): SubjectStatus {
  return institutionTypeId(institutionType) && titleFromInstitutionType(institutionType) ? "done" : "ready";
}

function priorityFromInstitutionType(institutionType: OpenAlexInstitutionType): number {
  const cited = institutionType.cited_by_count ?? 0;
  if (cited >= 500000000) return 1;
  if (cited >= 100000000) return 2;
  if ((institutionType.works_count ?? 0) > 0) return 3;
  return 4;
}

function labelsFromInstitutionType(config: Config, institutionType: OpenAlexInstitutionType): string[] {
  const labels = new Set<string>(["openalex", "institution-type", nativeStatus(institutionType)]);
  if (config.search) labels.add(`search:${normalizeLabelValue(config.search)}`);
  if (institutionType.display_name) labels.add(`name:${normalizeLabelValue(institutionType.display_name)}`);
  if (institutionType.display_name) labels.add(`type:${normalizeLabelValue(institutionType.display_name)}`);
  if (institutionType.works_api_url) labels.add("works-api");
  return [...labels];
}

function descriptionFromInstitutionType(institutionType: OpenAlexInstitutionType): string {
  const stats = [
    institutionType.description,
    institutionType.display_name ? `type:${institutionType.display_name}` : undefined,
  ];
  if (institutionType.works_count !== undefined && institutionType.works_count !== null) stats.push(`works:${institutionType.works_count}`);
  if (institutionType.cited_by_count !== undefined && institutionType.cited_by_count !== null) stats.push(`citations:${institutionType.cited_by_count}`);
  return stats.filter(Boolean).join(" | ");
}

function subjectFromInstitutionType(config: Config, institutionType: OpenAlexInstitutionType, fetchedAt = new Date().toISOString()): Subject {
  const id = institutionTypeId(institutionType);
  return {
    id: institutionTypeSubjectId(id),
    kind: SUBJECT_KIND,
    title: titleFromInstitutionType(institutionType),
    description: descriptionFromInstitutionType(institutionType),
    status: statusFromInstitutionType(institutionType),
    created_at: toIso(institutionType.created_date) ?? fetchedAt,
    updated_at: toIso(institutionType.updated_date) ?? fetchedAt,
    labels: labelsFromInstitutionType(config, institutionType),
    assignee: "OpenAlex",
    url: id || undefined,
    native_status: nativeStatus(institutionType),
    priority: priorityFromInstitutionType(institutionType),
    custom: {
      openalex_id: id,
      short_id: shortInstitutionTypeId(id),
      description: institutionType.description,
      works_api_url: institutionType.works_api_url,
      works_count: institutionType.works_count,
      cited_by_count: institutionType.cited_by_count,
      raw: institutionType,
    },
  };
}

function matchesConfiguredFilters(config: Config, institutionType: OpenAlexInstitutionType): boolean {
  if (!config.localQuery) return true;
  const needle = config.localQuery.toLowerCase();
  const haystack = [
    institutionType.id,
    institutionType.display_name,
    institutionType.description,
    institutionType.works_api_url,
  ].join(" ").toLowerCase();
  return haystack.includes(needle);
}

function matchesFilters(config: Config, institutionType: OpenAlexInstitutionType, params: SubjectListParams): boolean {
  if (!institutionTypeId(institutionType) || !matchesConfiguredFilters(config, institutionType)) return false;
  const subject = subjectFromInstitutionType(config, institutionType);
  if (params.status && params.status.length > 0 && !params.status.includes(subject.status)) return false;
  if (params.assignee && params.assignee.length > 0 && (!subject.assignee || !params.assignee.includes(subject.assignee))) return false;
  const labels = new Set(subject.labels ?? []);
  if (params.labels_all && !params.labels_all.every((label) => labels.has(label))) return false;
  if (params.labels_any && params.labels_any.length > 0 && !params.labels_any.some((label) => labels.has(label))) return false;
  if (params.updated_since && new Date(subject.updated_at) < new Date(params.updated_since)) return false;
  return true;
}

function listLimit(params: SubjectListParams, fallback: number): number {
  const value = params.limit;
  if (value === undefined || !Number.isFinite(value) || value < 1) return fallback;
  return Math.min(Math.trunc(value), fallback);
}

class OpenAlexInstitutionTypesClient {
  constructor(private readonly config: Config) {}

  async requestJson<T>(path: string, query: Record<string, string | number | undefined> = {}): Promise<T> {
    const url = new URL(`${this.config.apiUrl}${path}`);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    if (this.config.mailto) url.searchParams.set("mailto", this.config.mailto);
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": `${NAME}/${VERSION} (https://github.com/launchapp-dev/${NAME}; mailto:opensource@launchapp.dev)`,
      },
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`OpenAlex API ${response.status} ${response.statusText}: ${text.slice(0, 500)}`);
    return JSON.parse(text) as T;
  }

  async list(limit = this.config.limit): Promise<OpenAlexInstitutionType[]> {
    const payload = await this.requestJson<OpenAlexListResponse>("/institution-types", {
      search: this.config.search,
      filter: this.config.filter,
      sort: this.config.sort,
      per_page: limit,
    });
    return payload.results ?? [];
  }

  async get(id: string): Promise<OpenAlexInstitutionType> {
    return this.requestJson<OpenAlexInstitutionType>(`/institution-types/${encodePart(shortInstitutionTypeId(id))}`);
  }
}

function buildBackend(): SubjectBackend {
  let cached: { client: OpenAlexInstitutionTypesClient; config: Config } | null = null;
  const runtime = (): { client: OpenAlexInstitutionTypesClient; config: Config } => {
    if (!cached) {
      const config = readConfig();
      cached = { client: new OpenAlexInstitutionTypesClient(config), config };
    }
    return cached;
  };
  return {
    async list(params) {
      const { client, config } = runtime();
      const records = await client.list(listLimit(params, config.limit));
      return {
        subjects: records.filter((record) => matchesFilters(config, record, params)).map((record) => subjectFromInstitutionType(config, record)),
        next_cursor: null,
        fetched_at: new Date().toISOString(),
      };
    },
    async get(params) {
      const { client, config } = runtime();
      return subjectFromInstitutionType(config, await client.get(parseInstitutionTypeSubjectId(params.id)));
    },
    schema() {
      return {
        kinds: [SUBJECT_KIND],
        status_values: ["ready", "in-progress", "blocked", "done", "cancelled"],
        supports_watch: false,
        supports_create: false,
        supports_pagination: false,
        native_status_values: [
          "institution-type",
          "archive",
          "company",
          "education",
          "facility",
          "government",
          "healthcare",
          "nonprofit",
          "other",
        ],
        status_dispatch_hints: [{ native_status: "education", status: "done" }],
        custom_fields: [
          "openalex_id",
          "short_id",
          "description",
          "works_api_url",
          "works_count",
          "cited_by_count",
          "raw",
        ],
      };
    },
    async health() {
      try {
        const { client } = runtime();
        await client.list(1);
        return { status: "healthy", uptime_ms: null, memory_usage_bytes: null, last_error: null };
      } catch (err) {
        return { status: "unhealthy", uptime_ms: null, memory_usage_bytes: null, last_error: String(err) };
      }
    },
  };
}

export {
  OpenAlexInstitutionTypesClient,
  descriptionFromInstitutionType,
  labelsFromInstitutionType,
  listLimit,
  matchesConfiguredFilters,
  matchesFilters,
  nativeStatus,
  parseInstitutionTypeSubjectId,
  priorityFromInstitutionType,
  shortInstitutionTypeId,
  statusFromInstitutionType,
  subjectFromInstitutionType,
  titleFromInstitutionType,
  toIso,
  institutionTypeId,
  institutionTypeSubjectId,
};

const plugin = definePlugin({
  kind: PluginKind.SubjectBackend,
  name: NAME,
  version: VERSION,
  description: "OpenAlex institution types subject backend plugin for Animus",
  subject_kinds: [SUBJECT_KIND],
  env_required: [
    { name: "OPENALEX_INSTITUTION_TYPE_SEARCH", description: `Optional OpenAlex institution type search query. Defaults to ${DEFAULT_SEARCH}.`, required: false },
    { name: "OPENALEX_API_URL", description: `Optional OpenAlex API base URL. Defaults to ${DEFAULT_API_URL}.`, required: false },
    { name: "OPENALEX_INSTITUTION_TYPE_FILTER", description: "Optional OpenAlex institution types filter expression.", required: false },
    { name: "OPENALEX_INSTITUTION_TYPE_SORT", description: "Optional OpenAlex institution types sort expression.", required: false },
    { name: "OPENALEX_INSTITUTION_TYPE_LOCAL_QUERY", description: "Optional local text query applied to institution types after fetch.", required: false },
    { name: "OPENALEX_INSTITUTION_TYPE_LIMIT", description: "Optional maximum institution type count from 1 to 100. Defaults to 25.", required: false },
    { name: "OPENALEX_MAILTO", description: "Optional contact email sent to OpenAlex polite pool.", required: false },
  ],
  impl: buildBackend(),
});

function isDirectRun(): boolean {
  const entry = process.argv[1] ?? "";
  return entry.endsWith("index.cjs") || entry.endsWith("index.js") || entry.endsWith(NAME);
}

if (isDirectRun()) {
  plugin.run().catch((err) => {
    process.stderr.write(`[${NAME}] fatal: ${String(err)}\n`);
    process.exit(1);
  });
}
