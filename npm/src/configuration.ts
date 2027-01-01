import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, YAMLError } from 'yaml';
import { SpreenWikiError } from './error.ts';

const CONFIG_FILENAME = '.spreen.yml';
const DEFAULT_TEMPLATE_DIR = fileURLToPath(new URL('./templates', import.meta.url));
const DEFAULT_EXCLUDED_DIRS = ['spreen-wiki', 'wikis-by-owner'];

interface LanguageLabels {
  /** The namespace that collects pages without a declaration. */
  no_declaration?: string;
  /** The namespaces the count report covers. */
  unknown_namespaces?: string[];
  /** The namespace the LLM export targets. */
  llm_target_namespace?: string;
}

interface Labels {
  /** How the first line of a wiki page is parsed. */
  regexp?: string;
  languages?: Record<string, LanguageLabels>;
}

/** The built-in labels. A config file can override any of these, add languages or add groupBy criteria. */
const DEFAULT_LABELS: Record<string, Labels> = {
  Owner: {
    regexp: '[Oo]wner:\\s?',
    languages: {
      English: {
        no_declaration: 'Unowned',
        unknown_namespaces: ['Unknown Owner nor Necessity', 'Unowned but Necessary', 'Unowned'],
        llm_target_namespace: 'Unknown Owner nor Necessity',
      },
      Japanese: {
        no_declaration: 'Owner記名なし',
        unknown_namespaces: [
          'Ownerチームが不明だが必要なページ群', 'Ownerチーム・要or不要が不明なページ群', 'Owner記名なし',
        ],
        llm_target_namespace: 'Ownerチーム・要or不要が不明なページ群',
      },
    },
  },
  Category: {
    regexp: '[Cc]ategory:\\s?',
    languages: {
      English: {
        no_declaration: 'Uncategorised',
        unknown_namespaces: ['Uncategorised'],
        llm_target_namespace: 'Uncategorised',
      },
      Japanese: {
        no_declaration: 'Category記載なし',
        unknown_namespaces: ['Category記載なし'],
        llm_target_namespace: 'Category記載なし',
      },
    },
  },
};

/** The keys of the config file. */
interface ConfigFile {
  organisation?: string;
  repository?: string;
  wiki_url?: string;
  owner_base_url?: string;
  exclude?: string[];
  template_dir?: string;
  labels?: Record<string, Labels>;
}

export interface ConfigurationOptions {
  basePath?: string;
  configPath?: string | undefined;
  organisation?: string | undefined;
  repository?: string | undefined;
  wikiUrl?: string | undefined;
  ownerBaseUrl?: string | undefined;
  excludedDirs?: readonly string[] | undefined;
  templateDir?: string | undefined;
}

/**
 * Resolves the runtime configuration for a wiki checkout. Every value is
 * looked up with the same precedence: explicit option, then the `.spreen.yml`
 * file under basePath (or configPath), then the ORGANISATION_NAME environment
 * variable (organisation only), then the built-in defaults. Empty strings count
 * as absent, so that optional environment variables can be passed as they are.
 */
export class Configuration {
  readonly organisation: string | undefined;
  readonly repository: string | undefined;
  readonly wikiUrl: string | undefined;
  readonly ownerBaseUrl: string | undefined;
  readonly excludedDirs: readonly string[];
  readonly templateDir: string;
  readonly #labels: Record<string, Labels>;

  constructor({ basePath = process.cwd(), configPath, ...options }: ConfigurationOptions = {}) {
    const file = loadFile(configPath ?? join(basePath, CONFIG_FILENAME));
    const { organisation, repository } = file;
    this.organisation = present(options.organisation, organisation, process.env.ORGANISATION_NAME);
    this.repository = present(options.repository, repository);
    this.wikiUrl = present(options.wikiUrl, file.wiki_url) ?? this.#defaultWikiUrl();
    this.ownerBaseUrl = present(options.ownerBaseUrl, file.owner_base_url) ?? this.#defaultOwnerBaseUrl();
    this.excludedDirs = options.excludedDirs ?? file.exclude ?? DEFAULT_EXCLUDED_DIRS;
    this.templateDir = options.templateDir ?? file.template_dir ?? DEFAULT_TEMPLATE_DIR;
    this.#labels = merge(DEFAULT_LABELS, file.labels ?? {}) as Record<string, Labels>;
  }

  get groupBys(): string[] {
    return Object.keys(this.#labels);
  }

  languages(groupBy: string): string[] {
    return Object.keys(this.#labels[groupBy]?.languages ?? {});
  }

  targetRegexp(groupBy: string): RegExp {
    return new RegExp(this.#labels[groupBy]?.regexp ?? '', 'g');
  }

  noDeclaration({ groupBy, language }: { groupBy: string; language: string }): string {
    return this.#languageLabels(groupBy, language).no_declaration ?? '';
  }

  unknownNamespaces({ groupBy, language }: { groupBy: string; language: string }): string[] {
    return this.#languageLabels(groupBy, language).unknown_namespaces ?? [];
  }

  llmTargetNamespace({ groupBy, language }: { groupBy: string; language: string }): string {
    return this.#languageLabels(groupBy, language).llm_target_namespace ?? '';
  }

  pathToTemplate({ groupBy, language }: { groupBy: string; language: string }): string {
    return join(this.templateDir, groupBy.toLowerCase(), `${language.toLowerCase()}.md`);
  }

  #languageLabels(groupBy: string, language: string): LanguageLabels {
    return this.#labels[groupBy]?.languages?.[language] ?? {};
  }

  #defaultWikiUrl(): string | undefined {
    if (!this.organisation || !this.repository) return undefined;

    return `https://github.com/${this.organisation}/${this.repository}/wiki`;
  }

  #defaultOwnerBaseUrl(): string | undefined {
    return this.organisation && `https://github.com/orgs/${this.organisation}/teams/`;
  }
}

/** The first value that is neither missing nor empty. */
function present(...values: (string | undefined)[]): string | undefined {
  return values.find(Boolean);
}

function loadFile(path: string): ConfigFile {
  if (!existsSync(path)) return {};

  try {
    return (parse(readFileSync(path, 'utf8')) ?? {}) as ConfigFile;
  } catch (error) {
    if (error instanceof YAMLError) throw new SpreenWikiError(`${path}: ${error.message}`);
    throw error;
  }
}

function merge(base: object, override: object): object {
  const merged = new Map<string, unknown>(Object.entries(base));
  for (const [key, value] of Object.entries(override) as [string, unknown][]) {
    const current = merged.get(key);
    merged.set(key, isMapping(current) && isMapping(value) ? merge(current, value) : value);
  }
  return Object.fromEntries(merged);
}

function isMapping(value: unknown): value is object {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
