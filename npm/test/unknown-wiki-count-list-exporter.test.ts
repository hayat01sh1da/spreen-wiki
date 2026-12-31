import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UnknownWikiCountListExporter } from '../src/index.ts';
import { PAGES, Wiki } from './helper.ts';
import type { Pages } from './helper.ts';

const OUTPUT = 'unknown_wiki_count_list_by_namespace.txt';

const wiki = new Wiki();

function count(groupBy: string, language: string, pages: Pages): string {
  wiki.write(pages);
  UnknownWikiCountListExporter.run({ basePath: wiki.basePath, groupBy, language });
  return wiki.read(OUTPUT);
}

function without(pages: Pages, ...names: string[]): Pages {
  return Object.fromEntries(Object.entries(pages).filter(([name]) => !names.includes(name)));
}

test('owners in English', () => {
  assert.equal(
    count('Owner', 'English', PAGES.Owner.English),
    'Unknown Owner nor Necessity: 1\nUnowned but Necessary: 1\nUnowned: 2\n',
  );
});

test('owners in Japanese', () => {
  assert.equal(
    count('Owner', 'Japanese', PAGES.Owner.Japanese),
    'Ownerチームが不明だが必要なページ群: 1\nOwnerチーム・要or不要が不明なページ群: 1\nOwner記名なし: 2\n',
  );
});

test('a namespace without pages counts zero', () => {
  const pages = without(PAGES.Owner.English, 'Unknown Owner nor Necessity Wiki.md');

  assert.equal(
    count('Owner', 'English', pages), 'Unknown Owner nor Necessity: 0\nUnowned but Necessary: 1\nUnowned: 2\n',
  );
});

test('no undeclared pages', () => {
  const pages = without(PAGES.Owner.Japanese, 'Owner記名なしページ1.md', 'Owner記名なしページ2.md');

  assert.equal(
    count('Owner', 'Japanese', pages),
    'Ownerチームが不明だが必要なページ群: 1\nOwnerチーム・要or不要が不明なページ群: 1\nOwner記名なし: 0\n',
  );
});

test('categories', () => {
  assert.equal(count('Category', 'English', PAGES.Category.English), 'Uncategorised: 2\n');
});

test('an owner is no category', () => {
  assert.equal(count('Category', 'Japanese', PAGES.Owner.Japanese), 'Category記載なし: 5\n');
});

test('the filename can be chosen', () => {
  const [, pathToExport] = UnknownWikiCountListExporter.run({ basePath: wiki.basePath, output: 'custom_report.txt' });

  assert.equal(pathToExport, wiki.path('custom_report.txt'));
  assert.match(wiki.read('custom_report.txt'), /^Unowned: 0$/m);
});
