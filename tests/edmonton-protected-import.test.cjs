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

test('real Git status ignores Python bytecode but still detects unexpected source files',()=>{
 const rootTemp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ora-edmonton-test-'));
 const run=(cmd,args,env=process.env)=>spawnSync(cmd,args,{cwd:rootTemp,env,encoding:'utf8'});
 try{
  const init=run('git',['init','--quiet']);
  assert.equal(init.status,0,init.stderr);
  fs.copyFileSync(path.join(root,'.gitignore'),path.join(rootTemp,'.gitignore'));
  const stage=run('git',['add','--','.gitignore']);
  assert.equal(stage.status,0,stage.stderr);
  const commit=run('git',['-c','user.name=Fixture','-c','user.email=fixture@example.invalid','-c','commit.gpgsign=false','commit','--quiet','-m','Fixture']);
  assert.equal(commit.status,0,commit.stderr);
  for(const dir of ['.','tests','tools']){
   fs.mkdirSync(path.join(rootTemp,dir,'__pycache__'),{recursive:true});
   fs.writeFileSync(path.join(rootTemp,dir,'__pycache__','fixture.cpython-312.pyc'),'fixture');
  }
  const helper=path.join(root,'tools','publish_edmonton_import.py');
  const env={...process.env,GH_TOKEN:''};
  const clean=run('python3',[helper,'propers'],env);
  assert.equal(clean.status,0,clean.stderr||clean.stdout);
  assert.match(clean.stdout,/No Edmonton data changes/);
  fs.writeFileSync(path.join(rootTemp,'tools','unexpected.py'),'# not bytecode');
  const dirty=run('python3',[helper,'propers'],env);
  assert.equal(dirty.status,1,dirty.stderr||dirty.stdout);
  assert.match(dirty.stdout,/Unexpected changes outside the selected Edmonton data file/);
 }finally{
  fs.rmSync(rootTemp,{recursive:true,force:true});
 }
});
