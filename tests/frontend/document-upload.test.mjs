import assert from 'node:assert/strict';
import {test} from 'node:test';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const bundle = await build({entryPoints:['resources/js/components/DocumentUpload.jsx'], bundle:true, write:false, platform:'node', format:'cjs', external:['react']});
const module = {exports:{}};
new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),module,module.exports);
const {default:DocumentUpload,documentError} = module.exports;
test('document selection enforces formats, nonempty files and the server size limit',()=>{
  assert.equal(documentError({name:'Resume.PDF',size:5*1024*1024},'.pdf,.doc,.docx'),'');
  assert.match(documentError({name:'Resume.pdf',size:5*1024*1024+1},'.pdf'),/too large/);
  assert.match(documentError({name:'Resume.pdf.exe',size:120},'.pdf'),/listed formats/);
  assert.match(documentError({name:'Certificate.png',size:0},'.png'),/empty/);
  assert.equal(documentError({name:'Certificate.JPEG',size:120},'.pdf,.jpg,.jpeg,.png'),'');
});
test('selected file state renders from parent data after the step is revisited',()=>{
  const html=renderToStaticMarkup(React.createElement(DocumentUpload,{name:'resume',label:'Resume',action:'Upload resume',accept:'.pdf',hint:'PDF · Up to 5 MB',file:{name:'My full resume filename.pdf',size:2048},onChange(){},onError(){}}));
  for(const text of ['My full resume filename.pdf','2 KB','Ready to upload','Change file','Remove']) assert.ok(html.includes(text),text);
  assert.ok(!html.includes('>Upload resume</button>'));
});
