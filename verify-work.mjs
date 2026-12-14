import assert from 'node:assert/strict';
import fs from 'node:fs';
const projects=JSON.parse(fs.readFileSync('dist/projects.json','utf8'));
assert.equal(projects.length,13);
assert.equal(new Set(projects.map(p=>p.slug)).size,13);
assert.equal(projects[0].name,'Learn Skit');
assert.match(projects[0].milestone,/3,000/);
assert.equal(projects.find(p=>p.slug==='crn').name,'CRN');
for(const p of projects){
  assert.ok(p.sections.length>=6,p.name);
  for(const key of ['poster','cover','architecture'])assert.ok(fs.existsSync('dist/'+p[key].replace('./','')),p.name+' '+key);
  assert.ok(p.sources.length>0,p.name);
  assert.ok(!('notes' in p), 'Keep editorial notes outside the website');
}
console.log('Passed: 13 unique case studies, featured milestone, CRN name, 39 image references and source provenance.');
