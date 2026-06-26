import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { ClerkProvider } from '@clerk/nextjs'
import { dark } from '@clerk/themes'
import { ClientLog } from '@/components/ClientLog'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Py — Workflow Builder',
  description: 'Pixel-perfect Galaxy.ai workflow builder clone',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <ClerkProvider>
      <html lang="en" className="dark h-full antialiased">
        <body className={`${inter.className} min-h-full flex flex-col bg-background text-foreground overflow-hidden`}>
          <ClientLog />
          {children}
        </body>
      </html>
    </ClerkProvider>
  )
}
