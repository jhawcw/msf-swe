import type { Metadata } from 'next'
import type { ReactElement } from 'react'
import '~/app/globals.css'

export const metadata: Metadata = {
  title: 'MSF SWE | Preschool Finder',
  description: 'Explore Singapore preschools using public ECDA data.',
}

const RootLayout = ({ children }: LayoutProps<'/'>): ReactElement => {
  return (
    <html lang='en'>
      <body>{children}</body>
    </html>
  )
}

export default RootLayout
