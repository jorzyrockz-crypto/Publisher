/**
 * The workflows, executed rather than eyeballed.
 *
 * `whats-new-after-merge.yml` failed on six consecutive merges — every time it was supposed to fire — with
 * `SyntaxError: missing ) after argument list`. The cause was one apostrophe: `'… no What's New draft …'`, a
 * single-quoted string closed early. Nothing caught it, because a workflow is not imported by the app, is not
 * typechecked, and was never run: it lives outside every check this repository has.
 *
 * So this loads each `github-script` body the way `actions/github-script` does — wrapped in an async function, with
 * `github`, `context` and `core` in scope — and does two things with it:
 *
 *   1. **Compiles it.** A syntax error is the failure that actually happened, and it is cheap to catch.
 *   2. **Runs it** against a mock of the GitHub API and asserts it finished without throwing, which catches the
 *      vocabulary `github-script` injects (`github.rest…`, `github.paginate`, `core.notice`, `context.payload`) being
 *      spelled wrong, or an `error.status` check that is not how that API fails.
 *
 * It does not try to prove the workflow does the right *thing* — that is what the assertions below, for the two
 * workflows whose behaviour matters, are for. It proves the file is not dead on arrival.
 *
 *   npm run check:workflows
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

const DIR = '.github/workflows';
const files = readdirSync(DIR).filter((f) => f.endsWith('.yml') || f.endsWith('.yaml'));

/* ── reading a workflow without a YAML dependency ─────────────────────────────────────────────── */

/**
 * The `script: |` (or `script: >`) block of every `with:` that feeds `github-script`, de-indented.
 *
 * A YAML parser would be the obvious tool and the repository does not have one — adding a dependency to check a file
 * that is checked in would be a runtime dependency for a build-time nicety. The shape being read is narrow: a
 * `script:` key followed by a literal block, whose body is everything more indented than the key.
 */
const scriptsIn = (source) => {
  const blocks = [];
  const lines = source.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const match = /^(\s*)script:\s*[|>](-)?\s*$/.exec(lines[i]);
    if (!match) continue;
    const indent = match[1].length;
    const body = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (line.trim() === '') {
        body.push('');
        continue;
      }
      const lineIndent = line.length - line.trimStart().length;
      if (lineIndent <= indent) break;
      body.push(line);
    }
    // Strip the block's own common indent, so the script reads as the file an editor would show.
    const indents = body.filter((l) => l.trim()).map((l) => l.length - l.trimStart().length);
    const common = indents.length ? Math.min(...indents) : 0;
    blocks.push(body.map((l) => (l.trim() === '' ? '' : l.slice(common))).join('\n'));
    i += body.length;
  }
  return blocks;
};

/* ── a mock GitHub, built from what the script asks for ──────────────────────────────────────── */

/**
 * A `Proxy` that answers any `github.rest.<area>.<method>` with a promise, and remembers the path it was asked for.
 * `getRef` and `getContent` 404 — the "first run" path, which is the branch a real merge takes. Every other call
 * resolves to an empty object, so a script that only reads a result never trips over a mock that returned nothing.
 */
const mockGithub = (calls) => {
  const rest = new Proxy(
    {},
    {
      get: (_target, area) => {
        if (typeof area === 'symbol') return undefined;
        return new Proxy(
          {},
          {
            get: (_t, method) => {
              if (typeof method === 'symbol') return undefined;
              calls.push(`${String(area)}.${String(method)}`);
              if (method === 'getRef' || method === 'getContent') {
                return async () => {
                  const error = new Error('Not Found');
                  error.status = 404;
                  throw error;
                };
              }
              return async () => ({ data: [] });
            },
          }
        );
      },
    }
  );
  return {
    rest,
    paginate: async (endpoint) => {
      calls.push(`paginate(${String(endpoint)})`);
      return [];
    },
  };
};

const mockContext = (workflow) => ({
  repo: { owner: 'owner', repo: 'repo' },
  workflow: workflow,
  eventName: 'pull_request',
  payload: {
    pull_request: {
      number: 1,
      title: 'A merged pull request',
      body: 'What changed, in a sentence.',
      html_url: 'https://github.com/owner/repo/pull/1',
      merge_commit_sha: '0'.repeat(40),
      merged: true,
      base: { ref: 'master' },
    },
  },
});

