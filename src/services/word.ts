import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

import { getDocument, getPages } from '@/services/db';

function xmlEscape(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function paragraph(text: string, opts?: { bold?: boolean; size?: number }): string {
  const props = `<w:rPr>${opts?.bold ? '<w:b/>' : ''}${
    opts?.size ? `<w:sz w:val="${opts.size * 2}"/>` : ''
  }</w:rPr>`;
  return `<w:p><w:r>${props}<w:t xml:space="preserve">${xmlEscape(text)}</w:t></w:r></w:p>`;
}

export async function shareAsWord(docId: number): Promise<void> {
  const doc = getDocument(docId);
  const pages = getPages(docId);
  if (!doc) return;

  const body: string[] = [paragraph(doc.title, { bold: true, size: 16 }), paragraph('')];
  pages.forEach((p, i) => {
    if (pages.length > 1) {
      body.push(paragraph(`— ${i + 1} —`, { bold: true }));
    }
    for (const line of p.text.split('\n')) {
      body.push(paragraph(line));
    }
    body.push(paragraph(''));
  });

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>${body.join('')}<w:sectPr/></w:body></w:document>`;

  const zip = new JSZip();
  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );
  zip.file('word/document.xml', documentXml);

  const base64 = await zip.generateAsync({ type: 'base64' });
  const safe = doc.title.replace(/[^\w\d\- ]+/g, '').trim().slice(0, 40) || 'scan';
  const path = `${FileSystem.cacheDirectory}${safe}.docx`;
  await FileSystem.writeAsStringAsync(path, base64, { encoding: FileSystem.EncodingType.Base64 });
  await Sharing.shareAsync(path, {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    UTI: 'org.openxmlformats.wordprocessingml.document',
  });
}
