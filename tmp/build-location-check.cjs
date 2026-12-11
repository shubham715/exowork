require('esbuild').buildSync({entryPoints:['tmp/location-compact-check.jsx'],bundle:true,outfile:'tmp/location-compact-check.js',define:{'import.meta.env.VITE_GOOGLE_MAPS_API_KEY':'""'}});
