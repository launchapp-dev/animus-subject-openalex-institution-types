import { describe, expect, it } from "vitest";
import {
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
} from "./index";

const config = {
  apiUrl: "https://api.openalex.org",
  search: "education",
  limit: 25,
};

const institutionType = {
  id: "https://openalex.org/institution-types/education",
  display_name: "education",
  description: "Universities, colleges, and medical schools that educate and employ researchers (e.g., Harvard, Oxford).",
  works_count: 105688511,
  cited_by_count: 2000462088,
  works_api_url: "https://api.openalex.org/works?data-version=2&filter=authorships.institutions.type:education",
  created_date: "2024-03-20T09:43:51",
  updated_date: "2026-05-30T06:04:58",
};

describe("OpenAlex institution type helpers", () => {
  it("builds ids", () => {
    expect(institutionTypeId(institutionType)).toBe("https://openalex.org/institution-types/education");
    expect(shortInstitutionTypeId(institutionType.id)).toBe("education");
    expect(shortInstitutionTypeId("institution-types/healthcare")).toBe("healthcare");
    expect(shortInstitutionTypeId("types/legacy")).toBe("legacy");
    expect(institutionTypeSubjectId(institutionType.id)).toBe("openalex.institution_type:https%3A%2F%2Fopenalex.org%2Finstitution-types%2Feducation");
    expect(parseInstitutionTypeSubjectId("openalex.institution_type:https%3A%2F%2Fopenalex.org%2Finstitution-types%2Feducation")).toBe(institutionType.id);
    expect(parseInstitutionTypeSubjectId("education")).toBe("education");
  });

  it("maps institution types to subjects", () => {
    const subject = subjectFromInstitutionType(config, institutionType, "2026-05-30T08:00:00Z");
    expect(subject.id).toBe("openalex.institution_type:https%3A%2F%2Fopenalex.org%2Finstitution-types%2Feducation");
    expect(subject.kind).toBe("openalex.institution_type");
    expect(subject.title).toBe("education");
    expect(subject.status).toBe("done");
    expect(subject.native_status).toBe("education");
    expect(subject.assignee).toBe("OpenAlex");
    expect(subject.url).toBe("https://openalex.org/institution-types/education");
    expect(subject.priority).toBe(1);
    expect(subject.custom?.short_id).toBe("education");
    expect(subject.custom?.works_api_url).toBe(institutionType.works_api_url);
    expect(subject.custom?.works_count).toBe(105688511);
    expect(subject.custom?.cited_by_count).toBe(2000462088);
  });

  it("extracts institution type data", () => {
    expect(titleFromInstitutionType(institutionType)).toBe("education");
    expect(descriptionFromInstitutionType(institutionType)).toBe(
      "Universities, colleges, and medical schools that educate and employ researchers (e.g., Harvard, Oxford). | type:education | works:105688511 | citations:2000462088",
    );
    expect(nativeStatus(institutionType)).toBe("education");
    expect(nativeStatus({ ...institutionType, id: "https://openalex.org/institution-types/healthcare" })).toBe("healthcare");
    expect(statusFromInstitutionType({})).toBe("ready");
    expect(priorityFromInstitutionType({ ...institutionType, cited_by_count: 120000000 })).toBe(2);
    expect(priorityFromInstitutionType({ ...institutionType, cited_by_count: 10 })).toBe(3);
    expect(priorityFromInstitutionType({ ...institutionType, works_count: 0, cited_by_count: 0 })).toBe(4);
  });

  it("labels and filters institution types", () => {
    expect(labelsFromInstitutionType(config, institutionType)).toEqual([
      "openalex",
      "institution-type",
      "education",
      "search:education",
      "name:education",
      "type:education",
      "works-api",
    ]);
    expect(matchesConfiguredFilters({ ...config, localQuery: "medical schools" }, institutionType)).toBe(true);
    expect(matchesConfiguredFilters({ ...config, localQuery: "authorships.institutions.type:education" }, institutionType)).toBe(true);
    expect(matchesConfiguredFilters({ ...config, localQuery: "institution-types/education" }, institutionType)).toBe(true);
    expect(matchesConfiguredFilters({ ...config, localQuery: "does-not-match" }, institutionType)).toBe(false);
    expect(matchesFilters(config, institutionType, { labels_all: ["openalex", "type:education"] })).toBe(true);
  });

  it("normalizes timestamps and limits", () => {
    expect(toIso("2024-03-20T09:43:51")).toBe("2024-03-20T09:43:51.000Z");
    expect(toIso(undefined)).toBeUndefined();
    expect(listLimit({ limit: 5 }, 25)).toBe(5);
    expect(listLimit({ limit: 200 }, 25)).toBe(25);
  });
});
