import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach } from 'node:test';

export type Pages = Record<string, string>;

export const PAGES = {
  Owner: {
    English: {
      'Owned Wiki.md': 'Owner: @test-owner',
      'Unowned but Necessary Wiki.md': 'Owner: Unowned but Necessary',
      'Unknown Owner nor Necessity Wiki.md': 'Owner: Unknown Owner nor Necessity',
      'Unowned Wiki 1.md': '',
      'Unowned Wiki 2.md': 'This is a sample Wiki',
    },
    Japanese: {
      'Owner記名ありページ.md': 'Owner: @test-owner',
      'Ownerチームが不明だが必要なページ.md': 'Owner: Ownerチームが不明だが必要なページ群',
      'Ownerチーム・要or不要が不明なページ.md': 'Owner: Ownerチーム・要or不要が不明なページ群',
      'Owner記名なしページ1.md': '',
      'Owner記名なしページ2.md': 'サンプル Wiki',
    },
  },
  Category: {
    English: {
      'Categorised Wiki.md': 'Category: test-category',
      'Uncategorised Wiki 1.md': '',
      'Uncategorised Wiki 2.md': 'This is a sample Wiki',
    },
    Japanese: {
      'Category記載ありページ.md': 'Category: test-category',
      'Category記載なしページ1.md': '',
      'Category記載なしページ2.md': 'サンプル Wiki',
    },
  },
} satisfies Record<string, Record<string, Pages>>;

/** Collects what is written to it. */
export class StringOutput {
  text = '';

  write(text: string): void {
    this.text += text;
  }
}

/** A temporary wiki for each test. */
export class Wiki {
  basePath = '';

  constructor(pages: Pages = {}) {
    beforeEach(() => {
      Reflect.deleteProperty(process.env, 'ORGANISATION_NAME');
      this.basePath = mkdtempSync(join(tmpdir(), 'spreen-wiki-'));
      this.write(pages);
    });
    afterEach(() => { rmSync(this.basePath, { recursive: true, force: true }); });
  }

  path(name: string): string {
    return join(this.basePath, name);
  }

  read(name: string): string {
    return readFileSync(this.path(name), 'utf8');
  }

  write(pages: Pages): void {
    for (const [name, content] of Object.entries(pages)) {
      mkdirSync(dirname(this.path(name)), { recursive: true });
      writeFileSync(this.path(name), content);
    }
  }
}

export function fixture(path: string): string {
  return readFileSync(new URL(`./fixtures/${path}`, import.meta.url), 'utf8');
}
