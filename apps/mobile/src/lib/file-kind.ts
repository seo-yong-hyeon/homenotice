/** 첨부파일 이름의 확장자로 종류를 쉬운 말로 알려 준다. */
export type FileKind = { label: string; isHwp: boolean };

const KINDS: Record<string, string> = {
  hwp: '한글 문서',
  hwpx: '한글 문서',
  pdf: 'PDF',
  jpg: '그림',
  jpeg: '그림',
  png: '그림',
  gif: '그림',
  xls: '엑셀',
  xlsx: '엑셀',
  doc: '워드',
  docx: '워드',
  ppt: '파워포인트',
  pptx: '파워포인트',
  zip: '압축 파일',
};

export function fileKind(name: string): FileKind | null {
  const m = /\.([a-z0-9]+)\s*$/i.exec(name);
  if (!m) return null;
  const ext = m[1].toLowerCase();
  const label = KINDS[ext];
  return label ? { label, isHwp: ext === 'hwp' || ext === 'hwpx' } : null;
}
