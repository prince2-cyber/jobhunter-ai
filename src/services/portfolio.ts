import fs from "node:fs/promises";
import path from "node:path";

/** Portfolio attachment loaded from disk. The owner uploads the approved PDF. */

const PORTFOLIO_CANDIDATES = [
  "public/portfolio/PORTFOLIO.pdf",
  "public/PORTFOLIO.pdf",
  "private/PORTFOLIO.pdf",
];

export interface PortfolioFile {
  filename: string;
  contentBase64: string;
  bytes: number;
}

export async function loadPortfolioPdf(): Promise<PortfolioFile | null> {
  for (const candidate of PORTFOLIO_CANDIDATES) {
    try {
      const fullPath = path.join(process.cwd(), candidate);
      const buffer = await fs.readFile(fullPath);
      if (buffer.length === 0) continue;
      return {
        filename: "PORTFOLIO.pdf",
        contentBase64: buffer.toString("base64"),
        bytes: buffer.length,
      };
    } catch {
      // Try the next location.
    }
  }
  return null;
}

export async function portfolioExists(): Promise<boolean> {
  return (await loadPortfolioPdf()) !== null;
}
