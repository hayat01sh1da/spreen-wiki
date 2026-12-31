import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OptionParser, ParseError } from '../src/option-parser.ts';

function parse(...argv: string[]): { rest: string[]; seen: string[] } {
  const seen: string[] = [];
  const parser = new OptionParser('Usage: tool [options]')
    .on('--mode MODE', 'Mode', (value) => seen.push(`mode ${value}`), ['d', 'e'])
    .on('--name NAME', 'Name', (value) => seen.push(`name ${value}`))
    .on('--yes', 'Yes', () => seen.push('yes'))
    .on('-h, --help', 'Help', () => seen.push('help'));
  return { rest: parser.parse(argv), seen };
}

test('flags and arguments mix in any order', () => {
  assert.deepEqual(parse('a', '--mode', 'e', 'b', '--name=x=y', '--yes', '-h'), {
    rest: ['a', 'b'], seen: ['mode e', 'name x=y', 'yes', 'help'],
  });
});

test('flags can be abbreviated as long as they are unique', () => {
  assert.deepEqual(parse('--mo', 'd').seen, ['mode d']);
  assert.throws(() => parse('--nope'), ParseError);
});

test('arguments after two dashes are no flags', () => {
  assert.deepEqual(parse('--', '--yes'), { rest: ['--yes'], seen: [] });
});

test('unknown flags and values are errors', () => {
  assert.throws(() => parse('--mode', 'a'), { message: 'invalid argument: --mode a' });
  assert.throws(() => parse('--mode'), { message: 'missing argument: --mode' });
  assert.throws(() => parse('-x'), { message: 'invalid option: -x' });
  assert.throws(() => parse('--yes=1'), { message: 'needless argument: --yes=1' });
});
