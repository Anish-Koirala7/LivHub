// HTTP server for browser extension communication
const http = require('http');

class ExtensionServer {
  constructor(db, port = 3001) {
    this.db = db;
    this.port = port;
    this.server = null;
  }

  start() {
    this.server = http.createServer((req, res) => {
      // Enable CORS for localhost
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

      // Handle preflight
      if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
      }

      // Parse URL
      const url = new URL(req.url, `http://localhost:${this.port}`);

      // Handle routes
      if (url.pathname === '/ping' && req.method === 'GET') {
        this.handlePing(req, res);
      } else if (url.pathname === '/api/add-resource' && req.method === 'POST') {
        this.handleAddResource(req, res);
      } else {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Not found' }));
      }
    });

    this.server.on('error', (error) => {
      console.error('Extension server error:', error.message);
    });

    this.server.listen(this.port, () => {
      console.log(`Extension server running on http://localhost:${this.port}`);
    });
  }

  stop() {
    if (this.server) {
      this.server.close(() => {
        console.log('Extension server stopped');
      });
    }
  }

  handlePing(req, res) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', app: 'ResourceHub' }));
  }

  async handleAddResource(req, res) {
    let body = '';

    req.on('data', chunk => {
      body += chunk.toString();
    });

    req.on('end', async () => {
      try {
        const resourceData = JSON.parse(body);

        // Validate required fields
        if (!resourceData.title || !resourceData.url) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Missing required fields: title and url' }));
          return;
        }

        // Map extension data to database schema
        // Database expects: type, source_type, source_path (not url!)
        const resource = {
          title: resourceData.title,
          type: 'url', // Required field - all web resources are type 'url'
          source_type: 'extension', // Where it came from
          source_path: resourceData.url, // The actual URL
          category: resourceData.category || 'article',
          status: resourceData.status || 'want_to_start',
          progress: 0,
          notes: '',
          rating: null,
          metadata: ''
        };
        
        // Only add optional fields if they have values
        if (resourceData.thumbnail_url) {
          resource.thumbnail_url = resourceData.thumbnail_url;
        } else {
          resource.thumbnail_url = '';
        }
        
        if (resourceData.description) {
          resource.metadata = JSON.stringify({ description: resourceData.description });
        }
        
        if (resourceData.tags && resourceData.tags.length > 0) {
          resource.tags = resourceData.tags;
        }

        const newResourceId = await this.db.createResource(resource);

        // Track history
        await this.db.addResourceHistory(newResourceId, 'created', {
          category: resource.category,
          source: 'browser-extension'
        });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: 'Resource saved successfully!',
          resourceId: newResourceId
        }));

      } catch (error) {
        console.error('Error saving resource from extension:', error);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: false,
          error: 'Failed to save resource',
          details: error.message
        }));
      }
    });
  }
}

module.exports = ExtensionServer;
