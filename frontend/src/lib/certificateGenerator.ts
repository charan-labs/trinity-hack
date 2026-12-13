export interface CertificateRenderInput {
  participantName: string;
  participantRole: string;
  teamName: string;
  teamId: string;
  certificateId: string;
  stage: 'PRE_FINAL' | 'FINAL';
  issuedAt?: string;
}

interface ParsedPptxTemplate {
  backgroundDataUrl: string | null;
  slideTexts: string[];
}

function base64ToUint8Array(base64: string): Uint8Array {
  const clean = base64.replace(/^data:[^;]+;base64,/, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream is unavailable.');
  }
  const copy = new Uint8Array(compressed.byteLength);
  copy.set(compressed);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function extractPptxAssets(base64Pptx: string): Promise<ParsedPptxTemplate> {
  try {
    const bytes = base64ToUint8Array(base64Pptx);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const decoder = new TextDecoder('utf-8');

    // Locate End of Central Directory (0x06054b50)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) return { backgroundDataUrl: null, slideTexts: [] };

    const cdSize = view.getUint32(eocdOffset + 12, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);
    let pos = cdOffset;
    const end = cdOffset + cdSize;

    let bestImageName = '';
    let bestImageBytes: Uint8Array | null = null;
    const slideTexts: string[] = [];

    while (pos + 46 <= end && pos + 46 <= bytes.length) {
      if (view.getUint32(pos, true) !== 0x02014b50) break;
      const compressionMethod = view.getUint16(pos + 10, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const nameLen = view.getUint16(pos + 28, true);
      const extraLen = view.getUint16(pos + 30, true);
      const commentLen = view.getUint16(pos + 32, true);
      const localHeaderOffset = view.getUint32(pos + 42, true);
      const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + commentLen;

      const isMediaImg =
        entryName.startsWith('ppt/media/') && /\.(png|jpe?g|webp)$/i.test(entryName);
      const isSlide1 = entryName === 'ppt/slides/slide1.xml';
      if (!isMediaImg && !isSlide1) continue;

      if (localHeaderOffset + 30 > bytes.length) continue;
      const lNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + compressedSize);

      let raw: Uint8Array | null = null;
      if (compressionMethod === 0) {
        raw = slice;
      } else if (compressionMethod === 8) {
        raw = await inflateRawBytes(slice);
      }
      if (!raw) continue;

      if (isMediaImg && (!bestImageBytes || raw.length > bestImageBytes.length)) {
        bestImageBytes = raw;
        bestImageName = entryName.toLowerCase();
      } else if (isSlide1) {
        const xml = decoder.decode(raw);
        const matches = xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g);
        for (const m of matches) {
          const text = m[1].trim();
          if (text) slideTexts.push(text);
        }
      }
    }

    let backgroundDataUrl: string | null = null;
    if (bestImageBytes) {
      const mime = bestImageName.endsWith('.png')
        ? 'image/png'
        : bestImageName.endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg';
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bestImageBytes.length; i += chunk) {
        binary += String.fromCharCode(...bestImageBytes.subarray(i, i + chunk));
      }
      backgroundDataUrl = `data:${mime};base64,${btoa(binary)}`;
    }

    return { backgroundDataUrl, slideTexts };
  } catch {
    return { backgroundDataUrl: null, slideTexts: [] };
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load template image.'));
    img.src = src;
  });
}

export interface PreparedCertificateTemplate {
  bgImg: HTMLImageElement | null;
}

export async function preparePptxTemplate(
  base64Pptx: string
): Promise<PreparedCertificateTemplate> {
  const parsed = await extractPptxAssets(base64Pptx);
  if (!parsed.backgroundDataUrl) return { bgImg: null };
  try {
    const bgImg = await loadHtmlImage(parsed.backgroundDataUrl);
    return { bgImg };
  } catch {
    return { bgImg: null };
  }
}

function sampleCanvasColor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fallback: string
): string {
  try {
    const pixel = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
    if (pixel[3] > 0) {
      return `rgb(${pixel[0]}, ${pixel[1]}, ${pixel[2]})`;
    }
  } catch {
    // Tainted canvas or out-of-bounds fallback
  }
  return fallback;
}

