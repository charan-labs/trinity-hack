import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import zlib from 'node:zlib';

const execFileAsync = promisify(execFile);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function replaceSlidePlaceholders(
  xml: string,
  participantName: string,
  certificateId: string
): string {
  const safeName = escapeXml(participantName.trim());
  const safeId = escapeXml(certificateId.trim());

  let updated = xml;

  // Replace participant name placeholders inside slide text runs without altering any styling/layout
  updated = updated
    .replace(/\[PARTICIPANT NAME\]/gi, safeName)
    .replace(/\{\{PARTICIPANT_NAME\}\}/gi, safeName)
    .replace(/\{\{NAME\}\}/gi, safeName)
    .replace(/\[NAME\]/gi, safeName);

  // Replace Certificate ID placeholder while preserving prefix formatting (e.g. "Certificate ID :  ")
  updated = updated
    .replace(/(Certificate\s*ID\s*:\s*)([^<]+)/gi, (_match, prefix: string) => `${prefix}${safeId}`)
    .replace(/\{\{CERTIFICATE_ID\}\}/gi, safeId)
    .replace(/\[CERTIFICATE ID\]/gi, safeId)
    .replace(/TRINITY-HACK/g, safeId);

  return updated;
}

interface ParsedZipEntry {
  cdRecord: Buffer;
  lfhHeader: Buffer;
  compressedData: Buffer;
  compressionMethod: number;
  name: string;
}

/**
 * Edits ONLY ppt/slides/slide*.xml inside an uploaded .pptx archive to replace
 * the participant name and certificate ID, preserving all other entries, design,
 * formatting, layout, media, and XML structure byte-for-byte.
 */
