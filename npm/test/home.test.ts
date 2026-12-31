import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { describe, test } from 'node:test';
import { Home } from '../src/index.ts';
import { fixture, PAGES, Wiki } from './helper.ts';

for (const language of ['English', 'Japanese'] as const) {
  describe(`Home by owner in ${language}`, () => {
    const wiki = new Wiki(PAGES.Owner[language]);

    test('one page', () => {
      wiki.write({ 'wikis-by-owner/old.md': '' });
      Home.run({ basePath: wiki.basePath, language, organisation: 'test-org' });

      assert.ok(!existsSync(wiki.path('wikis-by-owner')));
      assert.equal(wiki.read('Home.md'), fixture(`home/${language.toLowerCase()}_owned_non_overflow.md`));
    });

    test('a page per namespace', () => {
      Home.run({ basePath: wiki.basePath, language, homeOverflow: true, organisation: 'test-org' });

      assert.equal(wiki.read('Home.md'), fixture(`home/${language.toLowerCase()}_owned_overflow.md`));
      assert.match(
        wiki.read('wikis-by-owner/@test-owner.md'),
        /^## \[@test-owner\]\(https:\/\/github\.com\/orgs\/test-org\/teams\/test-owner\)\n\n- \[\[Own.+\]\]\n$/,
      );
    });
  });

  describe(`Home by category in ${language}`, () => {
    const wiki = new Wiki(PAGES.Category[language]);

    test('one page', () => {
      Home.run({ basePath: wiki.basePath, groupBy: 'Category', language, organisation: 'test-org' });

      assert.equal(wiki.read('Home.md'), fixture(`home/${language.toLowerCase()}_categorised.md`));
    });
  });
}

describe('Home', () => {
  const wiki = new Wiki();

  test('the wiki URL is returned', () => {
    assert.equal(Home.run({ basePath: wiki.basePath, wikiUrl: 'https://example.com' }), 'https://example.com');
  });

  test('a missing template is an error', () => {
    assert.throws(() => Home.run({ basePath: wiki.basePath, templateDir: 'nowhere' }), /Missing Home template/);
  });
});
