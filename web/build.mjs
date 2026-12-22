// Builds the SkillGate website into web/dist/ from the extension's own files.
// Usage: node web/build.mjs   (run from the repo root)
// Keep the output out of the repo root under any name starting with "_": Chrome refuses to load an extension folder that has one.
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const out = path.join(root, 'web', 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'icons'), { recursive: true });

// Shared with the extension. Extension-only files (manifest, content script, popup, offscreen page) are left out.
const shared = ['background.js', 'game.js', 'ai.bundle.js', 'local-ai.js', 'scenes.js', 'teach.js', 'core-lessons.js', 'quant-lessons.js', 'levels.js', 'learn.js', 'quiz.js', 'questions.js', 'catalog.js', 'pages.css',
  'dashboard.html', 'dashboard.js', 'practice.html', 'practice.js', 'quickstart.html', 'quickstart.js', 'onboarding.html', 'onboarding.js'];
for (const f of shared) fs.copyFileSync(path.join(root, f), path.join(out, f));
for (const f of fs.readdirSync(path.join(root, 'icons'))) fs.copyFileSync(path.join(root, 'icons', f), path.join(out, 'icons', f));
fs.copyFileSync(path.join(root, 'web', 'web-shim.js'), path.join(out, 'web-shim.js'));
fs.copyFileSync(path.join(root, 'web', 'index.html'), path.join(out, 'index.html'));

// Every page loads the web stand-in for the Chrome APIs first, then the tutor (background.js) as a module.
const head = '<meta name="viewport" content="width=device-width, initial-scale=1">\n<link rel="icon" href="icons/icon48.png">\n' +
  '<script src="web-shim.js"></script>\n<script type="module" src="background.js"></script>\n';
for (const f of fs.readdirSync(out).filter((x) => x.endsWith('.html'))) {
  let html = fs.readFileSync(path.join(out, f), 'utf8');
  html = html.replace('<head>', '<head>\n' + head);
  html = html.replace(/<div class="brand"><i><\/i>SkillGate<\/div>/g, '<a class="brand" href="index.html" style="text-decoration:none;color:inherit"><i></i>SkillGate</a>');
  html = html.replace(/>Practice<\/a>/g, '>Learn</a>');
  fs.writeFileSync(path.join(out, f), html);
}
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Built', fs.readdirSync(out).length, 'files into web/dist/');
