
import React from 'react';
import { FileText, CheckCircle, UploadCloud, XCircle, FileCode } from 'lucide-react';
import { FileData, PdfData } from '../types';

interface FileCardProps {
  label: string;
  expectedFormat: string;
  fileData: FileData | PdfData | null;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
  error?: string;
  accept?: string;
}

const FileCard: React.FC<FileCardProps> = ({ label, expectedFormat, fileData, onUpload, isLoading, error, accept = ".xlsx, .xls" }) => {
  const isPdf = accept.includes('pdf');

  return (
    <div className={`p-6 rounded-2xl border-2 transition-all duration-300 ${
      fileData ? 'border-green-200 bg-green-50' : 'border-dashed border-gray-300 bg-white hover:border-blue-400'
    }`}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl ${fileData ? 'bg-green-100' : 'bg-blue-50'}`}>
            {fileData ? (
              <CheckCircle className="w-6 h-6 text-green-600" />
            ) : isPdf ? (
              <FileCode className="w-6 h-6 text-red-600" />
            ) : (
              <FileText className="w-6 h-6 text-blue-600" />
            )}
          </div>
          <div>
            <h3 className="font-bold text-gray-800">{label}</h3>
            <p className="text-sm text-gray-500">{expectedFormat}</p>
          </div>
        </div>
      </div>

      {fileData ? (
        <div className="space-y-2">
          <div className="flex justify-between items-center bg-white p-3 rounded-lg border border-green-100">
            <span className="text-sm font-medium text-gray-700 truncate max-w-[180px]">
              {fileData.name}
            </span>
            <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">
              Ready
            </span>
          </div>
          {('date' in fileData) && fileData.date && (
            <p className="text-xs text-green-600 font-semibold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              Date detected: {fileData.date}
            </p>
          )}
        </div>
      ) : (
        <label className="cursor-pointer group">
          <div className="flex flex-col items-center justify-center py-6 border-2 border-dashed border-gray-200 rounded-xl group-hover:bg-blue-50/50 transition-colors">
            <UploadCloud className="w-8 h-8 text-gray-400 group-hover:text-blue-500 mb-2" />
            <span className="text-sm text-gray-600">Click to upload or drag & drop</span>
          </div>
          <input 
            type="file" 
            className="hidden" 
            accept={accept} 
            onChange={onUpload}
            disabled={isLoading}
          />
        </label>
      )}

      {error && (
        <div className="mt-3 flex items-center gap-2 text-red-600 text-sm animate-pulse">
          <XCircle className="w-4 h-4" />
          {error}
        </div>
      )}
    </div>
  );
};

export default FileCard;
