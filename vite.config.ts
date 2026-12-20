import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';

function downloadableAppPlugin(): Plugin {
  const htmlFileName = 'Mastering-English-180-App.html';
  const apkFileName = 'Mastering-English-180.apk';
  const apkArtifactPath = path.resolve(__dirname, 'build-artifacts', apkFileName);

  return {
    name: 'downloadable-app-artifacts',
    configureServer(server) {
      server.middlewares.use(`/${apkFileName}`, (_req, res, next) => {
        if (fs.existsSync(apkArtifactPath)) {
          const stat = fs.statSync(apkArtifactPath);
          res.statusCode = 200;
          res.setHeader(
            'Content-Type',
            'application/vnd.android.package-archive'
          );
          res.setHeader('Content-Length', stat.size);
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="${apkFileName}"`
          );
          res.setHeader('Cache-Control', 'no-store');
          fs.createReadStream(apkArtifactPath).pipe(res);
          return;
        }
        next();
      });

      server.middlewares.use(`/${htmlFileName}`, (_req, res, next) => {
        const builtPath = path.resolve(__dirname, 'dist', htmlFileName);
        if (fs.existsSync(builtPath)) {
          const content = fs.readFileSync(builtPath);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.setHeader(
            'Content-Disposition',
            `attachment; filename="${htmlFileName}"`
          );
          res.setHeader('Cache-Control', 'no-store');
          res.end(content);
          return;
        }
        next();
      });
    },
    closeBundle(error?: Error): void {
      if (error) return;
      const distDir = path.resolve(__dirname, 'dist');
      const indexHtmlPath = path.resolve(distDir, 'index.html');
      if (!fs.existsSync(indexHtmlPath)) return;

      // Copy compiled Android APK into dist/ for static/production hosting
      if (fs.existsSync(apkArtifactPath)) {
        fs.copyFileSync(apkArtifactPath, path.resolve(distDir, apkFileName));
      }

      // Generate standalone single-file HTML bundle
      let html = fs.readFileSync(indexHtmlPath, 'utf-8');

      html = html.replace(
        /<link\s+rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi,
        (match, href: string) => {
          const cleanPath = href.replace(/^\//, '');
          const cssPath = path.resolve(distDir, cleanPath);
          if (!fs.existsSync(cssPath)) return match;
          const cssContent = fs.readFileSync(cssPath, 'utf-8');
          return `<style>\n${cssContent}\n</style>`;
        }
      );

      html = html.replace(
        /<script\s+type="module"[^>]*src="([^"]+)"[^>]*><\/script>/gi,
        (match, src: string) => {
          const cleanPath = src.replace(/^\//, '');
          const jsPath = path.resolve(distDir, cleanPath);
          if (!fs.existsSync(jsPath)) return match;
          const jsContent = fs
            .readFileSync(jsPath, 'utf-8')
            .replace(/<\/script>/gi, '<\\/script>');
          return `<script type="module">\n${jsContent}\n</script>`;
        }
      );

      const svgIconPath = path.resolve(distDir, 'icon.svg');
      if (fs.existsSync(svgIconPath)) {
        const svgBase64 = fs.readFileSync(svgIconPath).toString('base64');
        html = html.replace(
          /<link\s+rel="icon"[^>]*href="\/icon\.svg"[^>]*>/i,
          `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${svgBase64}" />`
        );
      }

      fs.writeFileSync(path.resolve(distDir, htmlFileName), html, 'utf-8');
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      downloadableAppPlugin(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
