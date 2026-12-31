import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UnknownWikiListExporterForLLM } from '../src/index.ts';
import { PAGES, Wiki } from './helper.ts';

const LISTS = {
  Owner: {
    English: 'Unknown Owner nor Necessity Wiki.md\n',
    Japanese: 'Ownerチーム・要or不要が不明なページ.md\n',
  },
  Category: {
    English: 'Uncategorised Wiki 1.md\nUncategorised Wiki 2.md\n',
    Japanese: 'Category記載なしページ1.md\nCategory記載なしページ2.md\n',
  },
};

const wiki = new Wiki();

for (const groupBy of ['Owner', 'Category'] as const) {
  for (const language of ['English', 'Japanese'] as const) {
    test(`${groupBy} in ${language}`, () => {
      wiki.write(PAGES[groupBy][language]);
      const pathToExport = UnknownWikiListExporterForLLM.run({ basePath: wiki.basePath, groupBy, language });

      assert.equal(pathToExport, wiki.path('unknown_wiki_list_for_llm.txt'));
      assert.equal(wiki.read('unknown_wiki_list_for_llm.txt'), LISTS[groupBy][language]);
    });
  }
}
