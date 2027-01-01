import { Exporter } from './exporter.ts';
import type { ExporterOptions } from './exporter.ts';

/**
 * Writes a flat list of the wikis under the configured "unknown
 * owner/category" namespace in a form suitable for feeding to an LLM. Returns
 * its path.
 */
export class UnknownWikiListExporterForLLM extends Exporter<string> {
  constructor(options: ExporterOptions = {}) {
    super({ defaultOutput: 'unknown_wiki_list_for_llm.txt', ...options });
  }

  override run(): string {
    const namespace = this.config.llmTargetNamespace({ groupBy: this.groupBy, language: this.language });
    this.export(this.plainWikiMaps.get(namespace) ?? []);
    return this.pathToExport;
  }
}
