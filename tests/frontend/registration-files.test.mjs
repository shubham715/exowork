import assert from 'node:assert/strict';
import {test} from 'node:test';
import {File} from 'node:buffer';
import {snapshotFile,packFiles,unpackFiles} from '../../resources/js/features/auth/registrationFiles.mjs';
globalThis.File=File;
test('photo resume and certificate bytes and metadata survive draft serialization',async()=>{
 const files={photo:new File(['image-bytes'],'photo.png',{type:'image/png',lastModified:42}),resume:new File(['%PDF-resume'],'resume.pdf',{type:'application/pdf'}),certificate:new File(['certificate'],'certificate.jpg',{type:'image/jpeg'}),removed:null};
 const restored=await unpackFiles(structuredClone(await packFiles(files)));
 for(const key of ['photo','resume','certificate']){assert.equal(restored[key].name,files[key].name);assert.equal(restored[key].type,files[key].type);assert.equal(await restored[key].text(),await files[key].text());const form=new FormData();form.append(key,restored[key]);assert.equal(await form.get(key).text(),await files[key].text());}
 assert.equal(restored.removed,null);
});
test('legacy draft File objects are restored and unreadable/empty files are rejected',async()=>{
 const restored=await unpackFiles({resume:new File(['resume'],'old.pdf',{type:'application/pdf'})});assert.equal(await restored.resume.text(),'resume');
 await assert.rejects(()=>snapshotFile(new File([],'empty.pdf')),/could not be read/);
 await assert.rejects(()=>snapshotFile({size:3,arrayBuffer:async()=>{throw new Error('unreadable')}}),/unreadable/);
});

test('one broken saved attachment does not discard the other files',async()=>{
 const restored=await unpackFiles({photo:{size:3,arrayBuffer:async()=>{throw new Error('stale handle')}},resume:new File(['resume'],'resume.pdf',{type:'application/pdf'})});
 assert.equal(restored.photo,null);assert.equal(await restored.resume.text(),'resume');
});
