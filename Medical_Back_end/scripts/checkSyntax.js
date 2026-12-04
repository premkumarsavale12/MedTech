import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const collectJavaScriptFiles = (directory) => readdirSync(directory, { withFileTypes: true })
  .flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : collectJavaScriptFiles(path);
    return entry.isFile() && path.endsWith('.js') ? [path] : [];
  });

for (const file of collectJavaScriptFiles(process.cwd())) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