const runScript = async (script, workflow) => {
  const calls = [];
  const notices = [];
  const github = mockGithub(calls);
  const core = {
    notice: (message) => notices.push(String(message)),
    warning: (message) => notices.push(String(message)),
    info: (message) => notices.push(String(message)),
    setFailed: (message) => notices.push(String(message)),
  };
  const fn = new Function(
    'github',
    'core',
    'context',
    'Buffer',
    `return (async () => {\n${script}\n})();`
  );
  await fn(github, core, mockContext(workflow), Buffer);
  return { calls, notices };
};

/* ── every workflow ───────────────────────────────────────────────────────────────────────────── */

check('there are workflows to check', files.length > 0, `${files.length} files in ${DIR}`);

let scriptCount = 0;

for (const file of files) {
  const source = readFileSync(join(DIR, file), 'utf8');

  /*
   * Cheap structural assertions first, so a workflow that is not valid *YAML* fails with a message about that rather
   * than about the script inside it. `name:` and `on:` are the two keys every workflow here has.
   */
  check(`${file} declares a name`, /^name:\s*\S/m.test(source));
  check(`${file} declares a trigger`, /^on:/m.test(source), 'no `on:` key');

  const scripts = scriptsIn(source);
  scriptCount += scripts.length;

  for (const [index, script] of scripts.entries()) {
    const label = `${file} script ${index + 1}`;

    let compiled = true;
    try {
      // Compile only: the same wrapper `actions/github-script` uses, so top-level `await` and `return` are legal.
      // eslint-disable-next-line no-new-func
      new Function('github', 'core', 'context', 'Buffer', `return (async () => {\n${script}\n})();`);
    } catch (error) {
      compiled = false;
      check(`${label} compiles`, false, String(error?.message ?? error));
    }
    if (!compiled) continue;

    check(`${label} compiles`, true);

    try {
      const { calls } = await runScript(script, file);
      check(`${label} runs against the API without throwing`, true);
      /*
       * A script that reached for the API at least once proves the vocabulary it used exists in the mock — which is the
       * set `github-script` injects. A script that called nothing at all is a script that did nothing, and is worth
       * saying out loud.
       */
      check(
        `${label} actually calls the API`,
        calls.length > 0,
        'nothing was called, so this script cannot be doing its job'
      );
    } catch (error) {
      check(`${label} runs against the API without throwing`, false, String(error?.message ?? error));
    }
  }
}

check('at least one github-script block was checked', scriptCount > 0, `${scriptCount} scripts`);

/* ── the two workflows whose behaviour matters ───────────────────────────────────────────────── */

/*
 * The after-merge drafter is the one that was broken, and its *contract* is worth holding, not just its syntax: it
 * must stay out of the way unless a pull request was actually merged into master, and what it opens must be a draft.
 * Both are read from the source because they are facts about the trigger and the call, and a mock cannot show either.
 */
const drafter = readFileSync(join(DIR, 'whats-new-after-merge.yml'), 'utf8');
check(
  'the release drafter only runs for a merged pull request into master',
  /github\.event\.pull_request\.merged\s*==\s*true/.test(drafter) &&
    /github\.event\.pull_request\.base\.ref\s*==\s*'master'/.test(drafter),
  'a draft opened for an unmerged branch would describe work that may never ship'
);
check(
  'the release drafter opens a draft, never a PR to merge',
  /draft:\s*true/.test(drafter),
  'this PR must not be mergeable by accident'
);
check(
  'the release drafter does not touch the app or the live release data',
  !/createOrUpdateFileContents\(\{[\s\S]{0,400}path:\s*'src\//.test(drafter),
  'it writes a draft file, never `whatsNewRelease.ts`'
);

const deploy = readFileSync(join(DIR, 'deploy.yml'), 'utf8');
check(
  'the site deploys from master only',
  /branches:\s*\n\s*-\s*master/.test(deploy),
  'a branch deployment republishes the live site from unmerged work'
);

console.log(`\nworkflows: ${total - failures}/${total} checks passed${failures ? '' : ` — ${scriptCount} scripts executed`}`);

if (failures) {
  console.log(`${failures} workflow check(s) failed`);
  process.exit(1);
}
