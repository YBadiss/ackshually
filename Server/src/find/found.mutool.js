// Run by MuPDF (`mutool run`), not by Node: a found PDF's page count and first words (JSON on stdout), and its first page
// as pictures, small (0.jpg) and big (1.jpg). Arguments: pdf, folder.
var doc = mupdf.Document.openDocument(scriptArgs[0])
var pages = doc.countPages()
var texts = []
for (var i = 0; i < Math.min(5, pages); i++) texts.push(doc.loadPage(i).toStructuredText().asText().slice(0, 6000))
var first = doc.loadPage(0)
var b = first.getBounds()
var widths = [160, 1000]
for (var n = 0; n < 2; n++) {
  var s = widths[n] / (b[2] - b[0])
  first.toPixmap(mupdf.Matrix.scale(s, s), mupdf.ColorSpace.DeviceRGB, false, true).saveAsJPEG(scriptArgs[1] + '/' + n + '.jpg', 70)
}
print(JSON.stringify({ pages: pages, texts: texts }))
