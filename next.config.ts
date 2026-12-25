import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Stop `next dev` from appending its own notes to the project's AGENTS.md.
  agentRules: false,
  // The local voice model uses native code, so it must not be bundled.
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node", "phonemizer"],
  // Hosted builds run the voice in the browser instead (lib/voiceSource.ts). The flag lets the page
  // know right away, so the pre-made greeting plays without waiting for the server.
  env: { NEXT_PUBLIC_LUMEN_BROWSER_VOICE: process.env.VERCEL && process.env.LUMEN_SERVER_VOICE !== "true" ? "1" : "" },
  // Cross-origin isolation lets the in-browser voice use several CPU threads (much faster speech).
  // "credentialless" keeps the model downloads from Hugging Face and jsDelivr working. Hosted only;
  // local runs are unchanged.
  ...(process.env.VERCEL
    ? {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
                { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
              ],
            },
          ];
        },
      }
    : {}),
  // On Vercel the server voice is off (see lib/tts.ts), so leave its large native files out.
  ...(process.env.VERCEL
    ? {
        outputFileTracingExcludes: {
          "*": [
            "node_modules/onnxruntime-node/**",
            "node_modules/onnxruntime-web/**",
            "node_modules/@huggingface/transformers/**",
            "node_modules/kokoro-js/**",
            "node_modules/phonemizer/**",
          ],
        },
      }
    : {}),
};

export default nextConfig;