export function editPptxPlaceholders(
  pptxBuffer: Buffer,
  participantName: string,
  certificateId: string
): Buffer {
  // Locate End of Central Directory (0x06054b50)
  let eocdOffset = -1;
  const minOffset = Math.max(0, pptxBuffer.length - 65557);
  for (let i = pptxBuffer.length - 22; i >= minOffset; i--) {
    if (pptxBuffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid PPTX file: End of Central Directory not found.');
  }

  const totalEntries = pptxBuffer.readUInt16LE(eocdOffset + 10);
  const cdSize = pptxBuffer.readUInt32LE(eocdOffset + 12);
  const cdOffset = pptxBuffer.readUInt32LE(eocdOffset + 16);
  const eocdCommentLen = pptxBuffer.readUInt16LE(eocdOffset + 20);
  const eocdComment = pptxBuffer.subarray(eocdOffset + 22, eocdOffset + 22 + eocdCommentLen);

  const entries: ParsedZipEntry[] = [];
  let pos = cdOffset;
  const cdEnd = cdOffset + cdSize;

  for (let i = 0; i < totalEntries && pos + 46 <= cdEnd; i++) {
    if (pptxBuffer.readUInt32LE(pos) !== 0x02014b50) {
      throw new Error('Invalid PPTX file: corrupt Central Directory.');
    }

    const compressionMethod = pptxBuffer.readUInt16LE(pos + 10);
    const compressedSize = pptxBuffer.readUInt32LE(pos + 20);
    const nameLen = pptxBuffer.readUInt16LE(pos + 28);
    const extraLen = pptxBuffer.readUInt16LE(pos + 30);
    const commentLen = pptxBuffer.readUInt16LE(pos + 32);
    const lfhOffset = pptxBuffer.readUInt32LE(pos + 42);

    const cdTotalLen = 46 + nameLen + extraLen + commentLen;
    const cdRecord = Buffer.from(pptxBuffer.subarray(pos, pos + cdTotalLen));
    const name = pptxBuffer.toString('utf8', pos + 46, pos + 46 + nameLen);
    pos += cdTotalLen;

    if (lfhOffset + 30 > pptxBuffer.length || pptxBuffer.readUInt32LE(lfhOffset) !== 0x04034b50) {
      throw new Error(`Invalid PPTX file: corrupt Local File Header for ${name}.`);
    }

    const lfhNameLen = pptxBuffer.readUInt16LE(lfhOffset + 26);
    const lfhExtraLen = pptxBuffer.readUInt16LE(lfhOffset + 28);
    const lfhHeaderLen = 30 + lfhNameLen + lfhExtraLen;
    const lfhHeader = Buffer.from(pptxBuffer.subarray(lfhOffset, lfhOffset + lfhHeaderLen));
    const dataStart = lfhOffset + lfhHeaderLen;
    let compressedData: Buffer = Buffer.from(
      pptxBuffer.subarray(dataStart, dataStart + compressedSize)
    );

    const isSlideXml = /^ppt\/slides\/slide\d+\.xml$/i.test(name);
    if (isSlideXml && (compressionMethod === 0 || compressionMethod === 8)) {
      const xmlBuf =
        compressionMethod === 8 ? zlib.inflateRawSync(compressedData) : compressedData;
      const originalXml = xmlBuf.toString('utf8');
      const modifiedXml = replaceSlidePlaceholders(originalXml, participantName, certificateId);

      if (modifiedXml !== originalXml) {
        const modifiedBuf = Buffer.from(modifiedXml, 'utf8');
        const newCrc = crc32(modifiedBuf);
        const recompressed =
          compressionMethod === 8 ? zlib.deflateRawSync(modifiedBuf) : modifiedBuf;

        // Clear data descriptor bit (bit 3) if set since we write exact sizes in LFH
        const lfhFlags = lfhHeader.readUInt16LE(6) & ~0x0008;
        lfhHeader.writeUInt16LE(lfhFlags, 6);
        lfhHeader.writeUInt32LE(newCrc, 14);
        lfhHeader.writeUInt32LE(recompressed.length, 18);
        lfhHeader.writeUInt32LE(modifiedBuf.length, 22);

        const cdFlags = cdRecord.readUInt16LE(8) & ~0x0008;
        cdRecord.writeUInt16LE(cdFlags, 8);
        cdRecord.writeUInt32LE(newCrc, 16);
        cdRecord.writeUInt32LE(recompressed.length, 20);
        cdRecord.writeUInt32LE(modifiedBuf.length, 24);

        compressedData = recompressed;
      }
    }

    entries.push({
      cdRecord,
      lfhHeader,
      compressedData,
      compressionMethod,
      name,
    });
  }

  // Reassemble ZIP preserving exact order and updating Central Directory LFH offsets
  const outputChunks: Buffer[] = [];
  const cdChunks: Buffer[] = [];
  let currentOffset = 0;

  for (const entry of entries) {
    entry.cdRecord.writeUInt32LE(currentOffset, 42);
    outputChunks.push(entry.lfhHeader, entry.compressedData);
    currentOffset += entry.lfhHeader.length + entry.compressedData.length;
    cdChunks.push(entry.cdRecord);
  }

  const newCdOffset = currentOffset;
  const newCdBuffer = Buffer.concat(cdChunks);

  const newEocd = Buffer.alloc(22 + eocdComment.length);
  newEocd.writeUInt32LE(0x06054b50, 0);
  newEocd.writeUInt16LE(0, 4); // disk number
  newEocd.writeUInt16LE(0, 6); // cd start disk
  newEocd.writeUInt16LE(entries.length, 8);
  newEocd.writeUInt16LE(entries.length, 10);
  newEocd.writeUInt32LE(newCdBuffer.length, 12);
  newEocd.writeUInt32LE(newCdOffset, 16);
  newEocd.writeUInt16LE(eocdComment.length, 20);
  if (eocdComment.length > 0) {
    eocdComment.copy(newEocd, 22);
  }

  return Buffer.concat([...outputChunks, newCdBuffer, newEocd]);
}

/**
 * Converts an edited PPTX buffer to PDF using LibreOffice (`soffice`) if installed.
 * Returns null when LibreOffice is unavailable so the caller can use client-side conversion.
 */
export async function convertPptxToPdfIfAvailable(pptxBuffer: Buffer): Promise<Buffer | null> {
  const candidates =
    process.platform === 'win32'
      ? [
          'soffice',
          'C:\\Program Files\\LibreOffice\\program\\soffice.exe',
          'C:\\Program Files (x86)\\LibreOffice\\program\\soffice.exe',
        ]
      : ['soffice', 'libreoffice'];

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'th-pptx-'));
  const pptxPath = path.join(tmpDir, 'certificate.pptx');
  const pdfPath = path.join(tmpDir, 'certificate.pdf');

  try {
    await fs.writeFile(pptxPath, pptxBuffer);
    for (const bin of candidates) {
      try {
        await execFileAsync(
          bin,
          ['--headless', '--norestore', '--convert-to', 'pdf', '--outdir', tmpDir, pptxPath],
          { timeout: 30000 }
        );
        const pdfBuf = await fs.readFile(pdfPath);
        if (pdfBuf.length > 0) return pdfBuf;
      } catch {
        // Try next binary candidate
      }
    }
    return null;
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
