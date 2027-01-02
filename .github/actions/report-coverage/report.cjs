// Reports the test coverage in the job summary and in one comment per test suite on the pull request.
const { readFileSync } = require('node:fs')
const { dirname, isAbsolute, relative } = require('node:path')

// GitHub rejects comments with more than 65536 characters.
const MAX_LENGTH = 60000

// Each parser returns the total and the files as { name, lines: [covered, total], branches: [covered, total] }.
function parseSimpleCov({ total, coverage }) {
  return {
    total: {
      lines: [total.lines.covered, total.lines.total],
      branches: [total.branches?.covered ?? 0, total.branches?.total ?? 0],
    },
    files: Object.entries(coverage).map(([name, file]) => ({
      name: name.replace(/^\//, ''),
      lines: [file.covered_lines, file.total_lines],
      branches: [file.covered_branches ?? 0, file.total_branches ?? 0],
    })),
  }
}

function parseCoveragePy({ totals, files }) {
  const parse = (summary) => ({
    lines: [summary.covered_lines, summary.num_statements],
    branches: [summary.covered_branches ?? 0, summary.num_branches ?? 0],
  })
  return {
    total: parse(totals),
    files: Object.entries(files).map(([name, { summary }]) => ({ name, ...parse(summary) })),
  }
}

// Jest and Vitest share the format of Istanbul (`json-summary`), which has absolute paths.
function parseIstanbul({ total, ...files }, root) {
  const parse = ({ lines, branches }) => ({
    lines: [lines.covered, lines.total],
    branches: [branches.covered, branches.total],
  })
  return {
    total: parse(total),
    files: Object.entries(files).map(([name, file]) => ({
      name: isAbsolute(name) ? relative(root, name) : name,
      ...parse(file),
    })),
  }
}

function parse(json, root) {
  if (json.meta?.simplecov_version) return parseSimpleCov(json)
  if (json.totals) return parseCoveragePy(json)
  if (json.total) return parseIstanbul(json, root)
  throw new Error('The report is from neither SimpleCov, Coverage.py, Jest nor Vitest')
}

const ratio = ([covered, total]) => (total === 0 ? 1 : covered / total)

// Rounds down, so that only complete coverage reads 100%.
function format([covered, total]) {
  if (total === 0) return '-'
  return `${(Math.floor((covered / total) * 10000) / 100).toFixed(2)}% (${covered}/${total})`
}

function render({ title, total, files, commit }) {
  const head = [
    `## Test Coverage: ${title}`,
    '',
    '|Lines |Branches |',
    '|-:|-:|',
    `|${format(total.lines)} |${format(total.branches)} |`,
    '',
    `Measured at ${commit}.`,
    '',
    '<details>',
    `<summary>Files (${files.length}), lowest coverage first</summary>`,
    '',
    '|File |Lines |Branches |',
    '|:-|-:|-:|',
  ].join('\n')
  const rows = [...files]
    .sort((a, b) => ratio(a.lines) - ratio(b.lines) || ratio(a.branches) - ratio(b.branches)
      || a.name.localeCompare(b.name))
    .map(({ name, lines, branches }) => (
      `|\`${name.replaceAll('|', '\\|')}\` |${format(lines)} |${format(branches)} |`
    ))

  let table = ''
  let shown = 0
  while (shown < rows.length && head.length + table.length + rows[shown].length < MAX_LENGTH) {
    table += `\n${rows[shown]}`
    shown += 1
  }
  const rest = shown < rows.length ? `\n\n${rows.length - shown} more files are not listed.` : ''
  return `${head}${table}${rest}\n\n</details>\n`
}

async function comment({ github, context, core, title, body }) {
  const marker = `<!-- report-coverage: ${title} -->`
  const issue = { ...context.repo, issue_number: context.payload.pull_request.number }
  try {
    const comments = await github.paginate(github.rest.issues.listComments, { ...issue, per_page: 100 })
    const previous = comments.find((item) => item.user?.type === 'Bot' && item.body?.startsWith(marker))
    if (previous) {
      await github.rest.issues.updateComment({
        ...context.repo, comment_id: previous.id, body: `${marker}\n${body}`,
      })
    } else {
      await github.rest.issues.createComment({ ...issue, body: `${marker}\n${body}` })
    }
  } catch (error) {
    // Pull requests from forks get a read-only token; the job summary has the report all the same.
    if (error.status !== 403) throw error
    core.warning(`The token may not comment on this pull request: ${error.message}`)
  }
}

async function run({ github, context, core, title, report }) {
  const { total, files } = parse(JSON.parse(readFileSync(report, 'utf8')), dirname(dirname(report)))
  const pullRequest = context.payload.pull_request
  const body = render({ title, total, files, commit: pullRequest?.head.sha ?? context.sha })

  await core.summary.addRaw(body).write()
  if (pullRequest) await comment({ github, context, core, title, body })
}

module.exports = { run }
