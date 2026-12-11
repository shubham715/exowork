import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join,extname} from 'node:path';

function files(directory){return readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(join(directory,entry.name)):[join(directory,entry.name)]);}
test('UI source and resume templates contain valid UTF-8 without replacement characters',()=>{
 const decoder=new TextDecoder('utf-8',{fatal:true});
 for(const path of files('resources').filter(path=>['.jsx','.js','.mjs','.php','.css'].includes(extname(path)))){
  let source;assert.doesNotThrow(()=>{source=decoder.decode(readFileSync(path));},`Invalid UTF-8: ${path}`);
  assert.ok(!source.includes(String.fromCodePoint(0xfffd)),`Replacement character in ${path}`);
 }
});
