import { Exporter } from './exporter.ts';
import type { ExporterOptions } from './exporter.ts';

/**
 * Writes a flat list of the wikis under the configured "unknown
 * owner/category" namespace in a form suitable for feeding to an LLM. Returns
 * its path.
 */
export class UnknownWikiListExporterForLLM extends Exporter<string> {
  constructor(options: ExporterOptions = {}) {
    super('unknown_wiki_list_for_llm.txt', options);
  }

  override run(): string {
    this.export(this.plainWikiMaps.get(this.config.llmTargetNamespace(this.groupBy, this.language)) ?? []);
    return this.pathToExport;
  }
}
