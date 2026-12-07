export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/hsn/') || url.pathname.startsWith('/gst-rate/')) {
      const targetUrl = `https://api.cenvora.co.in${url.pathname}${url.search}`;
      return fetch(new Request(targetUrl, request));
    }

    return env.ASSETS.fetch(request);
  }
};
