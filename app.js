'use strict';
const $ = id => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const fmt = value => value === null ? '—' : value.toFixed(4);
const key = 'jlu-gpa.v1';
const course = (name='', credit='', value='') => ({ name,credit,value,unit:'score',on:true });
function example() {
  return {version:1, target:'3.80', past:'', old:'', demo:true, rows:[
    course('微积分','4','86'), course('大学英语','2','88'), course('线性代数','3','92'),
    course('大学物理','3','85'), course('程序设计','2.5','90'), course('体育','1','89')
  ]};
}
let state = example(), selected = 0, undo = null, candidates = [];
try {
  const raw = localStorage.getItem(key);
  if (raw) {
    state = GPA.parseBackup(raw);
    state.demo = JSON.parse(raw).demo === true;
  }
} catch { text('save','未能读取本地记录，当前显示示例'); }
function numeric(input) {
  return input.value === '' ? '' : String(input.valueAsNumber);
}
function save() {
  try {
    localStorage.setItem(key,JSON.stringify(state));
    text('save','✓ 已保存在此浏览器');
  } catch { text('save','本地保存不可用，请导出备份'); }
}
function updateChoices() {
  const choices = [];
  state.rows.forEach((r,i) => {
    if (r.on && GPA.credit(r) !== null) choices.push(new Option(r.name.trim() || '课程 '+(i+1), String(i)));
  });
  $('chosen').replaceChildren(...choices);
  if (!choices.some(o => Number(o.value) === selected)) selected = choices.length ? +choices[0].value : -1;
  $('chosen').value = String(selected);
  $('chosen').disabled = !choices.length;
}
function compute() {
  const stats = GPA.summary(state.rows);
  const goal = GPA.number(state.target,0,4);
  $('demo').hidden = !state.demo;
  text('avg',fmt(stats.avg));
  text('credits',stats.credits);
  text('count',stats.count+' / '+state.rows.length);
  text('goal',goal === null ? '—' : goal.toFixed(2));
  const gap = goal - stats.avg;
  text('status',stats.avg===null?'填写总评后自动计算':goal===null?'请检查目标 GPA':gap<=GPA.EPS?'已达到目标 GPA':gap<0.00005?'距目标不足 0.0001':'距目标还差 '+gap.toFixed(4));
  text('notice',stats.invalid?'有 '+stats.invalid+' 门输入无效，已暂时排除。请检查标红字段。':
    stats.pending?'有 '+stats.pending+' 门待填写，暂不计入。':'可直接修改课程名、学分和总评。取消勾选可排除课程。');
  $('undo').hidden = !undo;
  state.rows.forEach((r,i)=>{
    const c = GPA.credit(r), p = GPA.grade(r);
    const included = r.on && c!==null && p!==null;
    $('r'+i).classList.toggle('off',!r.on);
    text('p'+i,p===null?'—':Number(p.toFixed(2)).toFixed(p*10%1===0?1:2));
    text('w'+i,included?(c*100/stats.credits).toFixed(1)+'%':'—');
  });
  if (goal!==null) $('slider').value=goal;
  const plan = GPA.forecast(state.rows, selected, goal);
  const direct = state.rows[selected]?.unit === 'gp';
  text('ask',!plan?'暂时无法反推':plan.needed===null?'仅靠这门课无法达标':direct?'所需最低绩点':'所需最低总评');
  text('answer',!plan?'—':plan.needed===null?'最高 '+fmt(plan.max):direct?plan.needed.toFixed(2):plan.needed+' 分');
  text('explain',!plan?goal===null?'目标应在 0～4 之间，最多两位小数。':'请勾选课程并填写学分。':
    plan.needed===null?'可尝试同时调整其他课程。':'该课满绩时，学期 GPA 为 '+fmt(plan.max)+(direct?'。请核对可用档位。':'。'));
  const combined = GPA.cumulative(stats,state.past || '0',state.old);
  text('cum',!state.past && !state.old?'—':!state.past || combined===null?'请检查输入':fmt(combined));
}
function render() {
  const root = $('courses');
  root.replaceChildren();
  if (!state.rows.length) {
    const empty=document.createElement('p');
    empty.className='empty';
    empty.textContent='导入培养方案，或手动添加一门课。';
    root.append(empty);
  }
  state.rows.forEach((r,i)=>{
    const el = document.createElement('div');
    el.className='row';
    el.id='r'+i;
    // Only the array index is interpolated. All imported labels go through DOM properties.
    el.innerHTML=`<input type="checkbox" aria-label="计入课程 ${i+1}">
      <input class="name" aria-label="课程名 ${i+1}" maxlength="48" placeholder="课程名称">
      <div class="cr"><input type="number" aria-label="学分 ${i+1}" min=".01" max="999" step=".01" inputmode="decimal" placeholder="学分"></div>
      <div class="mark"><input type="number" min="0" placeholder="—" aria-label="成绩 ${i+1}">
      <select aria-label="成绩类型 ${i+1}"><option value="score">分数</option><option value="gp">绩点</option></select></div>
      <b id="p${i}"></b><span class="weight" id="w${i}"></span>
      <button class="remove" aria-label="删除课程 ${i+1}"><svg><use href="#remove"/></svg></button>`;
    const [on,name,c,v] = el.querySelectorAll('input');
    const u = el.querySelector('select');
    on.checked=r.on; name.value=r.name; c.value=r.credit; u.value=r.unit;
    function configure() {
      v.max = r.unit==='gp'?4:100;
      v.step = r.unit==='gp'?0.01:1;
      v.inputMode = r.unit==='gp'?'decimal':'numeric';
      v.value = r.value;
    }
    configure();
    function edit(refresh=false) {
      if (refresh) updateChoices();
      compute(); save();
    }
    name.oninput = ()=>{r.name=name.value;edit(true)};
    c.oninput = ()=>{r.credit=numeric(c);edit(true)};
    v.oninput = ()=>{r.value=numeric(v);edit()};
    on.onchange = ()=>{r.on=on.checked;edit(true)};
    u.onchange = ()=>{
      const p=GPA.grade(r);
      r.unit=u.value;
      r.value=p===null?'':r.unit==='gp'?String(p):p===0?'0':p>=1&&Number.isInteger(p*10)?String(50+Math.round(p*10)):'';
      configure();edit();
    };
    el.querySelector('button').onclick = ()=>{
      undo={row:r,index:i};
      state.rows.splice(i,1);
      if (i<selected) selected--;
      render();save();
    };
    root.append(el);
  });
  for (const k of ['target','past','old']) $(k).value=state[k];
  updateChoices(); compute();
}
function show(id) {
  for(const d of document.querySelectorAll('dialog[open]')) if(d.id!==id) d.close();
  if(!$(id).open) $(id).showModal();
}
$('rules').onclick=()=>show('help');
$('manage').onclick=()=>{text('feedback','');show('data')};
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
$('add').onclick=()=>{
  if (state.rows.length>=300) return alert('最多支持 300 门课程。');
  selected=state.rows.push(course())-1;
  undo=null;render();save();$('r'+selected).querySelector('.name').focus();
};
$('undo').onclick=()=>{
  if (!undo) return;
  state.rows.splice(undo.index,0,undo.row);selected=undo.index;
  undo=null;render();save();
};
$('chosen').onchange=()=>{selected=+$('chosen').value;compute()};
$('slider').oninput=()=>{
  state.target=Number($('slider').value).toFixed(2);
  $('target').value=state.target;compute();save();
};
for (const k of ['target','past','old']) $(k).oninput=()=>{state[k]=numeric($(k));compute();save()};
function replaceState(next) {
  state=next;selected=0;undo=null;render();save();$('data').close();
}
$('clear').onclick=()=>{
  if(confirm('清空此浏览器中的课程和历史成绩？如需保留，请先导出。')) replaceState({...example(),rows:[],demo:false});
};
$('reset').onclick=()=>{if(confirm('恢复示例会替换课程、历史和目标，继续吗？'))replaceState(example())};
$('export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));
  a.download='jlu-gpa-backup.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{
  const f=$('file').files[0];$('file').value='';
  if(!f)return;
  try{
    if(f.size>500000) throw Error();
    const data=GPA.parseBackup(await f.text());
    if(confirm('备份有 '+data.rows.length+' 门课。确认替换当前课程、目标和历史？')) replaceState(data);
  }catch{text('feedback','无法读取备份，请选择本工具导出的 JSON 文件。')}
};

