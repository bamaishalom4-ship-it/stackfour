import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ZIP_PATH = path.join(ROOT, 'stack-four-crazygames.zip');

const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const SHOULD_ZIP = process.argv.includes('--zip') || process.env.ZIP === 'true';
const FONTS_SRC_DIR = path.join(ROOT, 'assets', 'crazygames-fonts');

// Only include essential runtime assets for CrazyGames (keeps initial download minimal, strictly relative paths)
const RUNTIME_ASSETS = [
  'style.css',
  'platform.js',
  'game.js',
  'icon-192.png',
  'favicon.png',
  'apple-touch-icon.png'
];

function cleanDir(dir) {
  if (fs.existsSync(dir)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  fs.mkdirSync(dir, { recursive: true });
}

function buildCrazyGamesHtml(rawHtml) {
  let html = rawHtml;

  // Mark document for CrazyGames platform styles & runtime behaviour
  html = html.replace(
    /<html\s+lang="en"/i,
    '<html lang="en" data-platform="crazygames"'
  );

  // Remove main-domain canonical, Open Graph, Twitter, and PWA manifest tags (not needed on CrazyGames portal)
  html = html.replace(/<!-- Canonical, Open Graph & Twitter Card -->[\s\S]*?(?=<!-- PWA Manifest & App Icons -->)/, '');
  html = html.replace(/<link\s+rel="manifest"[^>]*>\s*/gi, '');

  // Replace Google Fonts CDN links with bundled self-hosted OFL woff2 stylesheet (zero external font requests)
  html = html.replace(
    /<!-- Fonts:[\s\S]*?<link[^>]*fonts\.googleapis\.com\/css2[^>]*rel="stylesheet">\s*/i,
    '<!-- Self-hosted OFL woff2 Fonts (CrazyGames build target only) -->\n  <link rel="stylesheet" href="./fonts.css">\n\n  '
  );

  // Remove PeerJS external CDN script (Online room multiplayer is disabled on CrazyGames)
  html = html.replace(
    /\s*<!-- PeerJS[^>]*-->\s*<script[^>]*peerjs[^>]*><\/script>/i,
    ''
  );

  // Remove external social links block from Credit card on CrazyGames
  html = html.replace(
    /\s*<div class="credit-links">[\s\S]*?<\/div>/i,
    ''
  );

  // Update More tab Version subtitle (remove "PWA" on CrazyGames build)
  html = html.replace(
    '<span>Stack Four Tabletop Arcade PWA</span>',
    '<span>Stack Four Tabletop Arcade</span>'
  );

  // Strip cache-busting query strings on local PNGs so relative asset filenames resolve cleanly everywhere
  html = html.replace(/(\.\/[a-z0-9_-]+\.png)\?v=\d+/gi, '$1');

  // Inject platform flag + CrazyGames SDK v3 script (hosted by CrazyGames, never self-hosted) right before </head>
  const sdkBlock = [
    '  <!-- CrazyGames Platform Flag & Official SDK v3 (CrazyGames build target only) -->',
    '  <script>window.__STACKFOUR_PLATFORM__ = "crazygames";</script>',
    `  <script src="${CRAZYGAMES_SDK_URL}"></script>`,
    '</head>'
  ].join('\n');

  html = html.replace('</head>', sdkBlock);

  // Validate: ensure zero absolute leading-slash local paths like href="/..." or src="/..."
  const absMatch = html.match(/(?:href|src)="\/(?!\/)[^"]*"/g);
  if (absMatch) {
    throw new Error(`Found disallowed absolute paths in dist/index.html: ${absMatch.join(', ')}`);
  }

  return html;
}

function copyCrazyGamesFonts() {
  const srcCss = path.join(FONTS_SRC_DIR, 'fonts.css');
  const srcFonts = path.join(FONTS_SRC_DIR, 'fonts');
  if (!fs.existsSync(srcCss) || !fs.existsSync(srcFonts)) {
    throw new Error('Missing self-hosted CrazyGames fonts in assets/crazygames-fonts/');
  }

  let bytes = 0;
  const destCss = path.join(DIST, 'fonts.css');
  fs.copyFileSync(srcCss, destCss);
  bytes += fs.statSync(destCss).size;

  const destFonts = path.join(DIST, 'fonts');
  fs.mkdirSync(destFonts, { recursive: true });
  for (const dirent of fs.readdirSync(srcFonts, { withFileTypes: true })) {
    if (!dirent.isFile() || !dirent.name.endsWith('.woff2')) continue;
    const src = path.join(srcFonts, dirent.name);
    const dest = path.join(destFonts, dirent.name);
    fs.copyFileSync(src, dest);
    bytes += fs.statSync(dest).size;
  }
  return bytes;
}

function validateNoExternalHttpsUrls(distFiles) {
  const textExts = new Set(['.html', '.css', '.js']);
  const disallowed = [];
  for (const { rel, full } of distFiles) {
    if (!textExts.has(path.extname(rel).toLowerCase())) continue;
    const content = fs.readFileSync(full, 'utf8');
    const matches = content.match(/https:\/\/[^\s"'`<>)]+/g) || [];
    for (const url of matches) {
      if (url !== CRAZYGAMES_SDK_URL) {
        disallowed.push(`${rel}: ${url}`);
      }
    }
  }
  if (disallowed.length > 0) {
    throw new Error(`Found disallowed https:// URLs in dist/:\n  ${disallowed.join('\n  ')}`);
  }
}

/* ==================== ZERO-DEPENDENCY ZIP WRITER (no wrapping subfolder) ==================== */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function collectFiles(baseDir, currentDir = baseDir) {
  const entries = [];
  for (const dirent of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, dirent.name);
    if (dirent.isDirectory()) {
      entries.push(...collectFiles(baseDir, full));
    } else if (dirent.isFile()) {
      const rel = path.relative(baseDir, full).split(path.sep).join('/');
      entries.push({ rel, full });
    }
  }
  return entries;
}

function createZipFromDir(sourceDir, outZipPath) {
  const files = collectFiles(sourceDir);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  const now = new Date();
  const dosTime = ((now.getHours() & 0x1f) << 11) | ((now.getMinutes() & 0x3f) << 5) | ((now.getSeconds() >> 1) & 0x1f);
  const dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) | (((now.getMonth() + 1) & 0x0f) << 5) | (now.getDate() & 0x1f);

  for (const { rel, full } of files) {
    const raw = fs.readFileSync(full);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = compressed.length < raw.length;
    const payload = useDeflate ? compressed : raw;
    const method = useDeflate ? 8 : 0;
    const checksum = crc32(raw);
    const nameBuf = Buffer.from(rel, 'utf8');

    // Local File Header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, payload);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const zipBuf = Buffer.concat([...localParts, centralDirBuf, eocd]);
  fs.writeFileSync(outZipPath, zipBuf);
  return { fileCount: files.length, zipBytes: zipBuf.length, files: files.map((f) => f.rel) };
}

function main() {
  cleanDir(DIST);

  const rawIndex = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const cgIndex = buildCrazyGamesHtml(rawIndex);
  fs.writeFileSync(path.join(DIST, 'index.html'), cgIndex, 'utf8');

  let totalRawBytes = Buffer.byteLength(cgIndex, 'utf8');
  for (const rel of RUNTIME_ASSETS) {
    const src = path.join(ROOT, rel);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required asset: ${rel}`);
    }
    const dest = path.join(DIST, rel);
    fs.copyFileSync(src, dest);
    totalRawBytes += fs.statSync(dest).size;
  }

  totalRawBytes += copyCrazyGamesFonts();

  const distFiles = collectFiles(DIST);
  validateNoExternalHttpsUrls(distFiles);
  console.log(`Built CrazyGames dist/ (${distFiles.length} files, ${(totalRawBytes / 1024).toFixed(1)} KB uncompressed):`);
  distFiles.forEach((f) => console.log(`  - ${f.rel}`));

  if (SHOULD_ZIP) {
    const { fileCount, zipBytes } = createZipFromDir(DIST, ZIP_PATH);
    console.log(`\nCreated ${path.basename(ZIP_PATH)}: ${fileCount} files, ${(zipBytes / 1024).toFixed(1)} KB (${zipBytes} bytes)`);
    if (zipBytes > 20 * 1024 * 1024) {
      throw new Error('Zip exceeds CrazyGames 20MB initial download limit!');
    }
    if (fileCount >= 1500) {
      throw new Error('Zip exceeds CrazyGames 1500 file limit!');
    }
  }
}

main();
