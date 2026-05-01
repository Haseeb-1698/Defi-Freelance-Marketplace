import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);

  constructor(private readonly cfg: ConfigService) {}

  async uploadBuffer(filename: string, buffer: Buffer, mimeType: string): Promise<string> {
    const token = this.cfg.get<string>("W3_STORAGE_TOKEN");
    if (!token) {
      this.logger.warn("W3_STORAGE_TOKEN not set — IPFS upload disabled, returning mock CID");
      return `bafymock${Date.now()}`;
    }

    // Dynamic import to avoid ESM issues with CommonJS build
    const { create } = await import("@web3-storage/w3up-client");
    // For demo: use the legacy web3.storage HTTP API via fetch
    const formData = new FormData();
    const blob = new Blob([buffer as unknown as ArrayBuffer], { type: mimeType });
    formData.append("file", blob, filename);

    const res = await fetch("https://api.web3.storage/upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
    const json: any = await res.json();
    return json.cid as string;
  }

  gatewayUrl(cid: string): string {
    return `https://w3s.link/ipfs/${cid}`;
  }
}
