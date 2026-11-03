export interface ContrastPair {
  theme: 'light' | 'dark';
  label: string;
  pair: string;
  fg: string | undefined;
  bg: string | undefined;
  ratio: number | null;
}

export declare function parseTokens(css: string, selector: string): Record<string, string>;
export declare function contrastRatio(fg: string, bg: string): number | null;
export declare const PAIRS: Array<[string, string, string]>;
export declare function audit(css: string): ContrastPair[];
export declare const AA_THRESHOLD: number;
