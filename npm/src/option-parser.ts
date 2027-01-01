/** A flag the command does not know, or a value it does not accept. */
export class ParseError extends Error {}

type Handler = (value: string) => void;

interface Option {
  names: string[];
  argument: string;
  values: readonly string[];
  description: string;
  handler: Handler;
}

/** Reads flags the way the gem does: in any order, as `--flag VALUE` or `--flag=VALUE`, and abbreviated. */
export class OptionParser {
  readonly #banner: string;
  readonly #options: Option[] = [];

  constructor(banner: string) {
    this.#banner = banner;
  }

  /** Declares a flag such as `--mode MODE` or `-h, --help`. A flag with `values` accepts only those. */
  on({ flag, description, handler, values = [] }: {
    flag: string; description: string; handler: Handler; values?: readonly string[];
  }): this {
    const [names = '', argument = ''] = flag.split(/ (?=[A-Z])/);
    this.#options.push({ names: names.split(', '), argument, values, description, handler });
    return this;
  }

  /** Calls the handlers and returns the arguments that are not flags. */
  parse(argv: readonly string[]): string[] {
    const rest: string[] = [];
    const left = [...argv];
    for (let argument = left.shift(); argument !== undefined; argument = left.shift()) {
      if (argument === '--') return [...rest, ...left];
      if (argument.startsWith('-') && argument !== '-') this.#accept(argument, left);
      else rest.push(argument);
    }
    return rest;
  }

  toString(): string {
    const lines = this.#options.map(({ names, argument, description }) => {
      const long = names.length === 1 && names[0]?.startsWith('--') ? `    ${names[0]}` : names.join(', ');
      const flag = [long, argument].filter(Boolean).join(' ');
      const gap = flag.length > 32 ? `\n${' '.repeat(37)}` : ' '.repeat(33 - flag.length);
      return `    ${flag}${gap}${description}`;
    });
    return `${[this.#banner, ...lines].join('\n')}\n`;
  }

  #accept(argument: string, left: string[]): void {
    const [name = '', ...parts] = argument.split('=');
    const option = this.#find(name);
    if (!option) throw new ParseError(`invalid option: ${argument}`);
    if (!option.argument) {
      if (parts.length > 0) throw new ParseError(`needless argument: ${argument}`);
      option.handler('');
      return;
    }
    const value = parts.length > 0 ? parts.join('=') : left.shift();
    if (value === undefined) throw new ParseError(`missing argument: ${argument}`);
    if (option.values.length > 0 && !option.values.includes(value)) {
      throw new ParseError(`invalid argument: ${name} ${value}`);
    }
    option.handler(value);
  }

  #find(name: string): Option | undefined {
    const exact = this.#options.find(({ names }) => names.includes(name));
    if (exact ?? !name.startsWith('--')) return exact;
    const near = this.#options.filter(({ names }) => names.some((each) => each.startsWith(name)));
    if (near.length > 1) throw new ParseError(`ambiguous option: ${name}`);
    return near[0];
  }
}
