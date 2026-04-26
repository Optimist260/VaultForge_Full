import fs from "node:fs/promises";
import path from "node:path";
import type { ReviewItem } from "../../shared/contracts/review";

const CPP_FILE_REGEX = /\.(c|cc|cpp|h|hpp)$/i;
const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

export class FileDiffService {
  public async loadReviewItems(workspacePath: string): Promise<ReviewItem[]> {
    const resolvedWorkspacePath = path.resolve(workspacePath);
    const baselineDir = path.join(resolvedWorkspacePath, "baseline");
    const generatedDir = path.join(resolvedWorkspacePath, "generated");

    await this.assertDirectoryExists(generatedDir, "Generated directory does not exist");

    const generatedFiles = await this.walkFiles(generatedDir);
    const items: ReviewItem[] = [];

    for (const generatedFile of generatedFiles) {
      const relPath = path.relative(generatedDir, generatedFile).replace(/\\/g, "/");
      const baselineFile = path.join(baselineDir, relPath);

      this.assertInsideRoot(generatedDir, generatedFile);
      this.assertInsideRoot(baselineDir, baselineFile);

      const [generatedContent, baselineContent] = await Promise.all([
        this.readTextFile(generatedFile),
        this.readBaselineOrEmpty(baselineFile)
      ]);

      items.push({
        id: relPath,
        path: relPath,
        language: this.detectLanguage(relPath),
        generatedContent,
        baselineContent
      });
    }

    return items.sort((a, b) => a.path.localeCompare(b.path));
  }

  private async readBaselineOrEmpty(filePath: string): Promise<string> {
    try {
      return await this.readTextFile(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
      return "";
    }
  }

  private async readTextFile(filePath: string): Promise<string> {
    const stats = await fs.stat(filePath);
    if (stats.size > MAX_FILE_SIZE_BYTES) {
      throw new Error(`File exceeds max size limit: ${filePath}`);
    }

    return fs.readFile(filePath, "utf-8");
  }

  private async assertDirectoryExists(targetDir: string, message: string): Promise<void> {
    try {
      const stats = await fs.stat(targetDir);
      if (!stats.isDirectory()) {
        throw new Error(message);
      }
    } catch {
      throw new Error(message);
    }
  }

  private async walkFiles(root: string): Promise<string[]> {
    const files: string[] = [];
    const entries = await fs.readdir(root, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(root, entry.name);
      if (entry.isDirectory()) {
        files.push(...(await this.walkFiles(fullPath)));
        continue;
      }

      if (entry.isFile() && CPP_FILE_REGEX.test(entry.name)) {
        files.push(fullPath);
      }
    }

    return files;
  }

  private assertInsideRoot(root: string, targetPath: string): void {
    const relativePath = path.relative(path.resolve(root), path.resolve(targetPath));
    if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
      throw new Error(`Path escapes allowed root: ${targetPath}`);
    }
  }

  private detectLanguage(filePath: string): string {
    if (/\.c$/i.test(filePath)) {
      return "c";
    }

    return "cpp";
  }
}
