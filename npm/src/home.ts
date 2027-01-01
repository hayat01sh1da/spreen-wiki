import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Application } from './application.ts';
import { SpreenWikiError } from './error.ts';

/**
 * Generates the wiki Home page, optionally splitting per-owner content out
 * into `wikis-by-owner/<owner>.md` when homeOverflow is enabled. Returns
 * the configured wiki URL (if any) so callers can point at the result.
 */
export class Home extends Application<string | undefined> {
  override run(): string | undefined {
    if (this.homeOverflow) this.#writeConciseHome();
    else this.#writeHome();
    return this.config.wikiUrl;
  }

  get #pathToWikisByOwner(): string {
    return join(this.basePath, 'wikis-by-owner');
  }

  #introduction(): string {
    const path = this.config.pathToTemplate({ groupBy: this.groupBy, language: this.language });
    if (!existsSync(path)) {
      throw new SpreenWikiError(`Missing Home template: \`${path}\`. Ship one there or configure template_dir.`);
    }
    return `${readFileSync(path, 'utf8')}\n`;
  }

  #writeHome(): void {
    rmSync(this.#pathToWikisByOwner, { recursive: true, force: true });
    const introduction = this.#introduction();
    const blocks = this.#namespaces().map(([namespace, wikis]) => this.#blockOf(namespace, wikis));
    writeFileSync(this.pathToHome, withoutLastBreak(`${introduction}${blocks.join('')}`));
  }

  #writeConciseHome(): void {
    mkdirSync(this.#pathToWikisByOwner, { recursive: true });
    for (const [namespace, wikis] of this.#namespaces()) {
      const path = join(this.#pathToWikisByOwner, `${namespace}.md`);
      writeFileSync(path, withoutLastBreak(this.#blockOf(namespace, wikis)));
    }
    const contents = this.#namespaces().map(([namespace]) => `- [[${namespace}]]\n`);
    writeFileSync(this.pathToHome, `${this.#introduction()}${contents.join('')}`);
  }

  /** The owned namespaces first. */
  #namespaces(): [string, string[]][] {
    return [...this.ownedWikiMaps, ...this.plainWikiMaps];
  }

  #blockOf(namespace: string, wikis: readonly string[]): string {
    const links = wikis.map((wiki) => `- [[${wiki.replaceAll('.md', '')}]]\n`);
    return `## ${this.labelFor(namespace)}\n\n${links.join('')}\n`;
  }
}

function withoutLastBreak(text: string): string {
  return text.replace(/\n$/, '');
}
