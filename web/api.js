/* 果园前端与本地服务之间的接口。只做网络请求，不碰界面。 */
window.GY = (() => {
  const json = async r => {
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
    return { ...await r.json(), revision: r.headers.get('X-Orchard-Revision') };
  };
  return {
    state: (revision) => fetch('/api/state', {
      cache: 'no-store', headers: revision ? { 'X-Orchard-Revision': revision } : {}
    }).then(r => r.status === 204 ? null : json(r)),
    batch: (body, revision, keepalive = false) => fetch('/api/batch', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Orchard-Revision': revision },
      body: JSON.stringify(body), keepalive: !!keepalive
    }).then(json),
    /* 订阅别的标签页或设备的改动。onMsg 收到一批改动，onState(true/false) 报告连接状态。 */
    events(onMsg, onState) {
      let es = null, timer = null;
      const open = () => {
        es = new EventSource('/api/events');
        es.onopen = () => onState(true);
        es.onmessage = e => { try { onMsg(JSON.parse(e.data)); } catch (err) {} };
        es.onerror = () => { onState(false); es.close(); clearTimeout(timer); timer = setTimeout(open, 3000); };
      };
      open();
      return () => { clearTimeout(timer); es && es.close(); };
    }
  };
})();
