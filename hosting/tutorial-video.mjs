// Serve the fixed, local tutorial recording after the same access check as its page.
// Safari probes byte ranges when opening and seeking in a movie.
export function tutorialVideo(bytes, method, range) {
  const size = bytes.length;
  const headers = {"Content-Type":"video/mp4", "Accept-Ranges":"bytes", "Content-Length":String(size)};
  if (method === "HEAD") return new Response(null, {headers});
  const parts = /^bytes=(\d*)-(\d*)$/i.exec(range || "");
  if (!parts || (!parts[1] && !parts[2])) return new Response(bytes, {headers});
  const begin = parts[1] ? Number(parts[1]) : Math.max(0, size - Number(parts[2]));
  const end = parts[1] && parts[2] ? Math.min(size - 1, Number(parts[2])) : size - 1;
  if (begin > end || begin >= size) {
    return new Response(null, {status:416, headers:{"Content-Range":"bytes */" + size}});
  }
  headers["Content-Range"] = "bytes " + begin + "-" + end + "/" + size;
  headers["Content-Length"] = String(end - begin + 1);
  return new Response(bytes.subarray(begin, end + 1), {status:206, headers});
}
