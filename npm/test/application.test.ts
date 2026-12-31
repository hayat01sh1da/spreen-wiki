import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Application, SpreenWikiError } from '../src/index.ts';
import type { ApplicationOptions } from '../src/index.ts';
import { Wiki } from './helper.ts';

const FRENCH = 'labels: {Owner: {languages: {French: {no_declaration: Sans propriétaire}}}}\n';

/** Shows how the pages are grouped. */
class Groups extends Application<[string, string[]][]> {
  override run(): [string, string[]][] {
    return [...this.ownedWikiMaps, ...this.plainWikiMaps];
  }
}

const wiki = new Wiki();

function group(options: ApplicationOptions = {}): [string, string[]][] {
  return Groups.run({ basePath: wiki.basePath, ...options });
}

test('unknown options are refused', () => {
  const failures: [ApplicationOptions, string][] = [
    [{ groupBy: 'Group' }, 'Invalid group_by: `Group`'],
    [{ language: 'Spanish' }, 'Invalid language: `Spanish`'],
    [{ homeOverflow: 'foo' }, 'Invalid home_overflow: `foo` must be boolean'],
  ];
  for (const [options, message] of failures) {
    assert.throws(() => group(options), (error) => {
      assert.ok(error instanceof SpreenWikiError);
      assert.equal(error.message, message);
      return true;
    });
  }
});

test('a language of the config file is accepted', () => {
  wiki.write({ '.spreen.yml': FRENCH, 'Page.md': '' });

  assert.deepEqual(group({ language: 'French', homeOverflow: 'false' }), [['Sans propriétaire', ['Page.md']]]);
});

test('owners come first and undeclared pages last', () => {
  wiki.write({
    'a.md': 'text', 'b.md': 'Owner: Zoo\r\nText', 'sub/c.md': 'owner:@b', 'd.md': 'Owner: @a', 'sub/e.md': 'Owner: Zoo',
  });

  assert.deepEqual(group(), [['@a', ['d.md']], ['@b', ['c.md']], ['Zoo', ['b.md', 'e.md']], ['Unowned', ['a.md']]]);
});

test('generated and excluded pages are left out', () => {
  wiki.write({ 'Home.md': '', '_Sidebar.md': '', 'wikis-by-owner/a.md': '', 'old/b.md': '', 'older/c.md': '' });

  assert.deepEqual(group(), [['Unowned', ['b.md', 'c.md']]]);
  assert.deepEqual(group({ excludedDirs: ['old', 'wikis-by-owner/'] }), [['Unowned', ['c.md']]]);
});
