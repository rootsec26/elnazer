
export interface StudentMeta {
  name: string;
  phone: string;
  email: string;
}

export async function applyStudentWatermark(
  pdfArrayBuffer: ArrayBuffer,
  student: StudentMeta
): Promise<Blob> {
  // pdf-lib is heavy (~500KB) — load it only when a watermark is actually applied.
  const { PDFDocument, rgb, degrees } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfArrayBuffer);
  const pages = pdfDoc.getPages();
  const watermarkText = `Licensed to: ${student.name} | ${student.phone || student.email} | Do Not Distribute`;

  for (const page of pages) {
    const { width, height } = page.getSize();
    page.drawText(watermarkText, {
      x: width * 0.1,
      y: height * 0.4,
      size: 18,
      color: rgb(0.8, 0.2, 0.2),
      opacity: 0.22,
      rotate: degrees(35),
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
}

export function extractGoogleDriveFileId(url: string): string | null {
  const patterns = [
    /\/file\/d\/([^/?#&]+)/,
    /id=([^&?#]+)/,
    /\/uc\?.*id=([^&?#]+)/,
    /\/open\?.*id=([^&?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function getDirectDownloadUrl(url: string): string {
  const fileId = extractGoogleDriveFileId(url);
  if (fileId) {
    return `https://drive.google.com/uc?export=download&id=${fileId}`;
  }
  return url;
}

export async function fetchPdfArrayBuffer(
  url: string,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const directUrl = getDirectDownloadUrl(url);
  const response = await fetch(directUrl, {
    signal,
    headers: { Accept: 'application/pdf' },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch PDF: ${response.status} ${response.statusText}`);
  }
  return response.arrayBuffer();
}

export async function checkPdfWatermarkEnabled(
  supabaseClient: any
): Promise<boolean> {
  try {
    const { data, error } = await supabaseClient.rpc('get_system_setting', {
      p_key: 'enable_pdf_watermark',
    });
    if (error) return false;
    return data?.value === true || data?.value === 'true';
  } catch {
    return false;
  }
}
