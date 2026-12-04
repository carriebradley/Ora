'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');
test('Edmonton imports use protected PRs, not direct pushes',()=>{
 for(const name of ['import-edmonton.yml','import-edmonton-propers.yml']){
  const source=fs.readFileSync(path.join(root,'.github/workflows',name),'utf8');
  assert.match(source,/contents: read/);
  assert.match(source,/github\.ref == 'refs\/heads\/main'/);
  assert.match(source,/persist-credentials: false/);
  assert.match(source,/publish_edmonton_import\.py/);
  assert.doesNotMatch(source,/\bgit push\b/);
 }
});
test('versioned Edmonton publishing helper regression tests',()=>{
 const result=spawnSync('python3',['-m','unittest','discover','-s','tests','-p','test_publish_edmonton_import.py'],{cwd:root,encoding:'utf8'});
 assert.equal(result.status,0,result.stderr||result.stdout||String(result.error));
});
