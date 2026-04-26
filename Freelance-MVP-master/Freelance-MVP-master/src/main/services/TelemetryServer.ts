import { WebSocketServer, WebSocket } from 'ws';
import { createServer, IncomingMessage } from 'node:http';
import { Socket } from 'node:net';
import log from 'electron-log';

class TelemetryServer {
  private static instance: TelemetryServer;
  private wss: WebSocketServer | null = null;
  private readonly port = 8080;

  private constructor() {}

  public static getInstance(): TelemetryServer {
    if (!TelemetryServer.instance) {
      TelemetryServer.instance = new TelemetryServer();
    }
    return TelemetryServer.instance;
  }

  public start(): void {
    if (this.wss) return;

    try {
      // 1. Create a dedicated HTTP server to handle the upgrade handshake explicitly
      const server = createServer((req, res) => {
        res.writeHead(426, { 'Content-Type': 'text/plain' });
        res.end('Upgrade Required');
      });

      // 2. Initialize WebSocketServer in 'noServer' mode
      this.wss = new WebSocketServer({ noServer: true });

      // 3. Explicitly handle the 'upgrade' event
      server.on('upgrade', (request: IncomingMessage, socket: Socket, head: Buffer) => {
        log.info(`[TELEMETRY] Upgrade request received from: ${request.socket.remoteAddress}`);
        log.info(`[TELEMETRY] Headers: ${JSON.stringify(request.headers)}`);

        // Perform the upgrade
        this.wss?.handleUpgrade(request, socket, head, (ws) => {
          this.wss?.emit('connection', ws, request);
        });
      });

      // Handle server-level errors (e.g., port already in use)
      server.on('error', (err) => {
        log.error(`[TELEMETRY] HTTP Server Error: ${err.message}`);
      });

      this.wss.on('connection', (ws: WebSocket, request: IncomingMessage) => {
        log.info(`[TELEMETRY] Mobile client connected from ${request.socket.remoteAddress}`);

        // Heartbeat setup
        (ws as any).isAlive = true;
        ws.on('pong', () => {
          (ws as any).isAlive = true;
        });

        ws.on('close', () => {
          log.info(`[TELEMETRY] Mobile client disconnected`);
        });

        ws.on('error', (err) => {
          log.error(`[TELEMETRY] WebSocket error: ${err.message}`);
        });
      });

      // Start listening on all interfaces (0.0.0.0)
      server.listen(this.port, '0.0.0.0', () => {
        log.info(`[TELEMETRY] Explicit Upgrade Server listening on 0.0.0.0:${this.port}`);
      });

      // Heartbeat interval
      const interval = setInterval(() => {
        if (!this.wss) return;
        this.wss.clients.forEach((ws) => {
          if ((ws as any).isAlive === false) return ws.terminate();
          (ws as any).isAlive = false;
          ws.ping();
        });
      }, 30000);

      this.wss.on('close', () => {
        clearInterval(interval);
      });

    } catch (err) {
      log.error(`[TELEMETRY] Critical failure during WebSocket server initialization: ${err}`);
    }
  }

  public broadcastLog(message: string): void {
    if (!this.wss) return;

    this.wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}

export const telemetryServer = TelemetryServer.getInstance();
