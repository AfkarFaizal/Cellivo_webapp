import './globals.css';

export const metadata = {
  title: 'Cellivo | Mobile Shop POS',
  description: 'Cloud POS and shop management for mobile phone retailers and repair centres.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
