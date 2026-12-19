const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class ThumbnailManager {
  constructor(dbPath) {
    this.dbPath = dbPath;
    this.thumbnailDir = path.join(path.dirname(dbPath), 'thumbnails');
    this.ensureDirectoryExists();
  }

  ensureDirectoryExists() {
    if (!fs.existsSync(this.thumbnailDir)) {
      fs.mkdirSync(this.thumbnailDir, { recursive: true });
      console.log('Created thumbnails directory:', this.thumbnailDir);
    }
  }

  /**
   * Validate thumbnail file
   * @param {string} filePath - Path to the file to validate
   * @returns {Object} - { valid: boolean, error?: string }
   */
  validateThumbnail(filePath) {
    // Check if file exists
    if (!fs.existsSync(filePath)) {
      return { valid: false, error: 'File does not exist' };
    }

    // Check file size (max 2MB)
    const stats = fs.statSync(filePath);
    const maxSize = 2 * 1024 * 1024; // 2MB in bytes
    if (stats.size > maxSize) {
      return { valid: false, error: 'File size exceeds 2MB limit' };
    }

    // Check file extension
    const ext = path.extname(filePath).toLowerCase();
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    if (!allowedExtensions.includes(ext)) {
      return { valid: false, error: 'Invalid file type. Allowed: JPG, PNG, WebP, GIF' };
    }

    return { valid: true };
  }

  /**
   * Upload thumbnail for a resource
   * @param {number} resourceId - Resource ID
   * @param {string} sourcePath - Source file path
   * @returns {Promise<string>} - Relative path to the stored thumbnail
   */
  async uploadThumbnail(resourceId, sourcePath) {
    // Validate file
    const validation = this.validateThumbnail(sourcePath);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // Delete existing thumbnail for this resource
    await this.removeThumbnail(resourceId);

    // Generate unique filename
    const timestamp = Date.now();
    const ext = path.extname(sourcePath);
    const filename = `resource_${resourceId}_thumb_${timestamp}${ext}`;
    const destPath = path.join(this.thumbnailDir, filename);

    // Copy file
    try {
      fs.copyFileSync(sourcePath, destPath);
      console.log('Thumbnail uploaded:', filename);
    } catch (error) {
      console.error('Failed to copy thumbnail:', error);
      throw new Error('Failed to copy thumbnail file');
    }

    // Return relative path (for storage in database)
    return `thumbnails/${filename}`;
  }

  /**
   * Remove thumbnail for a resource
   * @param {number} resourceId - Resource ID
   * @returns {Promise<boolean>} - Success status
   */
  async removeThumbnail(resourceId) {
    try {
      // Find all thumbnails for this resource
      const files = fs.readdirSync(this.thumbnailDir);
      const pattern = `resource_${resourceId}_thumb_`;
      
      let deleted = false;
      files.forEach(file => {
        if (file.startsWith(pattern)) {
          const filePath = path.join(this.thumbnailDir, file);
          try {
            fs.unlinkSync(filePath);
            console.log('Deleted thumbnail:', file);
            deleted = true;
          } catch (error) {
            console.error('Failed to delete thumbnail:', file, error);
          }
        }
      });

      return deleted;
    } catch (error) {
      console.error('Error removing thumbnail:', error);
      return false;
    }
  }

  /**
   * Verify if thumbnail file exists
   * @param {string} thumbnailPath - Relative path to thumbnail
   * @returns {boolean} - True if file exists
   */
  verifyThumbnailExists(thumbnailPath) {
    if (!thumbnailPath) return false;
    
    const fullPath = path.join(path.dirname(this.dbPath), thumbnailPath);
    return fs.existsSync(fullPath);
  }

  /**
   * Get absolute path for thumbnail
   * @param {string} thumbnailPath - Relative path to thumbnail
   * @returns {string} - Absolute path
   */
  getAbsolutePath(thumbnailPath) {
    if (!thumbnailPath) return null;
    return path.join(path.dirname(this.dbPath), thumbnailPath);
  }

  /**
   * Clean up orphaned thumbnails (files without corresponding resources)
   * @param {Function} getResourceIds - Function that returns array of all resource IDs
   * @returns {Promise<number>} - Number of files deleted
   */
  async cleanupOrphans(getResourceIds) {
    try {
      const files = fs.readdirSync(this.thumbnailDir);
      const resourceIds = await getResourceIds();
      const resourceIdSet = new Set(resourceIds.map(id => String(id)));

      let deletedCount = 0;

      files.forEach(file => {
        // Extract resource ID from filename (format: resource_123_thumb_timestamp.ext)
        const match = file.match(/^resource_(\d+)_thumb_/);
        if (match) {
          const resourceId = match[1];
          if (!resourceIdSet.has(resourceId)) {
            // Resource doesn't exist, delete thumbnail
            const filePath = path.join(this.thumbnailDir, file);
            try {
              fs.unlinkSync(filePath);
              console.log('Deleted orphaned thumbnail:', file);
              deletedCount++;
            } catch (error) {
              console.error('Failed to delete orphaned thumbnail:', file, error);
            }
          }
        }
      });

      if (deletedCount > 0) {
        console.log(`Cleanup complete: Deleted ${deletedCount} orphaned thumbnails`);
      }

      return deletedCount;
    } catch (error) {
      console.error('Error during thumbnail cleanup:', error);
      return 0;
    }
  }

  /**
   * Get storage info
   * @returns {Object} - Storage statistics
   */
  getStorageInfo() {
    try {
      const files = fs.readdirSync(this.thumbnailDir);
      let totalSize = 0;
      let count = 0;

      files.forEach(file => {
        const filePath = path.join(this.thumbnailDir, file);
        try {
          const stats = fs.statSync(filePath);
          totalSize += stats.size;
          count++;
        } catch (error) {
          // Skip files that can't be read
        }
      });

      return {
        count,
        totalSize,
        totalSizeMB: (totalSize / (1024 * 1024)).toFixed(2),
        directory: this.thumbnailDir
      };
    } catch (error) {
      console.error('Error getting storage info:', error);
      return { count: 0, totalSize: 0, totalSizeMB: '0.00', directory: this.thumbnailDir };
    }
  }
}

module.exports = ThumbnailManager;
