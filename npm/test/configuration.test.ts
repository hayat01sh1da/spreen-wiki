import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { Configuration, SpreenWikiError } from '../src/index.ts';
import type { ConfigurationOptions } from '../src/index.ts';
import { Wiki } from './helper.ts';

const CUSTOM_CONFIG = `organisation: config-org
repository: config-repo
exclude:
  - archived
labels:
  Owner:
    languages:
      French:
        no_declaration: Sans propriétaire
        unknown_namespaces:
          - Sans propriétaire
        llm_target_namespace: Sans propriétaire
`;

const wiki = new Wiki();

function configure(options: ConfigurationOptions = {}): Configuration {
  return new Configuration({ basePath: wiki.basePath, ...options });
}

test('the default criteria and languages', () => {
  assert.deepEqual(configure().groupBys, ['Owner', 'Category']);
  assert.deepEqual(configure().languages('Owner'), ['English', 'Japanese']);
});

test('the default labels', () => {
  const configuration = configure();

  assert.equal(configuration.noDeclaration({ groupBy: 'Owner', language: 'English' }), 'Unowned');
  assert.equal(configuration.noDeclaration({ groupBy: 'Category', language: 'Japanese' }), 'Category記載なし');
  assert.equal(
    configuration.llmTargetNamespace({ groupBy: 'Owner', language: 'English' }), 'Unknown Owner nor Necessity',
  );
  assert.deepEqual(configuration.unknownNamespaces({ groupBy: 'Owner', language: 'English' }), [
    'Unknown Owner nor Necessity', 'Unowned but Necessary', 'Unowned',
  ]);
});

test('the default excluded directories', () => {
  assert.deepEqual(configure().excludedDirs, ['spreen-wiki', 'wikis-by-owner']);
});

test('without an organisation there are no URLs', () => {
  const { wikiUrl, ownerBaseUrl } = configure();

  assert.deepEqual([wikiUrl, ownerBaseUrl], [undefined, undefined]);
});

test('the organisation and the repository give the URLs', () => {
  const { wikiUrl, ownerBaseUrl } = configure({ organisation: 'test-org', repository: 'test-repo' });

  assert.equal(wikiUrl, 'https://github.com/test-org/test-repo/wiki');
  assert.equal(ownerBaseUrl, 'https://github.com/orgs/test-org/teams/');
});

test('the environment can name the organisation', () => {
  process.env.ORGANISATION_NAME = 'env-org';

  assert.equal(configure().organisation, 'env-org');
});

test('explicit URLs win over derived ones', () => {
  const urls = { wikiUrl: 'https://example.com/wiki', ownerBaseUrl: 'https://example.com/teams/' };
  const { wikiUrl, ownerBaseUrl } = configure({ organisation: 'test-org', repository: 'test-repo', ...urls });

  assert.deepEqual({ wikiUrl, ownerBaseUrl }, urls);
});

test('empty values are treated as absent', () => {
  const { organisation, wikiUrl } = configure({ organisation: '', repository: '' });

  assert.deepEqual([organisation, wikiUrl], [undefined, undefined]);
});

test('the default templates ship with the library', () => {
  assert.ok(existsSync(configure().pathToTemplate({ groupBy: 'Owner', language: 'English' })));
  assert.ok(existsSync(configure().pathToTemplate({ groupBy: 'Category', language: 'Japanese' })));
});

test('the config file overrides values', () => {
  wiki.write({ '.spreen.yml': CUSTOM_CONFIG });
  const { organisation, wikiUrl, excludedDirs } = configure();

  assert.equal(organisation, 'config-org');
  assert.equal(wikiUrl, 'https://github.com/config-org/config-repo/wiki');
  assert.deepEqual(excludedDirs, ['archived']);
});

test('the config file extends the languages', () => {
  wiki.write({ '.spreen.yml': CUSTOM_CONFIG });
  const configuration = configure();

  assert.deepEqual(configuration.languages('Owner'), ['English', 'Japanese', 'French']);
  assert.equal(configuration.noDeclaration({ groupBy: 'Owner', language: 'French' }), 'Sans propriétaire');
  assert.deepEqual(configuration.languages('Category'), ['English', 'Japanese']);
});

test('explicit options win over the config file', () => {
  wiki.write({ '.spreen.yml': CUSTOM_CONFIG });

  assert.equal(configure({ organisation: 'cli-org' }).organisation, 'cli-org');
});

test('an empty config file changes nothing and a broken one is an error', () => {
  wiki.write({ '.spreen.yml': '', 'broken.yml': 'a: [' });

  assert.deepEqual(configure().groupBys, ['Owner', 'Category']);
  assert.throws(() => configure({ configPath: wiki.path('broken.yml') }), SpreenWikiError);
});
