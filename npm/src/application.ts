import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Configuration } from './configuration.ts';
import type { ConfigurationOptions } from './configuration.ts';
import { SpreenWikiError } from './error.ts';
import { glob } from './glob.ts';

export interface ApplicationOptions extends ConfigurationOptions {
  /** Path to the wiki clone. */
  basePath?: string;
  groupBy?: string;
  language?: string;
  /** Whether Home is split into pages per namespace. The strings `true` and `false` are accepted as well. */
  homeOverflow?: boolean | string;
  config?: Configuration;
}

/** The names of the wiki pages of each namespace. */
export type WikiMaps = Map<string, string[]>;

interface Command<Result> {
  validate(): void;
  run(): Result;
}

/**
 * Base class for the wiki-organising commands. Loads the wiki tree under
 * basePath, groups it by Owner or Category in either English or Japanese,
 * and exposes the resulting maps to its subclasses. Grouping criteria,
 * languages and labels are resolved through Configuration and can be
 * extended via a `.spreen.yml` file.
 */
export abstract class Application<Result = unknown> implements Command<Result> {
  protected readonly basePath: string;
  protected readonly groupBy: string;
  protected readonly language: string;
  protected readonly homeOverflow: boolean | string;
  protected readonly config: Configuration;
  protected readonly pathToHome: string;
  protected readonly pathToSidebar: string;
  readonly #pathsToWikis: string[];
  #wikiMaps: WikiMaps | undefined;

  static run<Options, Result>(this: new (options: Options) => Command<Result>, options: Options): Result {
    const instance = new this(options);
    instance.validate();
    return instance.run();
  }

  constructor({
    basePath = process.cwd(), groupBy = 'Owner', language = 'English', homeOverflow = false, config, ...options
  }: ApplicationOptions = {}) {
    this.basePath = basePath;
    this.groupBy = groupBy;
    this.language = language;
    this.homeOverflow = homeOverflow === 'true' || (homeOverflow === 'false' ? false : homeOverflow);
    this.config = config ?? new Configuration({ basePath, ...options });
    this.pathToHome = below({ directory: basePath, path: 'Home.md' });
    this.pathToSidebar = below({ directory: basePath, path: '_Sidebar.md' });
    this.#pathsToWikis = glob({ dirname: basePath, pattern: '*.md' });
  }

  abstract run(): Result;

  validate(): void {
    if (!this.config.groupBys.includes(this.groupBy)) {
      throw new SpreenWikiError(`Invalid group_by: \`${this.groupBy}\``);
    }
    if (!this.config.languages(this.groupBy).includes(this.language)) {
      throw new SpreenWikiError(`Invalid language: \`${this.language}\``);
    }
    if (typeof this.homeOverflow !== 'boolean') {
      throw new SpreenWikiError(`Invalid home_overflow: \`${this.homeOverflow}\` must be boolean`);
    }
  }

  protected get ownedWikiMaps(): WikiMaps {
    return new Map([...this.#wikiMapsWithNamespace].filter(([namespace]) => namespace.includes('@')));
  }

  protected get plainWikiMaps(): WikiMaps {
    return new Map([...this.#wikiMapsWithNamespace].filter(([namespace]) => !namespace.includes('@')));
  }

  /** The name of a namespace, linked to its team when it is one and the teams are known. */
  protected labelFor(namespace: string): string {
    const { ownerBaseUrl } = this.config;
    if (!ownerBaseUrl || !namespace.includes('@')) return namespace;

    return `[${namespace}](${ownerBaseUrl}${namespace.replaceAll('@', '')})`;
  }

  /** Sorted by namespace, the pages without a declaration last. */
  get #wikiMapsWithNamespace(): WikiMaps {
    return (this.#wikiMaps ??= this.#group());
  }

  #group(): WikiMaps {
    const noDeclaration = this.config.noDeclaration({ groupBy: this.groupBy, language: this.language });
    const maps: WikiMaps = new Map();
    for (const path of this.#targetPaths()) {
      const namespace = this.#namespaceFor(path) ?? noDeclaration;
      maps.set(namespace, [...maps.get(namespace) ?? [], basename(path)]);
    }
    const last = (namespace: string): number => Number(namespace === noDeclaration);
    return new Map([...maps].sort(([one], [other]) => last(one) - last(other) || byBytes(one, other)));
  }

  #targetPaths(): string[] {
    const excluded = this.config.excludedDirs
      .map((dir) => `${below({ directory: this.basePath, path: dir }).replace(/\/$/, '')}/`);
    return this.#pathsToWikis.filter((path) => (
      path !== this.pathToHome && path !== this.pathToSidebar && !excluded.some((dir) => path.startsWith(dir)) &&
        existsSync(path)
    ));
  }

  /** What the first line of a page declares, undefined when it declares nothing. */
  #namespaceFor(path: string): string | undefined {
    const [declaration = ''] = readFileSync(path, 'utf8').split('\n', 1);
    const regexp = this.config.targetRegexp(this.groupBy);
    if (declaration.search(regexp) !== 0) return undefined;

    return declaration.replace(/\r$/, '').replace(regexp, '');
  }
}

/** Orders strings by their bytes, whatever the locale. */
export function byBytes(one: string, other: string): number {
  return Buffer.compare(Buffer.from(one), Buffer.from(other));
}

/** A path in a directory, spelled the way `glob` spells it: a leading `./` stays. */
export function below({ directory, path }: { directory: string; path: string }): string {
  return `${directory.replace(/\/$/, '')}/${path}`;
}
