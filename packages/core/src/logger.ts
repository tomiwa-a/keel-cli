const ESC = '\x1b[';
const RESET = `${ESC}0m`;
const BOLD = `${ESC}1m`;
const DIM = `${ESC}2m`;
const RED = `${ESC}31m`;
const GREEN = `${ESC}32m`;
const YELLOW = `${ESC}33m`;
const BLUE = `${ESC}34m`;

export const logger = {
  info(message: string): void {
    console.log(`${BLUE}info${RESET} ${message}`);
  },

  success(message: string): void {
    console.log(`${GREEN}success${RESET} ${message}`);
  },

  warn(message: string): void {
    console.warn(`${YELLOW}warning${RESET} ${message}`);
  },

  error(message: string, error?: unknown): void {
    console.error(`${RED}${BOLD}error${RESET} ${message}`);
    if (error) {
      if (error instanceof Error) {
        console.error(`${DIM}${error.stack || error.message}${RESET}`);
      } else {
        console.error(`${DIM}${String(error)}${RESET}`);
      }
    }
  },

  debug(message: string): void {
    if (process.env.DEBUG) {
      console.log(`${DIM}[debug] ${message}${RESET}`);
    }
  },
};
