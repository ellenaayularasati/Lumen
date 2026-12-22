import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Stop `next dev` from appending its own notes to the project's AGENTS.md.
  agentRules: false,
  // The local voice model uses native code, so it must not be bundled.
  serverExternalPackages: ["kokoro-js", "@huggingface/transformers", "onnxruntime-node", "phonemizer"],
};

export default nextConfig;
