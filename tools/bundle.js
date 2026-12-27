// Rebuilds assets/bundle/*.js, the copies used when index.html is opened by double-clicking (browsers block separate files there).
// Run after changing anything in assets/sounds or assets/textures:  node tools/bundle.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'assets'), out = path.join(root, 'bundle'); fs.mkdirSync(out, { recursive: true });
for (const dir of ['sounds', 'textures']) {
  const files = fs.readdirSync(path.join(root, dir)).filter((f) => /\.(jpg|png|wav|ogg|mp3|flac)$/i.test(f));
  fs.writeFileSync(path.join(out, dir + '.js'), files.map((f) => `BUNDLE[${JSON.stringify(dir + '/' + f)}]="${fs.readFileSync(path.join(root, dir, f)).toString('base64')}";`).join('\n') + '\n');
  console.log(dir, files.length);
}
