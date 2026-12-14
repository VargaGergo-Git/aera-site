export default {
  fetch(request) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const { pathname } = new URL(request.url);
    const ground = /^\/plan\/tiles\/v13\/11\/(\d{1,4})\/(\d{1,4})\.d$/.exec(pathname);
    const tile = ground || /^\/plan\/tiles\/terrarium\/12\/(\d{1,4})\/(\d{1,4})\.png$/.exec(pathname);
    if (!tile || tile.slice(1).some(n => String(Number(n)) !== n || Number(n) >= (ground ? 2048 : 4096))) {
      return new Response(null, { status: 404 });
    }
    const host = ground ? 'https://tiles.aerahealth.app' : 'https://elevation-tiles-prod.s3.amazonaws.com';
    return fetch(host + pathname.slice('/plan/tiles'.length), { method: request.method, redirect: 'error' });
  }
};
