/**
 * CYBER STRIKE: Neon Duel - make.fun game deliverable packager
 * Authorship: generated and structured by autonomous game agent
 */
import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function ensureDirectory(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function packageGameDeliverables(): void {
  ensureDirectory(outputDir);
  const gameSrc = join(rootDir, 'game');
  const gameDest = join(outputDir, 'game');
  cpSync(gameSrc, gameDest, { recursive: true });

  const screenshotsSrc = join(rootDir, 'screenshots');
  const screenshotsDest = join(outputDir, 'screenshots');
  ensureDirectory(screenshotsDest);
  if (existsSync(screenshotsSrc)) {
    cpSync(screenshotsSrc, screenshotsDest, { recursive: true });
  }

  const limits: DossierCaps = {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };

  const dossierManifest = buildDossier(outputDir, limits);
  writeFileSync(join(outputDir, 'dossier.json'), dossierManifest);
  console.log('Successfully generated dossier manifest for Cyber Strike');
}

packageGameDeliverables();