// Curriculum import: preview before changing local state, never store pasted page text.
function guide(){
  $('guide').hidden=false;$('preview').hidden=true;
  $('picks').replaceChildren();candidates=[];text('tip','');
}
$('plan').onclose=()=>{$('paste').value='';guide()};
$('importPlan').onclick=()=>{guide();show('plan')};
$('back').onclick=guide;
function tally(){
  const chosen=candidates.filter(c=>c.selected);
  $('all').checked=chosen.length===candidates.length;
  $('all').indeterminate=chosen.length>0&&chosen.length<candidates.length;
  $('apply').disabled=!chosen.length;
  text('picked','已选 '+chosen.length+' / '+candidates.length+' 门 · '+Number(chosen.reduce((s,c)=>s+Number(c.credit),0).toFixed(2))+' 学分');
}
function preview(rows) {
  if(!rows.length){text('tip','未识别到课程。请复制完整学期明细，或每行粘贴“课程名 学分”。');return}
  $('paste').value='';text('tip','');
  $('guide').hidden=true;$('preview').hidden=false;$('replace').checked=state.demo;
  candidates=rows;
  $('picks').replaceChildren(...rows.map(row=>{
    const label=document.createElement('label'),check=document.createElement('input'),span=document.createElement('span');
    check.type='checkbox';check.checked=row.selected;
    check.onchange=()=>{row.selected=check.checked;tally()};
    span.textContent=row.credit+' 学分';
    label.append(check,document.createTextNode(row.name),span);return label;
  }));
  tally();$('plan').scrollTop=0;
}
$('parse').onclick=()=>preview(parseCourses($('paste').value));
$('all').onchange=()=>{
  $('picks').querySelectorAll('input').forEach((input,i)=>{candidates[i].selected=input.checked=$('all').checked});
  tally();
};
$('apply').onclick=()=>{
  const replace=$('replace').checked;
  const list=replace?[]:[...state.rows];
  const start=list.length;
  for(const row of candidates.filter(r=>r.selected)){
    if(!list.some(r=>r.name.replace(/\s/g,'')===row.name.replace(/\s/g,'') && Number(r.credit)===Number(row.credit))) list.push(course(row.name,row.credit));
  }
  if(list.length>300)return text('tip','课程超出 300 门，请缩小选择范围。');
  if(list.length===start)return text('tip','所选课程已在列表中。');
  if(replace&&state.rows.length&&!confirm('将替换当前 '+state.rows.length+' 门课及其成绩。确认导入？'))return;
  state.rows=list;state.demo=false;selected=start;undo=null;
  $('plan').close();render();save();
  text('notice','已导入 '+(list.length-start)+' 门课程，重复项已跳过。请填写总评。');
};
window.addEventListener('jlu-course-preview',event=>{
  if(typeof event.detail!=='string'||event.detail.length>100000)return;
  try{
    const rows=JSON.parse(event.detail);
    if(!Array.isArray(rows)||!rows.length||rows.length>300||rows.some(r=>typeof r.name!=='string'||!r.name.trim()||r.name.length>48||typeof r.credit!=='string'||GPA.credit(r)===null||typeof r.selected!=='boolean'))return;
    show('plan');preview(rows);
  }catch{/* Ignore malformed messages. */}
});
render();
if(!$('save').textContent)text('save','仅在此浏览器中保存');
