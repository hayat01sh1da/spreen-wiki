import { byBytes } from './application.ts';
import { Exporter } from './exporter.ts';
import type { ExporterOptions } from './exporter.ts';

/**
 * Writes a sorted text report of how many wikis exist under each of the
 * configured "unknown owner/category" namespaces. Returns its lines and path.
 */
export class UnknownWikiCountListExporter extends Exporter<[countListByNamespace: string[], pathToExport: string]> {
  constructor(options: ExporterOptions = {}) {
    super({ defaultOutput: 'unknown_wiki_count_list_by_namespace.txt', ...options });
  }

  override run(): [string[], string] {
    const maps = this.plainWikiMaps;
    const lines = this.config.unknownNamespaces({ groupBy: this.groupBy, language: this.language })
      .map((namespace) => `${namespace}: ${maps.get(namespace)?.length ?? 0}`).sort(byBytes);
    this.export(lines);
    return [lines, this.pathToExport];
  }
}
