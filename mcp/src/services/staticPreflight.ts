import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  BINARY_ASSET_EXTENSIONS,
  detectEngineFromSource,
  walkGameFiles,
  type GameEngineId,
} from './gameScanner.js';

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  file?: string;
  message: string;
}

export interface BundleValidationReport {
  valid: boolean;
  gameDir: string;
  dirName: string;
  engine: GameEngineId;
  engineLabel: string;
  usesEsModules: boolean;
  fileCount: number;
  jsFileCount: number;
  binaryAssetCount: number;
  totalBytes: number;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  checks: {
    hasIndexHtml: boolean;
    relativePathsClean: boolean;
    noLocalhostUrls: boolean;
    noRootGamesPaths: boolean;
    allReferencedFilesExist: boolean;
    jsSyntaxClean: boolean;
    hasLoadingScreenForHeavyAssets: boolean;
  };
}

const LOCALHOST_RE = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?/gi;
const ROOT_GAMES_PATH_RE = /(['"`(])\/games\/[A-Za-z0-9_.\-/]+/g;

function isExternalOrSpecialUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return /^(?:https?:|\/\/|data:|blob:|mailto:|tel:|javascript:|#)/i.test(trimmed);
}

function stripQueryAndHash(ref: string): string {
  return ref.split(/[?#]/)[0].trim();
}

function checkJsSyntaxWithNode(absPath: string): string | null {
  try {
    execFileSync(process.execPath, ['--check', absPath], {
      stdio: ['ignore', 'ignore', 'pipe'],
      timeout: 5_000,
    });
    return null;
  } catch (err: unknown) {
    const stderr =
      err && typeof err === 'object' && 'stderr' in err
        ? String((err as { stderr?: Buffer | string }).stderr || '')
        : String(err);
    const firstLine = stderr
      .split('\n')
      .map((line) => line.trim())
      .find((line) => /SyntaxError|Error:/i.test(line));
    return firstLine || stderr.trim().slice(0, 240) || 'JavaScript syntax error';
  }
}

export function validateGameBundle(gameDir: string): BundleValidationReport {
  const absDir = path.resolve(gameDir);
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (!fs.existsSync(absDir) || !fs.statSync(absDir).isDirectory()) {
    errors.push({
      severity: 'error',
      code: 'MISSING_DIR',
      message: `Game directory does not exist: ${absDir}`,
    });
    return {
      valid: false,
      gameDir: absDir,
      dirName: path.basename(absDir),
      engine: 'unknown',
      engineLabel: 'Unknown',
      usesEsModules: false,
      fileCount: 0,
      jsFileCount: 0,
      binaryAssetCount: 0,
      totalBytes: 0,
      errors,
      warnings,
      checks: {
        hasIndexHtml: false,
        relativePathsClean: false,
        noLocalhostUrls: true,
        noRootGamesPaths: true,
        allReferencedFilesExist: false,
        jsSyntaxClean: false,
        hasLoadingScreenForHeavyAssets: true,
      },
    };
  }

  const files = walkGameFiles(absDir);
  const indexEntry = files.find((f) => f.relPath === 'index.html');
  const hasIndexHtml = Boolean(indexEntry);
  const jsFiles = files.filter((f) => f.ext === '.js' || f.ext === '.mjs');
  const binaryFiles = files.filter((f) => BINARY_ASSET_EXTENSIONS.has(f.ext));
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  if (!hasIndexHtml) {
    errors.push({
      severity: 'error',
      code: 'MISSING_INDEX_HTML',
      message: 'Missing required index.html at the root of the game directory.',
    });
  }

  let htmlContent = '';
  let usesEsModules = false;
  let noLocalhostUrls = true;
  let noRootGamesPaths = true;
  let allReferencedFilesExist = true;
  let jsSyntaxClean = true;

  if (indexEntry) {
    htmlContent = fs.readFileSync(indexEntry.absPath, 'utf8');
    usesEsModules = /<script\b[^>]*type\s*=\s*["']module["']/i.test(htmlContent);

    const attrRe =
      /<(script|link|img|audio|video|source)\b[^>]*?\b(src|href)\s*=\s*["']([^"']+)["'][^>]*>/gi;
    let match: RegExpExecArray | null;
    while ((match = attrRe.exec(htmlContent)) !== null) {
      const rawRef = match[3].trim();
      if (!rawRef || rawRef.startsWith('#')) continue;

      if (LOCALHOST_RE.test(rawRef)) {
        LOCALHOST_RE.lastIndex = 0;
        noLocalhostUrls = false;
        errors.push({
          severity: 'error',
          code: 'LOCALHOST_URL',
          file: 'index.html',
          message: `Hardcoded localhost URL in index.html: ${rawRef}`,
        });
        continue;
      }

      if (rawRef.startsWith('/games/')) {
        noRootGamesPaths = false;
        errors.push({
          severity: 'error',
          code: 'ROOT_GAMES_PATH',
          file: 'index.html',
          message: `Use relative paths instead of root-absolute /games/... path: ${rawRef}`,
        });
        continue;
      }

      if (isExternalOrSpecialUrl(rawRef)) continue;

      const cleanRef = stripQueryAndHash(rawRef);
      if (!cleanRef) continue;
      const targetPath = path.resolve(absDir, cleanRef.replace(/^\/+/, ''));
      if (!fs.existsSync(targetPath)) {
        allReferencedFilesExist = false;
        errors.push({
          severity: 'error',
          code: 'MISSING_REFERENCED_FILE',
          file: 'index.html',
          message: `Referenced file not found: ${cleanRef}`,
        });
      }
    }
  }

  let combinedText = htmlContent;
  for (const jsFile of jsFiles) {
    // Skip minified vendor bundles for syntax/localhost linting speed
    const isVendor = jsFile.relPath.startsWith('vendor/') || jsFile.relPath.endsWith('.min.js');
    const source = fs.readFileSync(jsFile.absPath, 'utf8');
    if (combinedText.length < 120_000) {
      combinedText += '\n' + source.slice(0, 20_000);
    }

    if (isVendor) continue;

    if (LOCALHOST_RE.test(source)) {
      LOCALHOST_RE.lastIndex = 0;
      noLocalhostUrls = false;
      errors.push({
        severity: 'error',
        code: 'LOCALHOST_URL',
        file: jsFile.relPath,
        message: `Hardcoded localhost/127.0.0.1 URL found in ${jsFile.relPath}`,
      });
    }

    if (ROOT_GAMES_PATH_RE.test(source)) {
      ROOT_GAMES_PATH_RE.lastIndex = 0;
      noRootGamesPaths = false;
      errors.push({
        severity: 'error',
        code: 'ROOT_GAMES_PATH',
        file: jsFile.relPath,
        message: `Root-absolute /games/... path found in ${jsFile.relPath}; use relative paths.`,
      });
    }

    const syntaxErr = checkJsSyntaxWithNode(jsFile.absPath);
    if (syntaxErr) {
      jsSyntaxClean = false;
      errors.push({
        severity: 'error',
        code: 'JS_SYNTAX_ERROR',
        file: jsFile.relPath,
        message: `${jsFile.relPath}: ${syntaxErr}`,
      });
    }
  }

  const heavyAssetBytes = binaryFiles.reduce((sum, f) => sum + f.size, 0);
  const hasHeavyAssets =
    heavyAssetBytes > 1_500_000 ||
    binaryFiles.some((f) => f.ext === '.glb' || f.ext === '.mp3' || f.ext === '.wav');
  const hasLoadingScreen = /loading[-_]?screen|preloader|progress[-_]?bar|LoadingManager/i.test(
    combinedText
  );

  if (hasHeavyAssets && !hasLoadingScreen) {
    warnings.push({
      severity: 'warning',
      code: 'MISSING_LOADING_SCREEN',
      message:
        'Bundle includes heavy 3D/audio assets (>1.5MB or .glb/.mp3) without a detected #loading-screen preload gate.',
    });
  }

  const { engine, engineLabel } = detectEngineFromSource(combinedText);

  return {
    valid: errors.length === 0,
    gameDir: absDir,
    dirName: path.basename(absDir),
    engine,
    engineLabel,
    usesEsModules,
    fileCount: files.length,
    jsFileCount: jsFiles.length,
    binaryAssetCount: binaryFiles.length,
    totalBytes,
    errors,
    warnings,
    checks: {
      hasIndexHtml,
      relativePathsClean: noLocalhostUrls && noRootGamesPaths && allReferencedFilesExist,
      noLocalhostUrls,
      noRootGamesPaths,
      allReferencedFilesExist,
      jsSyntaxClean,
      hasLoadingScreenForHeavyAssets: !hasHeavyAssets || hasLoadingScreen,
    },
  };
}
