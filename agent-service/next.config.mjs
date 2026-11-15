/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // pg is loaded by Node at runtime, not bundled: its optional native client and Node built-ins
  // cannot be bundled into the server build.
  serverExternalPackages: ["pg", "pg-native"],
};
export default nextConfig;
