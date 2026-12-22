import '@fontsource-variable/inter/index.css'
import './style.css'
export const metadata = {
  title: 'StackDesk · Library workspace',
  description: 'A library desk for lending, reservations and reader accounts.',
  icons: { icon: '/mark.svg' },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
