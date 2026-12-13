// Only the extension can send this message. The calculator always shows a preview.
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.id !== chrome.runtime.id || msg?.type !== 'jlu-courses' ||
      !Array.isArray(msg.rows) || !document.getElementById('importPlan')) return;
  window.dispatchEvent(new CustomEvent('jlu-course-preview', { detail: JSON.stringify(msg.rows) }));
  reply({ accepted: true });
});
