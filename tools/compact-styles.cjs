const fs = require('node:fs');
const esbuild = require('esbuild');
const expected = require('../package.json').devDependencies.esbuild;

if (esbuild.version !== expected) throw new Error(`Expected esbuild ${expected}. Run npm ci.`);

const styles = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const [file, source] of Object.entries(styles)) {
  const result = esbuild.transformSync(source, {
    sourcefile: file,
    loader: 'css',
    charset: 'utf8',
    legalComments: 'inline',
    minifyWhitespace: true,
    // Flatten article print rules so WebKit applies descendants of the guarded body selector.
    ...(file === 'content.css' ? { supported: { nesting: false } } : {}),
  });
  if (result.warnings.length) throw new Error(`Check CSS warnings in ${file}`);
  styles[file] = result.code;
}
process.stdout.write(JSON.stringify(styles));
