import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Disable the dev tools panel — the "Hide" button stored state in the browser
  // with no way to undo it from the UI. Compile/runtime errors still surface in terminal.
  devIndicators: false,
  images: {
    remotePatterns: [
      // Transloadit CDN
      { protocol: 'https', hostname: 'api2.transloadit.com' },
      { protocol: 'https', hostname: '*.transloadit.com' },
      // Clerk avatar CDN
      { protocol: 'https', hostname: 'img.clerk.com' },
      { protocol: 'https', hostname: '*.clerk.com' },
    ],
  },
  // Allow Trigger.dev serverless worker to import server-side modules
  serverExternalPackages: ['sharp', '@prisma/client'],
}

export default nextConfig
