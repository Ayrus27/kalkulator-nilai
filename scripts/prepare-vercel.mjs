import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const bladePath = path.join(root, 'resources', 'views', 'calculator.blade.php');
const outDir = path.join(root, '.vercel-build');
const outHtmlPath = path.join(outDir, 'index.html');

let html = fs.readFileSync(bladePath, 'utf8');

// Replace Laravel Vite Blade directive with standard module/CSS entry paths relative to .vercel-build/.
html = html.replace(/@vite\(\[[^\]]+\]\)/g, [
    '<link rel="stylesheet" href="../resources/css/app.css">',
    '    <script type="module" src="../resources/js/app.js"></script>',
].join('\n'));

// Strip Blade comments so the static HTML stays clean.
html = html.replace(/\{\{--[\s\S]*?--\}\}/g, '');

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outHtmlPath, html, 'utf8');

console.log('Prepared static Vercel entry at .vercel-build/index.html');
