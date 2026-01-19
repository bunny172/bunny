
export interface FileData {
  name: string;
  data: any[];
  columns: string[];
  date?: string;
}

export interface PdfData {
  name: string;
  file: File;
}

export interface MappingResult {
  pageNo: number | string; // Reflects actual PDF page or "Not Found"
  serialNumber: string;    // From Excel or "Not Found"
  orderNumber: string;
  actualPdfPage?: number; 
  status: 'Matched' | 'PDF Only (Excel Missing)' | 'Excel Only (PDF Missing)';
}

export enum FileType {
  DATE_WISE = 'DATE_WISE',
  PDF_MASTER = 'PDF_MASTER'
}
