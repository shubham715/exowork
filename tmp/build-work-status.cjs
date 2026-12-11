require('esbuild').buildSync({entryPoints:['tmp/work-status-check.jsx'],bundle:true,outfile:'tmp/work-status-check.js',loader:{'.css':'empty'}});
