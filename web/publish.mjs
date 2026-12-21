// Builds the website and pushes it to the gh-pages branch (GitHub Pages serves that branch).
// Usage: node web/publish.mjs   (run from the repo root, with push access to origin)
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const root = process.cwd();
run('node web/build.mjs', root);
const remote = execSync('git remote get-url origin', { cwd: root }).toString().trim();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'skillgate-site-'));
fs.cpSync(path.join(root, 'web', 'dist'), tmp, { recursive: true });
run('git init -q -b gh-pages', tmp);
run('git add -A', tmp);
run('git -c user.name="SkillGate" -c user.email="skillgate@users.noreply.github.com" commit -q -m "Publish website"', tmp);
run(`git push -q -f "${remote}" gh-pages`, tmp);
fs.rmSync(tmp, { recursive: true, force: true });
console.log('Published to the gh-pages branch.');
