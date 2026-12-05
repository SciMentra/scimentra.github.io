import {build} from 'esbuild';
await build({entryPoints:['scripts/video-renderer-entry.mjs'],outfile:'scimentra-video-renderer.js',bundle:true,minify:true,format:'iife',platform:'browser',target:'es2022',legalComments:'eof'});
