import { SpreenWikiError } from './error.ts';
import type { ExporterOptions } from './exporter.ts';
import { Home } from './home.ts';
import { OptionParser, ParseError } from './option-parser.ts';
import { Sidebar } from './sidebar.ts';
import type { Streams } from './streams.ts';
import { isSystemError } from './system-error.ts';
import { UnknownWikiCountListExporter } from './unknown-wiki-count-list-exporter.ts';
import { UnknownWikiListExporterForLLM } from './unknown-wiki-list-exporter-for-llm.ts';
import { VERSION } from './version.ts';

const HELP = `Usage: wiki-organise <command> [options]

Commands:
  update        Regenerate Home.md and _Sidebar.md from the wiki tree
  count-report  Export a count report of the unknown-namespace wikis
  llm-export    Export the unknown-namespace wiki list for an LLM
  version       Print the version

Run \`wiki-organise <command> --help\` to list the command's options.
`;

/** Flags shared by every command, mapped to the options of the underlying classes. */
const COMMON_OPTIONS = {
  '--path PATH': ['basePath', 'Path to the wiki clone (default: current directory)'],
  '--group-by GROUP_BY': ['groupBy', 'Grouping criteria (default: Owner)'],
  '--language LANGUAGE': ['language', 'Language of the labels (default: English)'],
  '--org ORGANISATION': ['organisation', 'GitHub organisation/user hosting the wiki'],
  '--repo REPOSITORY': ['repository', 'GitHub repository whose wiki is organised'],
  '--wiki-url URL': ['wikiUrl', 'Wiki URL (overrides the one derived from --org/--repo)'],
  '--template-dir DIR': ['templateDir', 'Directory of <group_by>/<language>.md Home templates'],
  '--config FILE': ['configPath', 'Config file path (default: <path>/.spreen.yml)'],
} as const;

/**
 * Command line interface behind the `wiki-organise` executable:
 * `wiki-organise <update|count-report|llm-export> [options]`.
 */
export class CLI {
  readonly #argv: readonly string[];
  readonly #streams: Streams;
  readonly #options: ExporterOptions = {};
  readonly #commands: Record<string, () => void> = {
    'update': () => { this.#update(); },
    'count-report': () => { this.#countReport(); },
    'llm-export': () => { this.#llmExport(); },
  };

  /** Returns the exit status. */
  static start({ argv = process.argv.slice(2), streams = process }: {
    argv?: readonly string[]; streams?: Streams;
  } = {}): number {
    return new CLI({ argv, streams }).run();
  }

  constructor({ argv, streams = process }: { argv: readonly string[]; streams?: Streams }) {
    this.#argv = argv;
    this.#streams = streams;
  }

  run(): number {
    const [command, ...argv] = this.#argv;
    if (command !== undefined && Object.hasOwn(this.#commands, command)) return this.#execute(command, argv);

    switch (command) {
      case 'version': case '--version': case '-v':
        this.#print(VERSION);
        return 0;
      case undefined: case 'help': case '--help': case '-h':
        this.#streams.stdout.write(HELP);
        return command === undefined ? 1 : 0;
      default:
        this.#streams.stderr.write(`Unknown command: \`${command}\`\n${HELP}`);
        return 1;
    }
  }

  #execute(command: string, argv: readonly string[]): number {
    try {
      let action = this.#commands[command];
      const parser = this.#createParser(command).on({
        flag: '-h, --help',
        description: 'Print this help',
        handler: () => { action = () => { this.#streams.stdout.write(parser.toString()); }; },
      });
      parser.parse(argv);
      action?.();
      return 0;
    } catch (error) {
      if (error instanceof SpreenWikiError || error instanceof ParseError || isSystemError(error)) {
        this.#streams.stderr.write(`${error.message}\n`);
        return 1;
      }
      throw error;
    }
  }

  #update(): void {
    const wikiUrl = Home.run(this.#options);
    Sidebar.run(this.#options);
    this.#print('Updated Home.md and _Sidebar.md.');
    if (wikiUrl) this.#print(`Check them out at '${wikiUrl}' !!`);
  }

  #countReport(): void {
    const [countListByNamespace, pathToExport] = UnknownWikiCountListExporter.run(this.#options);
    this.#print(countListByNamespace.join('\n'));
    this.#print(`Exported the unknown wiki count report to '${pathToExport}'.`);
  }

  #llmExport(): void {
    const pathToExport = UnknownWikiListExporterForLLM.run(this.#options);
    this.#print(`Exported the unknown wiki list for LLM to '${pathToExport}'.`);
  }

  #print(text: string): void {
    this.#streams.stdout.write(`${text}\n`);
  }

  #createParser(command: string): OptionParser {
    const parser = new OptionParser(`Usage: wiki-organise ${command} [options]`);
    for (const [flag, [key, description]] of Object.entries(COMMON_OPTIONS)) {
      parser.on({
        flag,
        description,
        handler: (value) => { this.#options[key] = value; },
      });
    }
    parser.on({
      flag: '--exclude DIR1,DIR2',
      description: 'Directories to skip while scanning',
      handler: (value) => { this.#options.excludedDirs = value.split(','); },
    });
    if (command === 'update') {
      return parser.on({
        flag: '--overflow',
        description: 'Split Home into per-namespace pages under wikis-by-owner/',
        handler: () => { this.#options.homeOverflow = true; },
      });
    }
    return parser.on({
      flag: '--output FILENAME',
      description: 'Export filename (relative to --path unless absolute)',
      handler: (value) => { this.#options.output = value; },
    });
  }
}
