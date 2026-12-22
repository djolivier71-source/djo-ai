#!/usr/bin/env python3
"""Crée les documents d'essai (PDF texte, PDF « scanné » sans texte, DOCX, ODT, CSV, MD) pour les tests ORIA."""
import pathlib, zipfile
D = pathlib.Path(__file__).resolve().parent / 'fixtures'
D.mkdir(exist_ok=True)

def pdf(path, pages):
    objs = []
    def add(b): objs.append(b); return len(objs)
    font = add(b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
    kids = []
    pages_id_placeholder = len(objs) + 1 + 2 * len(pages)
    for content in pages:
        st = add(b'<< /Length %d >>\nstream\n' % len(content) + content + b'\nendstream')
        kids.append(add(b'<< /Type /Page /Parent %d 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 %d 0 R >> >> /Contents %d 0 R >>' % (pages_id_placeholder, font, st)))
    pid = add(b'<< /Type /Pages /Kids [' + b' '.join(b'%d 0 R' % k for k in kids) + b'] /Count %d >>' % len(kids))
    assert pid == pages_id_placeholder
    cat = add(b'<< /Type /Catalog /Pages %d 0 R >>' % pid)
    out = bytearray(b'%PDF-1.4\n'); offs = []
    for i, o in enumerate(objs, 1):
        offs.append(len(out)); out += b'%d 0 obj\n' % i + o + b'\nendobj\n'
    x = len(out)
    out += b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1) + b''.join(b'%010d 00000 n \n' % o for o in offs)
    out += b'trailer\n<< /Size %d /Root %d 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, cat, x)
    path.write_bytes(bytes(out))

txt = lambda lines: b'BT /F1 14 Tf 60 780 Td 18 TL ' + b' '.join(b'(' + l.encode('latin-1') + b") '" for l in lines) + b' ET'
pdf(D / 'oria-test.pdf', [txt(['Rapport ORIA test page un', 'Le budget annuel est de 4200 euros.']), txt(['Page deux du rapport', 'Conclusion : projet valide.'])])
pdf(D / 'oria-scan.pdf', [b'0.2 g 50 50 495 742 re f 1 g 100 400 300 40 re f'])

W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
docxml = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="{W}"><w:body>
<w:p><w:r><w:t>Compte rendu ORIA DOCX</w:t></w:r></w:p>
<w:p><w:r><w:t xml:space="preserve">Réunion du lundi : </w:t></w:r><w:r><w:rPr><w:b/></w:rPr><w:t>décision validée</w:t></w:r></w:p>
<w:tbl><w:tr><w:tc><w:p><w:r><w:t>Case A</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>Case B</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
</w:body></w:document>'''
with zipfile.ZipFile(D / 'oria-test.docx', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
    z.writestr('word/document.xml', docxml)
odt = '''<?xml version="1.0" encoding="UTF-8"?><office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"><office:body><office:text><text:h>Titre ODT ORIA</text:h><text:p>Texte du document<text:s/>ODT.</text:p></office:text></office:body></office:document-content>'''
with zipfile.ZipFile(D / 'oria-test.odt', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('mimetype', 'application/vnd.oasis.opendocument.text', compress_type=zipfile.ZIP_STORED)
    z.writestr('content.xml', odt)
(D / 'oria-test.csv').write_text('nom;ville\nAlice;Lyon\nBob;Nantes\n', encoding='utf-8')
(D / 'oria-test.md').write_text('# Titre Markdown\n\nUn paragraphe **important**.\n', encoding='utf-8')
(D / 'ancien.doc').write_bytes(b'\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1' + b'\0' * 64)
print('fixtures OK :', sorted(p.name for p in D.iterdir()))
