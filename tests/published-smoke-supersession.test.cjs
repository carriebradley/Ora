'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {isSupersededDeployment}=require('./published-smoke.cjs');

const deployed=(workerBuild,appBuild=workerBuild,workerStatus=200,appStatus=200)=>({
 workerBuild,appBuild,workerStatus,appStatus
});

test('published smoke only skips an obsolete build when both deployed files are newer',()=>{
 assert.equal(isSupersededDeployment(deployed('ora-v550'),'ora-v549'),true);
 assert.equal(isSupersededDeployment(deployed('ora-v1000'),'ora-v999'),true);
 assert.equal(isSupersededDeployment(deployed('ora-v549'),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v548'),'ora-v549'),false);
});

test('published smoke must not skip an incomplete or inconsistent deployment',()=>{
 assert.equal(isSupersededDeployment(deployed('ora-v550','ora-v549'),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v549','ora-v550'),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v550','ora-v550',404),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v550','ora-v550',200,503),'ora-v549'),false);
 assert.equal(isSupersededDeployment(null,'ora-v549'),false);
 assert.equal(isSupersededDeployment({error:'timeout'},'ora-v549'),false);
});

test('published smoke never skips based on invalid or misleading version markers',()=>{
 assert.equal(isSupersededDeployment(deployed('ora-v550x'),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v0'),'not-a-version'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v999999999999999999999'),'ora-v549'),false);
 assert.equal(isSupersededDeployment(deployed('ora-v550'),'ora-v999999999999999999999'),false);
});
