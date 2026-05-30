# animus-subject-openalex-institution-types

OpenAlex institution types subject backend plugin for Animus.

This plugin uses the public OpenAlex Institution Types API to expose organization classes as Animus subjects, including ROR-derived type descriptions, works counts, citation counts, and related OpenAlex works URLs.

## Usage

```sh
animus plugin install launchapp-dev/animus-subject-openalex-institution-types
```

Optional environment:

- `OPENALEX_INSTITUTION_TYPE_SEARCH`: institution type search query, default `education`
- `OPENALEX_API_URL`: API base URL, default `https://api.openalex.org`
- `OPENALEX_INSTITUTION_TYPE_FILTER`: optional OpenAlex institution types filter expression
- `OPENALEX_INSTITUTION_TYPE_SORT`: optional OpenAlex institution types sort expression
- `OPENALEX_INSTITUTION_TYPE_LOCAL_QUERY`: local post-fetch text filter
- `OPENALEX_INSTITUTION_TYPE_LIMIT`: max institution types from 1 to 100, default `25`
- `OPENALEX_MAILTO`: optional contact email sent to the OpenAlex polite pool

## Development

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run manifest
```
