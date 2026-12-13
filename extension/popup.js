const message = document.getElementById('msg');
const button = document.querySelector('button');
async function readPlan() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  const allowed = /^https:\/\/iedu\.jlu\.edu\.cn\/jwapp\/sys\/(xsfacx|xywccx)\//;
  if (!allowed.test(tab?.url || '')) {
    message.textContent = '请先在吉大教务系统打开个人培养方案的学期明细或学业完成查询的已选课列表，再点击扩展。';
    return;
  }
  const [entry] = await chrome.scripting.executeScript({
    target: {tabId: tab.id},
    func: () => {
      if (location.origin !== 'https://iedu.jlu.edu.cn' || !/^\/jwapp\/sys\/(xsfacx|xywccx)\//.test(location.pathname)) return '';
      const panel = document.querySelector('aside [role=grid]');
      return (panel || document.body).innerText;
    }
  });
  const rows = parseCourses(entry.result || '');
  if (!rows.length) {
    message.textContent = '没有找到课程。请展开「查看指导计划」并选择学期，或打开已选课明细。也可回到计算器粘贴两列课程。';
    return;
  }
  message.textContent = '识别到 '+rows.length+' 门课。请核对后发送。';
  document.getElementById('list').textContent = rows.map(r=>r.name+'　'+r.credit+' 学分').join('\n');
  button.hidden = false;
  button.onclick = async () => {
    button.disabled = true;
    try {
      // No tabs permission. Only this extension's receiver at the calculator URL can respond.
      const tabs = await chrome.tabs.query({currentWindow:true});
      for (const {id} of tabs) {
        if (id === tab.id) continue;
        const r = await chrome.tabs.sendMessage(id, {type:'jlu-courses',rows}).catch(()=>null);
        if (r?.accepted) {
          message.textContent = '已发送，请在试算页确认。';
          await chrome.tabs.update(id, {active:true});
          return;
        }
      }
      message.textContent = '请在同一窗口打开或刷新 https://weisyweisy.github.io/jlu-gpa/ ，再回到这里重试。';
    } finally { button.disabled = false; }
  };
}
readPlan().catch(()=>{message.textContent='未能读取页面，请重试或改用手动粘贴。';});
