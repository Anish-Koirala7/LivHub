import React from 'react';
import {
  FaFile, FaFilePdf, FaFileWord, FaFileExcel, FaFilePowerpoint,
  FaFileImage, FaFileVideo, FaFileAudio, FaFileCode, FaFileArchive,
  FaFileAlt, FaFileContract, FaBook, FaBookOpen, FaVideo, FaFilm,
  FaMusic, FaLink
} from 'react-icons/fa';
import { getFileIcon, getIconColor, getIconBackgroundColor, isURL } from '../utils/fileIcons';

const FileIcon = ({ filePath, category, size = 'medium', className = '' }) => {
  // If it's a URL, show link icon
  if (isURL(filePath)) {
    return (
      <div className={`w-full h-full ${className} flex items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 p-8`}>
        <FaLink className="w-full h-full text-blue-600 dark:text-blue-400" />
      </div>
    );
  }

  // If no file path, show generic file icon
  if (!filePath) {
    return (
      <div className={`w-full h-full ${className} flex items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800 p-8`}>
        <FaFile className="w-full h-full text-gray-400 dark:text-gray-600" />
      </div>
    );
  }

  // Get icon name and colors based on file extension and category
  const iconName = getFileIcon(filePath, category);
  const iconColor = getIconColor(category);
  const bgColor = getIconBackgroundColor(category);

  // Map icon names to components
  const iconComponents = {
    FaFile,
    FaFilePdf,
    FaFileWord,
    FaFileExcel,
    FaFilePowerpoint,
    FaFileImage,
    FaFileVideo,
    FaFileAudio,
    FaFileCode,
    FaFileArchive,
    FaFileAlt,
    FaFileContract,
    FaBook,
    FaBookOpen,
    FaVideo,
    FaFilm,
    FaMusic,
    FaLink,
  };

  const IconComponent = iconComponents[iconName] || FaFile;

  return (
    <div
      className={`w-full h-full ${className} flex items-center justify-center rounded-lg transition-all p-8`}
      style={{
        backgroundColor: bgColor,
      }}
    >
      <IconComponent
        className="w-full h-full transition-transform group-hover:scale-110"
        style={{ color: iconColor }}
      />
    </div>
  );
};

export default FileIcon;
