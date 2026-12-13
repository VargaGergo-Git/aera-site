export default {
  fetch(request) {
    const { pathname } = new URL(request.url);
    if (!/^\/media\/web\/seawall-[a-z-]+-[a-f0-9]{10}\.mp4$/.test(pathname)) {
      return new Response(null, { status: 404 });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const headers = new Headers();
    for (const name of ['Range', 'If-Range', 'If-None-Match', 'If-Modified-Since']) {
      if (request.headers.has(name)) headers.set(name, request.headers.get(name));
    }
    return fetch('https://tiles.aerahealth.app' + pathname, { method: request.method, headers });
  }
};
