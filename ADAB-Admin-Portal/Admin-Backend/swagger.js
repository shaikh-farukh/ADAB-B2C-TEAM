/**
 * OpenAPI 3.0 Specification & Swagger UI Handler for ADAB Admin Portal Backend
 */
const swaggerSpec = require('./swagger.json');

/**
 * Generates interactive Swagger UI HTML (with 1-Click Auto-Authorize button)
 */
function renderSwaggerHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ADAB Admin Portal — Swagger API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css" />
  <style>
    body { margin: 0; background: #f8fafc; font-family: 'Segoe UI', system-ui, sans-serif; }
    .adab-topbar {
      background: #1e1b4b;
      color: #fff;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    }
    .adab-topbar h1 { margin: 0; font-size: 16px; font-weight: 800; letter-spacing: 0.3px; }
    .adab-topbar span { font-size: 12px; color: #a5b4fc; margin-left: 10px; }
    .adab-auth-btn {
      background: #4f46e5;
      color: #fff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: background 0.15s;
    }
    .adab-auth-btn:hover { background: #4338ca; }
  </style>
</head>
<body>
  <div class="adab-topbar">
    <div>
      <h1>ADAB Admin Portal — Swagger UI <span>OpenAPI 3.0</span></h1>
    </div>
    <button class="adab-auth-btn" id="autoAuthBtn" onclick="autoAuthorizeDevToken()">
      ⚡ 1-Click Authorize (Admin Token)
    </button>
  </div>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js"></script>
  <script>
    let uiInstance = null;

    async function autoAuthorizeDevToken() {
      const btn = document.getElementById('autoAuthBtn');
      btn.textContent = 'Authorizing...';
      try {
        const res = await fetch('/api/v1/admin/dev-login', { method: 'POST' });
        const data = await res.json();
        if (data && data.token && uiInstance) {
          uiInstance.preauthorizeApiKey('bearerAuth', data.token);
          btn.textContent = '✅ Authorized with Admin JWT';
          btn.style.background = '#059669';
        }
      } catch (e) {
        btn.textContent = '❌ Auth Failed';
      }
    }

    window.onload = () => {
      uiInstance = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        persistAuthorization: true,
        responseInterceptor: (res) => {
          try {
            if (res.obj && res.obj.token && uiInstance) {
              uiInstance.preauthorizeApiKey('bearerAuth', res.obj.token);
              const btn = document.getElementById('autoAuthBtn');
              if (btn) {
                btn.textContent = '✅ Authorized with Admin JWT';
                btn.style.background = '#059669';
              }
            }
          } catch (_) {}
          return res;
        }
      });
    };
  </script>
</body>
</html>`;
}

function registerSwaggerRoutes(app) {
  app.get('/api-docs.json', (req, res) => {
    const dynamicSpec = {
      ...swaggerSpec,
      servers: [
        {
          url: `${req.protocol}://${req.get('host')}`,
          description: 'Current Admin Backend Server'
        }
      ]
    };
    res.json(dynamicSpec);
  });

  const serveUi = (req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderSwaggerHtml());
  };

  app.get('/api-docs', serveUi);
  app.get('/api-docs/', serveUi);
  app.get('/swagger', serveUi);
  app.get('/docs', serveUi);
}

module.exports = {
  swaggerSpec,
  registerSwaggerRoutes
};