export async function renderCertificateFromTemplate(
  prepared: PreparedCertificateTemplate,
  input: CertificateRenderInput
): Promise<string> {
  const width = 1600;
  const height =
    prepared.bgImg && prepared.bgImg.naturalWidth > 0
      ? Math.round(width * (prepared.bgImg.naturalHeight / prepared.bgImg.naturalWidth))
      : 1131;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  if (prepared.bgImg) {
    // Preserve uploaded PPTX slide design exactly and only update Participant Name & Certificate ID
    ctx.drawImage(prepared.bgImg, 0, 0, width, height);

    // 1. Mask and replace [PARTICIPANT NAME] inside the center ribbon banner
    const nameBgColor = sampleCanvasColor(ctx, width * 0.27, height * 0.565, '#FCEFD2');
    ctx.fillStyle = nameBgColor;
    ctx.fillRect(width * 0.255, height * 0.538, width * 0.49, height * 0.055);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#171412';
    ctx.font = '700 40px "Space Grotesk", "DM Sans", sans-serif';
    ctx.fillText(input.participantName.toUpperCase(), width / 2, height * 0.567, width * 0.46);

    // 2. Mask and replace bottom "Certificate ID : TRINITY-HACK" footer strip
    const idBgColor = sampleCanvasColor(ctx, width * 0.35, height * 0.982, '#F7F1E1');
    ctx.fillStyle = idBgColor;
    ctx.fillRect(width * 0.36, height * 0.971, width * 0.28, height * 0.022);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#171412';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.fillText(`Certificate ID : ${input.certificateId}`, width / 2, height * 0.982, width * 0.26);

    return canvas.toDataURL('image/jpeg', 0.92);
  }

  // Fallback certificate layout when no PPTX background image is available
  drawFallbackFrame(ctx, width, height, input);

  const stageLabel = input.stage === 'FINAL' ? 'FINAL ROUND' : 'PRE-FINAL ROUND';

  ctx.textAlign = 'center';
  ctx.fillStyle = '#B83B20';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(`TRINITY HACK 2026 • ${stageLabel}`, width / 2, 395);

  ctx.fillStyle = '#635B52';
  ctx.font = '500 26px "DM Sans", sans-serif';
  ctx.fillText('This certificate is proudly presented to', width / 2, 455);

  ctx.fillStyle = '#171412';
  ctx.font = '700 62px "Space Grotesk", sans-serif';
  ctx.fillText(input.participantName.toUpperCase(), width / 2, 540, width - 440);

  ctx.strokeStyle = '#E85D3F';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 220, 568);
  ctx.lineTo(width / 2 + 220, 568);
  ctx.stroke();

  ctx.fillStyle = '#4A433B';
  ctx.font = '500 26px "DM Sans", sans-serif';
  ctx.fillText(
    `${input.participantRole} • Team ${input.teamName} (${input.teamId})`,
    width / 2,
    625,
    width - 420
  );

  ctx.fillStyle = '#635B52';
  ctx.font = '500 22px "DM Sans", sans-serif';
  ctx.fillText(
    'Trinity College of Engineering and Technology (Autonomous), Peddapalli',
    width / 2,
    678,
    width - 420
  );

  ctx.fillStyle = '#171412';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(`CERTIFICATE ID: ${input.certificateId}`, width / 2, 755);

  return canvas.toDataURL('image/jpeg', 0.92);
}

export async function renderCertificatePng(
  base64Pptx: string,
  input: CertificateRenderInput
): Promise<string> {
  const prepared = await preparePptxTemplate(base64Pptx);
  return renderCertificateFromTemplate(prepared, input);
}

function drawFallbackFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  input: CertificateRenderInput
) {
  ctx.fillStyle = '#F9F6F0';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#171412';
  ctx.lineWidth = 10;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  ctx.strokeStyle = '#E85D3F';
  ctx.lineWidth = 3;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#171412';
  ctx.font = '700 48px "Space Grotesk", sans-serif';
  ctx.fillText('CERTIFICATE OF PARTICIPATION', width / 2, 225);

  ctx.fillStyle = '#2A6F5B';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText(
    input.stage === 'FINAL'
      ? 'GRAND FINALE ACHIEVEMENT'
      : 'PRE-FINAL ROUND RECOGNITION',
    width / 2,
    270
  );
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function downloadCertificateAsPdf(
  pngDataUrl: string,
  filename: string
): Promise<void> {
  const img = await loadHtmlImage(pngDataUrl);
  const canvas = document.createElement('canvas');
  canvas.width = img.width || 1600;
  canvas.height = img.height || 1131;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const jpegBytes = base64ToUint8Array(jpegDataUrl);

  // Match PDF page aspect ratio to the slide/image aspect ratio
  const pageW = 841.89;
  const pageH = Number(((pageW * canvas.height) / canvas.width).toFixed(2));
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    length += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    length += b.length;
  };

  pushStr('%PDF-1.4\n');
  const startObj = (id: number) => {
    offsets[id] = length;
    pushStr(`${id} 0 obj\n`);
  };

  startObj(1);
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  startObj(2);
  pushStr('<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  startObj(3);
  pushStr(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  startObj(4);
  pushStr(
    `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  startObj(5);
  pushStr(`<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);

  const xrefOffset = length;
  pushStr('xref\n0 6\n0000000000 65535 f \n');
  for (let i = 1; i <= 5; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`);

  const blobParts: BlobPart[] = chunks.map((c) => {
    const ab = new ArrayBuffer(c.byteLength);
    new Uint8Array(ab).set(c);
    return ab;
  });
  const pdfBlob = new Blob(blobParts, { type: 'application/pdf' });
  const url = URL.createObjectURL(pdfBlob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

async function unzipPptxEntries(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const entries = new Map<string, Uint8Array>();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');

  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return entries;

  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  let pos = cdOffset;
  const end = cdOffset + cdSize;

  while (pos + 46 <= end && pos + 46 <= bytes.length) {
    if (view.getUint32(pos, true) !== 0x02014b50) break;
    const compressionMethod = view.getUint16(pos + 10, true);
    const compressedSize = view.getUint32(pos + 20, true);
    const nameLen = view.getUint16(pos + 28, true);
    const extraLen = view.getUint16(pos + 30, true);
    const commentLen = view.getUint16(pos + 32, true);
    const localHeaderOffset = view.getUint32(pos + 42, true);
    const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
    pos += 46 + nameLen + extraLen + commentLen;

    const needed =
      entryName === 'ppt/presentation.xml' ||
      entryName === 'ppt/slides/slide1.xml' ||
      entryName === 'ppt/slides/_rels/slide1.xml.rels' ||
      entryName.startsWith('ppt/media/');
    if (!needed || localHeaderOffset + 30 > bytes.length) continue;

    const lNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const slice = bytes.subarray(dataStart, dataStart + compressedSize);

    if (compressionMethod === 0) {
      entries.set(entryName, slice);
    } else if (compressionMethod === 8) {
      entries.set(entryName, await inflateRawBytes(slice));
    }
  }
  return entries;
}

function uint8ToDataUrl(bytes: Uint8Array, name: string): string {
  const lower = name.toLowerCase();
  const mime = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.webp')
      ? 'image/webp'
      : lower.endsWith('.svg')
        ? 'image/svg+xml'
        : 'image/jpeg';
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

function findFirstByLocalName(root: Element, localName: string): Element | null {
  const stack: Element[] = [root];
  while (stack.length > 0) {
    const cur = stack.shift()!;
    if (cur.localName === localName) return cur;
    for (let i = 0; i < cur.children.length; i++) {
      stack.push(cur.children[i]);
    }
  }
  return null;
}

function findAllByLocalName(root: Element, localName: string): Element[] {
  const result: Element[] = [];
  const walk = (el: Element) => {
    for (let i = 0; i < el.children.length; i++) {
      const child = el.children[i];
      if (child.localName === localName) result.push(child);
      walk(child);
    }
  };
  walk(root);
  return result;
}

export async function convertPptxBytesToPdf(
  pptxBytes: Uint8Array,
  pdfFilename: string
): Promise<void> {
  const entries = await unzipPptxEntries(pptxBytes);
  const decoder = new TextDecoder('utf-8');
  const parser = new DOMParser();

  // 1. Read slide dimensions from ppt/presentation.xml
  let slideCx = 14630400;
  let slideCy = 9753600;
  const presBytes = entries.get('ppt/presentation.xml');
  if (presBytes) {
    const presDoc = parser.parseFromString(decoder.decode(presBytes), 'application/xml');
    const sldSz = findFirstByLocalName(presDoc.documentElement, 'sldSz');
    if (sldSz) {
      const cx = Number(sldSz.getAttribute('cx'));
      const cy = Number(sldSz.getAttribute('cy'));
      if (cx > 0 && cy > 0) {
        slideCx = cx;
        slideCy = cy;
      }
    }
  }

  // 2. Map relationship IDs to media entries
  const relMap = new Map<string, string>();
  const relsBytes = entries.get('ppt/slides/_rels/slide1.xml.rels');
  if (relsBytes) {
    const relsDoc = parser.parseFromString(decoder.decode(relsBytes), 'application/xml');
    const relEls = findAllByLocalName(relsDoc.documentElement, 'Relationship');
    for (const rel of relEls) {
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      if (id && target) {
        const normalized = target.replace(/^\.\.\//, 'ppt/');
        relMap.set(id, normalized);
      }
    }
  }

  const slideBytes = entries.get('ppt/slides/slide1.xml');
  if (!slideBytes) {
    throw new Error('Slide XML not found inside PPTX.');
  }

  const slideDoc = parser.parseFromString(decoder.decode(slideBytes), 'application/xml');
  const spTree = findFirstByLocalName(slideDoc.documentElement, 'spTree');
  if (!spTree) {
    throw new Error('Slide shape tree not found.');
  }

  // Preload all referenced images
  const imageCache = new Map<string, HTMLImageElement>();
  for (const [, targetPath] of relMap.entries()) {
    const mediaBytes = entries.get(targetPath);
    if (mediaBytes) {
      try {
        const img = await loadHtmlImage(uint8ToDataUrl(mediaBytes, targetPath));
        imageCache.set(targetPath, img);
      } catch {
        // Ignore unrenderable media
      }
    }
  }

  const width = 2400;
  const height = Math.round((width * slideCy) / slideCx);
  const scaleX = width / slideCx;
  const scaleY = height / slideCy;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // 3. Render every <p:pic> and <p:sp> in exact slide z-order
  for (let i = 0; i < spTree.children.length; i++) {
    const node = spTree.children[i];
    if (node.localName !== 'pic' && node.localName !== 'sp') continue;

    const spPr = findFirstByLocalName(node, 'spPr');
    const xfrm = spPr ? findFirstByLocalName(spPr, 'xfrm') : null;
    const off = xfrm ? findFirstByLocalName(xfrm, 'off') : null;
    const ext = xfrm ? findFirstByLocalName(xfrm, 'ext') : null;
    if (!off || !ext) continue;

    const x = Number(off.getAttribute('x') || 0) * scaleX;
    const y = Number(off.getAttribute('y') || 0) * scaleY;
    const w = Number(ext.getAttribute('cx') || 0) * scaleX;
    const h = Number(ext.getAttribute('cy') || 0) * scaleY;
    const rotDeg = Number(xfrm?.getAttribute('rot') || 0) / 60000;

    if (node.localName === 'pic') {
      const blip = findFirstByLocalName(node, 'blip');
      const rId =
        blip?.getAttribute('r:embed') ||
        blip?.getAttributeNS(
          'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
          'embed'
        );
      const targetPath = rId ? relMap.get(rId) : undefined;
      const img = targetPath ? imageCache.get(targetPath) : undefined;
      if (img && w > 0 && h > 0) {
        ctx.save();
        if (rotDeg) {
          ctx.translate(x + w / 2, y + h / 2);
          ctx.rotate((rotDeg * Math.PI) / 180);
          ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
          ctx.drawImage(img, x, y, w, h);
        }
        ctx.restore();
      }
      continue;
    }

    // <p:sp> shape + text body
    if (spPr) {
      const solidFill = findFirstByLocalName(spPr, 'solidFill');
      const srgb = solidFill ? findFirstByLocalName(solidFill, 'srgbClr') : null;
      if (srgb) {
        ctx.fillStyle = `#${srgb.getAttribute('val') || '000000'}`;
        ctx.fillRect(x, y, w, h);
      }
    }

    const txBody = findFirstByLocalName(node, 'txBody');
    if (!txBody) continue;

    const bodyPr = findFirstByLocalName(txBody, 'bodyPr');
    const padL = Number(bodyPr?.getAttribute('lIns') ?? 91440) * scaleX;
    const padR = Number(bodyPr?.getAttribute('rIns') ?? 91440) * scaleX;
    const padT = Number(bodyPr?.getAttribute('tIns') ?? 45720) * scaleY;
    const maxTextW = Math.max(20, w - padL - padR);

    const paragraphs = findAllByLocalName(txBody, 'p');
    let curY = y + padT;

    for (const p of paragraphs) {
      const pPr = findFirstByLocalName(p, 'pPr');
      const algn = pPr?.getAttribute('algn') || 'l';
      const defRPr = pPr ? findFirstByLocalName(pPr, 'defRPr') : null;
      const runs = findAllByLocalName(p, 'r');
      if (runs.length === 0) {
        curY += 18 * scaleY * 12700;
        continue;
      }

      // Collect styled segments for this paragraph
      const segments: Array<{
        text: string;
        fontPx: number;
        bold: boolean;
        italic: boolean;
        color: string;
        fontFamily: string;
      }> = [];

      for (const r of runs) {
        const rPr = findFirstByLocalName(r, 'rPr') || defRPr;
        const tEl = findFirstByLocalName(r, 't');
        const text = tEl?.textContent || '';
        if (!text) continue;

        const sz = Number(rPr?.getAttribute('sz') || defRPr?.getAttribute('sz') || 1800);
        const fontPx = Math.max(8, (sz / 100) * 12700 * scaleY);
        const bold = rPr?.getAttribute('b') === '1';
        const italic = rPr?.getAttribute('i') === '1';
        const clr = rPr ? findFirstByLocalName(rPr, 'srgbClr') : null;
        const color = clr ? `#${clr.getAttribute('val') || '171412'}` : '#171412';
        const latin = rPr ? findFirstByLocalName(rPr, 'latin') : null;
        const typeface = latin?.getAttribute('typeface') || 'Georgia, serif';
        const fontFamily = `"${typeface}", Georgia, "Times New Roman", serif`;

        segments.push({ text, fontPx, bold, italic, color, fontFamily });
      }

      if (segments.length === 0) continue;

      const primary = segments[0];
      const fullText = segments.map((s) => s.text).join('');
      const lineH = primary.fontPx * 1.24;

      ctx.font = `${primary.italic ? 'italic ' : ''}${primary.bold ? '700' : '400'} ${primary.fontPx}px ${primary.fontFamily}`;
      ctx.fillStyle = primary.color;
      ctx.textBaseline = 'top';

      // Word-wrap paragraph cleanly within shape width
      const words = fullText.split(/(\s+)/);
      const lines: string[] = [];
      let line = '';
      for (const word of words) {
        const test = line + word;
        if (line && ctx.measureText(test.trimEnd()).width > maxTextW) {
          lines.push(line.trimEnd());
          line = word.trimStart();
        } else {
          line = test;
        }
      }
      if (line.trim()) lines.push(line.trimEnd());

      for (const ln of lines) {
        let drawX = x + padL;
        if (algn === 'ctr') {
          ctx.textAlign = 'center';
          drawX = x + padL + maxTextW / 2;
        } else if (algn === 'r') {
          ctx.textAlign = 'right';
          drawX = x + w - padR;
        } else {
          ctx.textAlign = 'left';
        }
        ctx.fillText(ln, drawX, curY, maxTextW);
        curY += lineH;
      }
    }
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  await downloadCertificateAsPdf(dataUrl, pdfFilename);
}
