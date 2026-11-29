// Fighting Game Bundle Publisher
import * as fileSystem from 'node:fs';
import * as pathSystem from 'node:path';
import * as urlSystem from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

interface BundlePipelineOptions {
  sourceDirectory: string;
  targetDirectory: string;
}

class GameBundlePublisher {
  private readonly sourceDir: string;
  private readonly targetDir: string;

  constructor(opts: BundlePipelineOptions) {
    this.sourceDir = opts.sourceDirectory;
    this.targetDir = opts.targetDirectory;
  }

  public prepareDestination(): void {
    if (!fileSystem.existsSync(this.targetDir)) {
      fileSystem.mkdirSync(this.targetDir, { recursive: true });
    }
  }

  public transferAssets(): void {
    const gameSource = pathSystem.join(this.sourceDir, 'game');
    const gameTarget = pathSystem.join(this.targetDir, 'game');
    fileSystem.cpSync(gameSource, gameTarget, { recursive: true });

    const screenshotsSource = pathSystem.join(this.sourceDir, 'screenshots');
    const screenshotsTarget = pathSystem.join(this.targetDir, 'screenshots');
    fileSystem.mkdirSync(screenshotsTarget, { recursive: true });

    if (fileSystem.existsSync(screenshotsSource)) {
      fileSystem.cpSync(screenshotsSource, screenshotsTarget, { recursive: true });
    }
  }

  public generateManifest(): void {
    const limitsConfig: DossierCaps = {
      text_max_bytes: 160 * 1024,
      screenshots: {
        max: 4,
        max_bytes: 256 * 1024,
      },
      game_max_files: 993,
      game_max_bytes: 48 * 1024 * 1024,
      game_path_max_bytes: 1000,
    };

    const manifestData = buildDossier(this.targetDir, limitsConfig);
    const destinationPath = pathSystem.join(this.targetDir, 'dossier.json');
    fileSystem.writeFileSync(destinationPath, manifestData);
  }

  public executePipeline(): void {
    this.prepareDestination();
    this.transferAssets();
    this.generateManifest();
  }
}

const currentFileDir = pathSystem.dirname(urlSystem.fileURLToPath(import.meta.url));
const resolvedTarget = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const publisher = new GameBundlePublisher({
  sourceDirectory: currentFileDir,
  targetDirectory: resolvedTarget,
});

publisher.executePipeline();
