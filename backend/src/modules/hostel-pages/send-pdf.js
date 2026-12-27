/** Shown in the browser's own viewer. nosniff (helmet) keeps it from being read as anything but a PDF. */
export function sendPdf(res, buffer, cacheControl) {
  res.removeHeader("Content-Security-Policy"); // the API's policy blocks plugins, which some browsers' PDF viewers are
  res.set({ "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="sample-agreement.pdf"', "Cache-Control": cacheControl }).send(buffer);
}
