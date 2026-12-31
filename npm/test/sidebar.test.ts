import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Sidebar } from '../src/index.ts';
import { fixture, PAGES, Wiki } from './helper.ts';

for (const [groupBy, name] of [['Owner', 'owned'], ['Category', 'categorised']] as const) {
  for (const language of ['English', 'Japanese'] as const) {
    describe(`${groupBy} in ${language}`, () => {
      const wiki = new Wiki(PAGES[groupBy][language]);

      test('the sidebar', () => {
        Sidebar.run({ basePath: wiki.basePath, groupBy, language, organisation: 'test-org' });

        assert.equal(wiki.read('_Sidebar.md'), fixture(`sidebar/${language.toLowerCase()}_${name}.md`));
      });
    });
  }
}
