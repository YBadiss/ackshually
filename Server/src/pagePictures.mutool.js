// Run by MuPDF (`mutool run`), not by Node: draws pages of a PDF as JPEGs. Arguments: pdf, folder, width, quality, pages…
// Page 0 is the cover: the first page, small.
var doc = mupdf.Document.openDocument(scriptArgs[0])
for (var i = 4; i < scriptArgs.length; i++) {
  var page = doc.loadPage(Math.max(0, scriptArgs[i] - 1))
  var b = page.getBounds()
  var s = (scriptArgs[i] === '0' ? 360 : scriptArgs[2]) / (b[2] - b[0])
  var pixmap = page.toPixmap(mupdf.Matrix.scale(s, s), mupdf.ColorSpace.DeviceRGB, false, true)
  pixmap.saveAsJPEG(scriptArgs[1] + '/' + scriptArgs[i] + '.jpg', Number(scriptArgs[3]))
}
