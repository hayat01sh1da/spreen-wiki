import { writeFileSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { Application, below } from './application.ts';
import type { ApplicationOptions } from './application.ts';

export interface ExporterOptions extends ApplicationOptions {
  /** Export filename, relative to basePath unless absolute. */
  output?: string;
}

/** Base class of the commands that write a list to a file. */
export abstract class Exporter<Result> extends Application<Result> {
  protected readonly pathToExport: string;

  constructor({ defaultOutput, output = defaultOutput, ...options }: ExporterOptions & { defaultOutput: string }) {
    super(options);
    this.pathToExport = isAbsolute(output) ? output : below({ directory: this.basePath, path: output });
  }

  protected export(lines: readonly string[]): void {
    writeFileSync(this.pathToExport, lines.map((line) => `${line}\n`).join(''));
  }
}
