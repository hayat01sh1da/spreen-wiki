import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CLI, VERSION } from '../src/index.ts';
import { PAGES, StringOutput, Wiki } from './helper.ts';

const wiki = new Wiki(PAGES.Owner.English);

function start(...argv: string[]): { status: number; out: string; err: string } {
  const [stdout, stderr] = [new StringOutput(), new StringOutput()];
  return { status: CLI.start({ argv, streams: { stdout, stderr } }), out: stdout.text, err: stderr.text };
}

test('update', () => {
  assert.deepEqual(start('update', '--path', wiki.basePath, '--org', 'me', '--repo', 'tool', '--overflow'), {
    status: 0,
    out: "Updated Home.md and _Sidebar.md.\nCheck them out at 'https://github.com/me/tool/wiki' !!\n",
    err: '',
  });
  assert.match(wiki.read('Home.md'), /^- \[\[@test-owner\]\]$/m);
  assert.match(wiki.read('_Sidebar.md'), /^- \[@test-owner\]/);
});

test('count-report', () => {
  const path = wiki.path('report.txt');

  assert.deepEqual(start('count-report', '--path', wiki.basePath, '--output', path, '--exclude', 'a,b'), {
    status: 0,
    out: 'Unknown Owner nor Necessity: 1\nUnowned but Necessary: 1\nUnowned: 2\n' +
      `Exported the unknown wiki count report to '${path}'.\n`,
    err: '',
  });
});

test('llm-export', () => {
  const path = wiki.path('unknown_wiki_list_for_llm.txt');

  assert.equal(
    start('llm-export', '--path', wiki.basePath).out, `Exported the unknown wiki list for LLM to '${path}'.\n`,
  );
});

test('the current directory as path', () => {
  const origin = process.cwd();
  process.chdir(wiki.basePath);
  try {
    assert.equal(start('update', '--path', '.').status, 0);
    assert.doesNotMatch(wiki.read('_Sidebar.md'), /\[\[(?:Home|_Sidebar)\]\]/);
    assert.match(start('llm-export', '--path', '.').out, / to '\.\/unknown_wiki_list_for_llm\.txt'\.\n$/);
  } finally {
    process.chdir(origin);
  }
});

test('invalid options', () => {
  assert.deepEqual(start('update', '--path', wiki.basePath, '--group-by', 'Team'), {
    status: 1, out: '', err: 'Invalid group_by: `Team`\n',
  });
  assert.match(start('update', '--output', 'a').err, /invalid option: --output/);
});

test('a missing directory', () => {
  const { status, err } = start('update', '--path', wiki.path('nowhere'));

  assert.equal(status, 1);
  assert.match(err, /^ENOENT: .*\n$/);
});

test('an unknown command', () => {
  for (const command of ['nope', 'constructor']) {
    const { status, err } = start(command);

    assert.equal(status, 1);
    assert.ok(err.startsWith(`Unknown command: \`${command}\`\nUsage: wiki-organise <command> [options]\n`));
  }
});

test('the version', () => {
  for (const flag of ['version', '--version', '-v']) {
    assert.deepEqual(start(flag), { status: 0, out: `${VERSION}\n`, err: '' });
  }
});

test('the help', () => {
  assert.match(start('--help').out, /^Usage: wiki-organise <command> \[options\]/);
  assert.equal(start('help').status, 0);
  assert.equal(start().status, 1);
  assert.match(start('update', '--help').out, /^Usage: wiki-organise update \[options\]\n[^]*--overflow/);
});
