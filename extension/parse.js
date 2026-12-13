// Parse rendered text only. Return no student, teacher or timetable identifiers.
function parseCourses(raw) {
  const items = new Map();
  function add(name, credit, selected = true) {
    name = name?.trim().replace(/\s+/g, ' ');
    const n = Number(credit);
    if (!name || name.length > 48 || !/[a-zA-Z\u3400-\u9fff]/.test(name) ||
        /[【】<>@]|\d{7}|姓名|学号|账号|密码|院系|手机|培养方案|课程名称|合计|要求学分|登录/.test(name) ||
        !/^\d{1,3}(?:\.\d{1,2})?$/.test(credit) || !(n > 0 && n <= 999)) return;
    const key = name.replace(/\s/g,'') + '|' + n;
    if (!items.has(key) && items.size < 300) items.set(key, {name,credit:String(n),selected});
  }
  const lines = raw.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(Boolean);
  const guide = /【学分\s*[:：]/.test(raw);
  const grid = /已选课|未修读|未通过/.test(raw) && raw.includes('\t');
  lines.forEach((line,i)=>{
    if (guide) {
      // 指导计划的每条记录依次展示学分、课程名、学时与修读性质。
      const m = line.match(/【学分\s*[:：]\s*(\d+(?:\.\d+)?)\s*】/);
      if (!m) return;
      const name = lines[i+1], info = lines[i+2] || '';
      if (!name || !/【(?:总学时|理论学时|学期|实践学时|必修|选修)/.test(info)) return;
      const alternative = /选修|英语|日语|俄语|德语|法语|西班牙语|选一|选1/.test(name+info);
      add(name,m[1],info.includes('【必修】') && !alternative);
      return;
    }
    const cells = line.split(/\t+/).map(s=>s.trim());
    if (grid) {
      if (cells.includes('已选课') && cells.length>=5 && /^[a-z0-9_-]+$/i.test(cells[0])) add(cells[1], cells[2]);
      return;
    }
    // Explicit two-column input. Ignore other pasted text.
    const pair = line.match(/^(.+?)(?:[,，\t]+| +)\s*(\d{1,3}(?:\.\d{1,2})?)\s*(?:学分)?$/);
    if (pair && !/[，,\t]/.test(pair[1])) add(pair[1],pair[2]);
  });
  return Array.from(items.values());
}
if (typeof module !== 'undefined') module.exports = parseCourses;
