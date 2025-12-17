const https = require('https');
const http = require('http');

class MetadataFetcher {
  /**
   * Fetch metadata from a URL
   * @param {string} url - The URL to fetch metadata from
   * @returns {Promise<{title: string, thumbnail: string, description: string}>}
   */
  static async fetchMetadata(url) {
    try {
      // Detect platform and use specialized fetcher
      if (url.includes('youtube.com') || url.includes('youtu.be')) {
        return await this.fetchYouTubeMetadata(url);
      } else if (url.includes('udemy.com')) {
        return await this.fetchUdemyMetadata(url);
      } else if (url.includes('imdb.com')) {
        return await this.fetchIMDbMetadata(url);
      } else {
        // Generic OpenGraph metadata fetch
        return await this.fetchOpenGraphMetadata(url);
      }
    } catch (error) {
      console.error('Error fetching metadata:', error);
      return {
        title: this.extractTitleFromURL(url),
        thumbnail: '',
        description: '',
      };
    }
  }

  /**
   * Extract title from URL as fallback
   */
  static extractTitleFromURL(url) {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      const lastPart = pathname.split('/').filter(p => p).pop() || urlObj.hostname;
      return decodeURIComponent(lastPart)
        .replace(/[-_]/g, ' ')
        .replace(/\.[^.]+$/, '')
        .trim();
    } catch {
      return 'Untitled Resource';
    }
  }

  /**
   * Fetch YouTube video metadata
   */
  static async fetchYouTubeMetadata(url) {
    try {
      const videoId = this.extractYouTubeVideoId(url);
      if (!videoId) throw new Error('Invalid YouTube URL');

      const html = await this.fetchHTML(`https://www.youtube.com/watch?v=${videoId}`);
      
      const title = this.extractMetaTag(html, 'name="title"') || 
                   this.extractMetaTag(html, 'property="og:title"') ||
                   'YouTube Video';
      
      const thumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
      
      const description = this.extractMetaTag(html, 'name="description"') ||
                         this.extractMetaTag(html, 'property="og:description"') ||
                         '';

      return { title, thumbnail, description };
    } catch (error) {
      console.error('YouTube metadata fetch failed:', error);
      return {
        title: 'YouTube Video',
        thumbnail: '',
        description: '',
      };
    }
  }

  /**
   * Extract YouTube video ID from various URL formats
   */
  static extractYouTubeVideoId(url) {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
    ];

    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  }

  /**
   * Fetch Udemy course metadata
   */
  static async fetchUdemyMetadata(url) {
    try {
      const html = await this.fetchHTML(url);
      
      const title = this.extractMetaTag(html, 'property="og:title"') || 'Udemy Course';
      const thumbnail = this.extractMetaTag(html, 'property="og:image"') || '';
      const description = this.extractMetaTag(html, 'property="og:description"') || '';

      return { title, thumbnail, description };
    } catch (error) {
      console.error('Udemy metadata fetch failed:', error);
      return {
        title: 'Udemy Course',
        thumbnail: '',
        description: '',
      };
    }
  }

  /**
   * Fetch IMDb metadata
   */
  static async fetchIMDbMetadata(url) {
    try {
      const html = await this.fetchHTML(url);
      
      const title = this.extractMetaTag(html, 'property="og:title"') || 'IMDb Title';
      const thumbnail = this.extractMetaTag(html, 'property="og:image"') || '';
      const description = this.extractMetaTag(html, 'property="og:description"') || '';

      return { title, thumbnail, description };
    } catch (error) {
      console.error('IMDb metadata fetch failed:', error);
      return {
        title: 'IMDb Title',
        thumbnail: '',
        description: '',
      };
    }
  }

  /**
   * Fetch generic OpenGraph metadata
   */
  static async fetchOpenGraphMetadata(url) {
    try {
      const html = await this.fetchHTML(url);
      
      const title = this.extractMetaTag(html, 'property="og:title"') ||
                   this.extractMetaTag(html, 'name="title"') ||
                   this.extractTitleTag(html) ||
                   this.extractTitleFromURL(url);
      
      const thumbnail = this.extractMetaTag(html, 'property="og:image"') ||
                       this.extractMetaTag(html, 'name="image"') ||
                       '';
      
      const description = this.extractMetaTag(html, 'property="og:description"') ||
                         this.extractMetaTag(html, 'name="description"') ||
                         '';

      return { title, thumbnail, description };
    } catch (error) {
      console.error('Generic metadata fetch failed:', error);
      return {
        title: this.extractTitleFromURL(url),
        thumbnail: '',
        description: '',
      };
    }
  }

  /**
   * Fetch HTML content from a URL
   */
  static fetchHTML(url) {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const client = urlObj.protocol === 'https:' ? https : http;
      
      const options = {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        },
        timeout: 10000,
      };

      const req = client.get(url, options, (res) => {
        let data = '';

        // Follow redirects
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return this.fetchHTML(res.headers.location).then(resolve).catch(reject);
        }

        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }

        res.on('data', (chunk) => {
          data += chunk;
          // Stop after getting enough data (first 50KB should have all meta tags)
          if (data.length > 50000) {
            req.destroy();
            resolve(data);
          }
        });

        res.on('end', () => resolve(data));
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Request timeout'));
      });
    });
  }

  /**
   * Extract content from meta tag
   */
  static extractMetaTag(html, attribute) {
    const regex = new RegExp(`<meta\\s+${attribute}\\s+content=["']([^"']+)["']`, 'i');
    const match = html.match(regex);
    if (match) return this.decodeHTML(match[1]);

    // Try reverse order (content first)
    const regex2 = new RegExp(`<meta\\s+content=["']([^"']+)["']\\s+${attribute}`, 'i');
    const match2 = html.match(regex2);
    return match2 ? this.decodeHTML(match2[1]) : null;
  }

  /**
   * Extract title from <title> tag
   */
  static extractTitleTag(html) {
    const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    return match ? this.decodeHTML(match[1].trim()) : null;
  }

  /**
   * Decode HTML entities
   */
  static decodeHTML(text) {
    return text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/&nbsp;/g, ' ')
      .trim();
  }
}

module.exports = MetadataFetcher;
