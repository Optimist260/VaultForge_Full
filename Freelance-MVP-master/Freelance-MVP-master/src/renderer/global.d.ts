import type { ReviewApi } from "../preload/reviewApi";

declare global {
  interface Window {
    reviewApi?: ReviewApi;
  }
}

export {};
