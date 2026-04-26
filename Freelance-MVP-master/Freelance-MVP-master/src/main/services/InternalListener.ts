import express from 'express';
import path from 'node:path'; // <-- Added the path import
import type { CompileJobManager } from './CompileJobManager';

export class InternalListener {
  private app = express();

  constructor(private compileJobManager: CompileJobManager) {
    this.app.use(express.json());

    this.app.post('/internal/compile', (req, res) => {
      const { instruction, workspace_path } = req.body;
      
      if (!workspace_path) {
        return res.status(400).json({ error: "Missing workspace_path" });
      }

      // Generate the missing two arguments based on the path from the phone
      const stagingDir = path.join(workspace_path, "generated");
      const scriptPath = path.join(workspace_path, "src", "main", "workers", "compile-runner.sh");

      // Pass all 3 arguments to the compiler
      this.compileJobManager.startCompile(workspace_path, stagingDir, scriptPath).catch(err => {
          console.error(`[Electron] Compile aborted: ${err.message}`);
          this.compileJobManager.emit('status', { status: 'error', message: err.message }); 
      });

      return res.status(200).json({
        summary: "Electron compilation triggered successfully",
        status: "ok",
        instruction
      });
    });
  }

  public start(port = 8081, host = '127.0.0.1') {
    this.app.listen(port, host, () => {
      console.log(`Internal listener bound to http://${host}:${port}`);
    });
  }
}