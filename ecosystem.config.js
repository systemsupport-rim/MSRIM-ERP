module.exports = {
  apps: [
    {
      name: 'msrim-erp',
      script: 'backend/server.js',
      cwd: 'G:\\Website and software\\MSRIM ERP',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production',
        PORT: 5000,
        JWT_SECRET: 'msrim-digital-campus-secret-2024'
      },
      error_file: 'logs/erp-error.log',
      out_file: 'logs/erp-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss'
    }
  ]
};
