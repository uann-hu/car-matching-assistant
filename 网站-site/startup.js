(() => {
  const header = document.getElementById('site-header');
  const updateHeader = () => document.documentElement.style.setProperty('--header-height', `${Math.ceil(header.getBoundingClientRect().height)}px`);
  updateHeader();
  if ('ResizeObserver' in window) new ResizeObserver(updateHeader).observe(header);
  function show(message) {
    const box = document.getElementById('startup-error');
    box.textContent = message;
    box.hidden = false;
  }
  if (location.protocol === 'file:') {
    show('当前是直接打开网页文件，浏览器无法加载选车功能。请双击项目根目录的“启动网站.command”，然后在自动打开的本地网址中使用。');
    return;
  }
  window.addEventListener('load', () => {
    if (document.documentElement.dataset.appReady !== 'true') {
      show('网站功能未能加载，按钮暂时不可用。请刷新页面；若仍失败，请确认发布时同时上传 app.js、engine.mjs、selection.mjs 和 motion.mjs。');
    }
  });
})();
