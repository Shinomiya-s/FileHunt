import pkg from 'esbuild';
const { build } = pkg;

build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  minify: false,
  platform: 'node',
  target: 'node18',
  outfile: 'dist/filesearch.js',
  format: 'cjs',
  external: [],
  logLevel: 'info',
});
