import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Stop `next dev` from appending its own notes to the project's AGENTS.md.
  agentRules: false,
  // The local voice model uses native code, so it must not be bundled.
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node", "phonemizer"],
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
