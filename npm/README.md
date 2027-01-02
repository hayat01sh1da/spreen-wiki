## 1. Environment

- Node.js v26.15.1
- pnpm 12.31.0

## 2. Installation

```command
$ npm install --global spreen-wiki
```

Or run it without installing: `npx --package spreen-wiki wiki-organise`.  
Requires Node.js 22.18 or later.

For development, install the dependencies with pnpm:

```command
$ pnpm install
```

## 3. Execution

```command
$ cd path/to/your-repo.wiki
$ wiki-organise update --path . --org your-org --repo your-repo
Updated Home.md and _Sidebar.md.
Check them out at 'https://github.com/your-org/your-repo/wiki' !!

$ wiki-organise count-report --path .
Unknown Owner nor Necessity: 1
Unowned but Necessary: 1
Unowned: 10
Exported the unknown wiki count report to './unknown_wiki_count_list_by_namespace.txt'.

$ wiki-organise llm-export --path .
Exported the unknown wiki list for LLM to './unknown_wiki_list_for_llm.txt'.
```

Common flags (see `wiki-organise <command> --help`): `--group-by Owner|Category`, `--language English|Japanese`, `--overflow` (split Home into per-namespace pages under `wikis-by-owner/`), `--template-dir`, `--config`, `--exclude`, `--output`, `--wiki-url`.

Persistent settings, custom labels and additional languages go into a [`.spreen.yml`](https://github.com/hayat01sh1da/spreen-wiki/blob/master/README.md#4-configuration) at the wiki root.

As a library (ES modules, with type definitions):

```ts
import { Home, Sidebar, UnknownWikiCountListExporter, UnknownWikiListExporterForLLM } from 'spreen-wiki';

Home.run({ basePath: '.', organisation: 'your-org', repository: 'your-repo' });
Sidebar.run({ basePath: '.', organisation: 'your-org', repository: 'your-repo' });
UnknownWikiCountListExporter.run({ basePath: '.', output: 'report.txt' });
UnknownWikiListExporterForLLM.run({ basePath: '.', groupBy: 'Category', language: 'Japanese' });
```

All classes accept `basePath`, `groupBy`, `language` and `homeOverflow`, plus the configuration options `organisation`, `repository`, `wikiUrl`, `ownerBaseUrl`, `templateDir`, `excludedDirs` and `configPath` (and `output` on the exporters).

## 4. Unit Test

```command
$ pnpm test
```

With the test coverage, which is also in `coverage/index.html` afterwards:

```command
$ pnpm coverage
```

## 5. Static Code Analysis

```command
$ pnpm lint
```

## 6. Type Checks

```command
$ pnpm typecheck
```

## 7. Build & Release

```command
$ pnpm pack
$ npm install --global ./spreen-wiki-2.0.0.tgz
```

Releases are tagged `npm-vX.Y.Z`; update [CHANGELOG.md](https://github.com/hayat01sh1da/spreen-wiki/blob/master/CHANGELOG.md) with every release.
