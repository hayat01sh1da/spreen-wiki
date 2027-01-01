import { type Dirent, lstatSync, readdirSync, statSync } from 'node:fs';

/**
 * The paths below a directory that match a pattern, at any depth, as `Dir.glob`
 * finds them in the gem: hidden files need a pattern with a leading dot, and
 * the search does not enter hidden directories or links. The directory itself is
 * taken literally.
 */
export function glob({ dirname, pattern }: { dirname: string; pattern: string }): string[] {
  const root = dirname.endsWith('/') ? dirname : `${dirname}/`;
  return search(root, braces(pattern).map((each) => ['**', ...each.split('/').filter(Boolean)]));
}

/** Walks the tree the way the gem does: a directory first, then what is in it. */
function search(folder: string, patterns: readonly string[][]): string[] {
  const open = patterns.flatMap(expand);
  const heads = open.map(([segment = '']) => translate(segment));
  const found = entries(folder).flatMap((entry) => {
    const path = `${folder}${entry.name}`;
    const isEntered = entry.isDirectory() && !entry.name.startsWith('.');
    const matching = open.filter(([segment], index) => segment !== '**' && heads[index]?.test(entry.name));
    const below = [
      ...open.filter(([segment]) => segment === '**' && isEntered),
      ...matching.filter(({ length }) => length > 1).map((segments) => segments.slice(1)),
    ];
    return [
      ...(matching.some(({ length }) => length === 1) ? [path] : []),
      ...(below.length > 0 && isFolder(path) ? search(`${path}/`, below) : []),
    ];
  });
  return [...found, ...open.flatMap(([segment = '', ...rest]) => {
    if (segment !== '.' && segment !== '..') return [];

    return rest.length > 0 ? search(`${folder}${segment}/`, [rest]) : [`${folder}${segment}`];
  })];
}

/** `**` stands for any number of directories, so also for none. */
function expand(segments: string[]): string[][] {
  if (segments.length === 0) return [];

  return segments[0] === '**' ? [segments, ...expand(segments.slice(1))] : [segments];
}

function entries(folder: string): Dirent[] {
  try {
    return readdirSync(folder, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  } catch {
    return [];
  }
}

function isFolder(path: string): boolean {
  return lstatSync(path).isDirectory() || (statSync(path, { throwIfNoEntry: false })?.isDirectory() ?? false);
}

/** Spells out `{a,b}`, nested ones included. */
function braces(pattern: string): string[] {
  let depth = 0;
  let start = -1;
  const commas: number[] = [];
  for (let index = 0; index < pattern.length; index += 1) {
    const char = pattern[index];
    if (char === '\\') index += 1;
    else if (char === '{' && depth++ === 0) start = index;
    else if (char === ',' && depth === 1) commas.push(index);
    else if (char === '}' && depth > 0 && --depth === 0) {
      const edges = [start, ...commas, index];
      return edges.slice(1).flatMap((edge, position) => braces(
        pattern.slice(0, start) + pattern.slice((edges[position] ?? 0) + 1, edge) + pattern.slice(index + 1),
      ));
    }
  }
  return [pattern];
}

/** One path segment as a regular expression. */
function translate(segment: string): RegExp {
  let source = segment.startsWith('.') || segment.startsWith('\\.') ? '' : '(?!\\.)';
  for (let index = 0; index < segment.length; index += 1) {
    const char = segment[index] ?? '';
    const set = char === '[' ? /^\[([!^]?)((?:\\.|[^\\\]])+)\]/s.exec(segment.slice(index)) : null;
    if (set) {
      source += `[${set[1] ? '^' : ''}${(set[2] ?? '').replace(/\\(.)/gs, '$1').replace(/[\\\][^]/g, '\\$&')}]`;
      index += set[0].length - 1;
    } else if (char === '*') source += source.endsWith('.*') ? '' : '.*';
    else if (char === '?') source += '.';
    else {
      if (char === '\\') index += 1;
      source += (char === '\\' ? segment[index] ?? '\\\\' : char).replace(/[$()*+.?[\\\]^{|}/-]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`, 'su');
}
