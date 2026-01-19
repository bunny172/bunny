
import * as XLSX from 'xlsx';
import { FileData, MappingResult } from '../types';

export async function parseExcel(file: File): Promise<FileData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: 'binary' });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json = XLSX.utils.sheet_to_json(sheet);
        
        const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
        const columns: string[] = [];
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const address = XLSX.utils.encode_col(C) + '1';
          const cell = sheet[address];
          if (cell) columns.push(cell.v);
        }

        const dateMatch = file.name.match(/(\d{2}\.\d{2}\.\d{4})/);
        const date = dateMatch ? dateMatch[0] : undefined;

        resolve({
          name: file.name,
          data: json,
          columns,
          date
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = reject;
    reader.readAsBinaryString(file);
  });
}

export function extractDataFromRow(rawString: string): { serial: string; order: string } | null {
  const regex = /(\d+)[\-= ]+([\d\w]+_1)/;
  const match = rawString.match(regex);
  
  if (match) {
    return {
      serial: match[1],
      order: match[2]
    };
  }
  
  if (rawString.includes('_1')) {
     return { serial: '000', order: rawString };
  }

  return null;
}

export function generateMappingFile(
  results: MappingResult[], 
  dateStr: string
): void {
  const wsData = results.map(r => ({
    'Page_No': r.pageNo,
    'Order_No': r.orderNumber,
    'Serial_No': r.serialNumber
  }));

  const ws = XLSX.utils.json_to_sheet(wsData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "AuditMapping");
  
  const fileName = `Audit_Report_${dateStr}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
