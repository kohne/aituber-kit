import { Html, Head, Main, NextScript } from 'next/document'

// Match the document language to the configured default instead of hardcoding
// Japanese. Mirrors the store default in src/features/stores/settings.ts.
const lang = process.env.NEXT_PUBLIC_SELECT_LANGUAGE || 'ja'

export default function Document() {
  return (
    <Html lang={lang}>
      <Head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=M+PLUS+2&family=Montserrat&display=swap"
          rel="stylesheet"
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}
