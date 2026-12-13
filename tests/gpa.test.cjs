const {test} = require('node:test');
const assert = require('node:assert/strict');
const G = require('../gpa.js');
const parse = require('../extension/parse.js');
const row = (c,v,unit='score',on=true)=>({name:'示例',credit:String(c),value:String(v),unit,on});
test('百分制边界，90 分封顶',()=>{
  for (const [s,p] of [[0,0],[59,0],[60,1],[61,1.1],[85,3.5],[89,3.9],[90,4],[100,4],[101,null],['',null],[70.5,null]]) assert.equal(G.grade(row(2,s)),p);
});
test('未填不计，零分计入，直接录入绩点，学分加权',()=>{
  const s=G.summary([row(1,0),row(1,4,'gp'),row(1,''),row(3,90,'score',false),row(2,3.5,'gp')]);
  assert.equal(s.credits,4);assert.equal(s.avg,2.75);assert.equal(G.cumulative(s,'6','3.5'),3.2);
  assert.equal(G.summary([]).avg,null);
});
test('未出分的课可以反推，无解时明确返回 null',()=>{
  const a=[row(4.5,''),row(13,90)];
  assert.equal(G.forecast(a,0,3.9).needed,87);
  assert.equal(G.forecast([row(3,70),row(2,90)],1,3.9).needed,null);
  assert.equal(G.forecast([row(1,'','gp'),row(1,90)],0,3.85).needed,3.7);
});
test('校验全范围反推下界',()=>{
  for(let target=0;target<=400;target++){
    const a=[row(3.5,78),row(2,89),row(4,84)];
    const result=G.forecast(a,0,target/100);
    let answer=null;
    for(let v=60;v<=90;v++){
      if((3.5*(v-50)/10+2*3.9+4*3.4)/9.5>=target/100-1e-10){answer=v;break;}
    }
    assert.equal(result.needed,answer);
  }
});
test('备份只接受预定字段',()=>{
  const seed={version:1,rows:[row(1,90)],target:'3.8',past:'',old:'',unneeded:'extra'};
  assert.equal(G.parseBackup(JSON.stringify(seed)).unneeded,undefined);
  assert.throws(()=>G.parseBackup('{"version":1,"rows":[null]}'));
});
test('指导计划去重、备选课不预选、忽略无关字段',()=>{
  const lines=['学生组','学生编号示例','【学分：4.5】 【考试】','数学','【总学时：72】 【必修】'];
  for(const mark of ['A','B'])lines.push('【学分：2.0】 【考试】','综合英语','【总学时：32】 【必修】 【英语'+mark+'级综合】');
  lines.push('【学分：1】 【考查】','艺术','【总学时：16】 【选修】');
  assert.deepEqual(parse(lines.join('\n')),[
    {name:'数学',credit:'4.5',selected:true},{name:'综合英语',credit:'2',selected:false},
    {name:'艺术',credit:'1',selected:false}
  ]);
});
test('只提取已选课条目，不加入课程号或状态',()=>{
  assert.deepEqual(parse('a001\t示例一\t2\t32\t选修\t已选课\t-\na002\t示例二\t2\t32\t选修\t未修读'),[{name:'示例一',credit:'2',selected:true}]);
});
test('两列文本去重及常见无效行',()=>{
  assert.equal(parse('课程名 学分\n课程甲 1.5\n课程甲,1.50\n课程乙\t2\n课程丙 0\n学号 123\n<script> 4').length,2);
});
