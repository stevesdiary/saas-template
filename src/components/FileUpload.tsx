import React, { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import { uploadFile } from '../services/api';

interface FileUploadProps {
  onUploadSuccess: () => void;
}

const FileUpload: React.FC<FileUploadProps> = ({ onUploadSuccess }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [uploadMessage, setUploadMessage] = useState('');

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setUploading(true);
    setUploadStatus('idle');
    setUploadMessage('');

    try {
      const result = await uploadFile(file);
      setUploadStatus('success');
      setUploadMessage(`Successfully processed ${result.data.transactionCount} transactions`);
      onUploadSuccess();
    } catch (error: any) {
      setUploadStatus('error');
      setUploadMessage(error.message || 'Failed to process file');
    } finally {
      setUploading(false);
    }
  }, [onUploadSuccess]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'text/csv': ['.csv']
    },
    multiple: false,
    disabled: uploading
  });

  return (
    <div className="max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900 mb-4">
          Upload Your Bank Statement
        </h2>
        <p className="text-lg text-gray-600 max-w-2xl mx-auto">
          Upload your bank statement in PDF or CSV format to automatically extract and analyze your expenses.
          Get detailed insights into your spending patterns and make better financial decisions.
        </p>
      </div>

      {/* Upload Area */}
      <div
        {...getRootProps()}
        className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-200 cursor-pointer ${
          isDragActive
            ? 'border-blue-400 bg-blue-50'
            : uploading
            ? 'border-gray-300 bg-gray-50 cursor-not-allowed'
            : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'
        }`}
      >
        <input {...getInputProps()} />
        
        <div className="flex flex-col items-center space-y-4">
          {uploading ? (
            <div className="p-4 bg-blue-100 rounded-full">
              <Loader className="h-8 w-8 text-blue-600 animate-spin" />
            </div>
          ) : (
            <div className="p-4 bg-gradient-to-r from-blue-100 to-purple-100 rounded-full">
              <Upload className="h-8 w-8 text-blue-600" />
            </div>
          )}
          
          <div>
            <p className="text-xl font-semibold text-gray-900 mb-2">
              {uploading
                ? 'Processing your file...'
                : isDragActive
                ? 'Drop your file here'
                : 'Drop your statement here or click to browse'
              }
            </p>
            <p className="text-sm text-gray-500">
              Supports PDF and CSV files up to 10MB
            </p>
          </div>
        </div>

        {uploading && (
          <div className="absolute inset-0 bg-white/50 backdrop-blur-sm rounded-xl flex items-center justify-center">
            <div className="text-center">
              <Loader className="h-8 w-8 text-blue-600 animate-spin mx-auto mb-2" />
              <p className="text-sm text-gray-600">Analyzing transactions...</p>
            </div>
          </div>
        )}
      </div>

      {/* Status Messages */}
      {uploadStatus !== 'idle' && (
        <div className={`mt-6 p-4 rounded-lg flex items-center space-x-3 ${
          uploadStatus === 'success' 
            ? 'bg-green-50 text-green-800 border border-green-200' 
            : 'bg-red-50 text-red-800 border border-red-200'
        }`}>
          {uploadStatus === 'success' ? (
            <CheckCircle className="h-5 w-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
          )}
          <p className="text-sm font-medium">{uploadMessage}</p>
        </div>
      )}

      {/* Supported Formats */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white/60 backdrop-blur-sm rounded-lg p-6 border border-gray-200/50">
          <div className="flex items-center space-x-3 mb-4">
            <FileText className="h-6 w-6 text-red-500" />
            <h3 className="font-semibold text-gray-900">PDF Statements</h3>
          </div>
          <p className="text-sm text-gray-600 mb-3">
            Upload your bank statement PDF files. Our system can extract transaction data from most standard bank statement formats.
          </p>
          <ul className="text-xs text-gray-500 space-y-1">
            <li>• Works with most major banks</li>
            <li>• Automatically extracts dates, amounts, and descriptions</li>
            <li>• Supports multi-page statements</li>
          </ul>
        </div>

        <div className="bg-white/60 backdrop-blur-sm rounded-lg p-6 border border-gray-200/50">
          <div className="flex items-center space-x-3 mb-4">
            <FileText className="h-6 w-6 text-green-500" />
            <h3 className="font-semibold text-gray-900">CSV Files</h3>
          </div>
          <p className="text-sm text-gray-600 mb-3">
            Upload CSV files exported from your banking platform for the most accurate transaction parsing.
          </p>
          <ul className="text-xs text-gray-500 space-y-1">
            <li>• Higher accuracy than PDF parsing</li>
            <li>• Supports various CSV formats</li>
            <li>• Includes balance information when available</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default FileUpload;