// Läuft nur beim Build und macht zwei Dinge für Google, ohne das Aussehen zu ändern:
// 1. Die Startseite steht fertig im HTML und entsteht nicht erst per JavaScript.
// 2. Strukturierte Daten (JSON-LD). Kurse und Preise kommen aus ServicesPage.tsx, damit sie nur dort gepflegt werden.
// Klappt ein Teil nicht, läuft der Build trotzdem durch und die Seite funktioniert wie ohne diese Datei.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import ts from 'typescript'
import { createServer, type Plugin, type ResolvedConfig } from 'vite'

const SITE = 'https://sortelba.de/'
const IMAGES = 'https://raw.githubusercontent.com/Sortelba/assets-sortelba.de/main/images'
const SERVICES_FILE = 'src/components/ServicesPage.tsx'

interface Course { title: string; price: string; priceDetails: string }
interface Service { title: string; description: string }

// Liest eine fest eingetragene Liste (nur Texte, Zahlen, Ja/Nein) aus dem Quelltext.
function readList<T>(source: string, name: string): T[] {
  let list: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText() === name) list = node.initializer
    if (!list) ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile('page.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX))

  const value = (node: ts.Node): unknown => {
    if (ts.isStringLiteralLike(node)) return node.text
    if (ts.isNumericLiteral(node)) return Number(node.text)
    if (node.kind === ts.SyntaxKind.TrueKeyword) return true
    if (node.kind === ts.SyntaxKind.FalseKeyword) return false
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(value)
    if (ts.isObjectLiteralExpression(node)) {
      return Object.fromEntries(node.properties.map((p) => {
        if (!ts.isPropertyAssignment(p)) throw new Error(`${name}: unerwarteter Eintrag`)
        return [p.name.getText().replace(/^['"]|['"]$/g, ''), value(p.initializer)]
      }))
    }
    throw new Error(`${name}: unerwarteter Wert`)
  }
  if (!list || !ts.isArrayLiteralExpression(list)) throw new Error(`${name} nicht gefunden`)
  return value(list) as T[]
}

// "€160", "40" oder "€27,50" -> "160.00", "40.00", "27.50"
function amount(text: string): string {
  const number = Number(text.replace(/[€\s]/g, '').replace(',', '.'))
  if (!(number > 0)) throw new Error(`Preis nicht lesbar: ${text}`)
  return number.toFixed(2)
}

const offer = (name: string, description: string, price?: string) => ({
  '@type': 'Offer',
  ...(price && { price: amount(price), priceCurrency: 'EUR' }),
  itemOffered: { '@type': 'Service', name, description },
})

function readOffers(root: string) {
  const source = fs.readFileSync(path.join(root, SERVICES_FILE), 'utf8')
  const video = source.match(/<h3[^>]*>Trick-Analyse<\/h3>[\s\S]{0,300}?<span[^>]*>\s*(€?\s*\d+(?:[.,]\d+)?\s*€?)\s*</)
  return [
    ...readList<Service>(source, 'services')
      .filter((s) => ['Einsteigerkurs', 'Fortgeschrittenenkurs', 'Profi-Coaching'].includes(s.title))
      .map((s) => offer(s.title, s.description)),
    ...readList<Course>(source, 'pricingOptions')
      .map((c) => offer(c.title, `Skateboard-Unterricht ${c.priceDetails.replace(/^\/\s*/, '').replace('Pers.', 'pro Person')}`, c.price)),
    ...(video ? [offer('Trick-Analyse', 'Online: Video Analyse, pro Video', video[1])] : []),
  ]
}

const structuredData = (offers: ReturnType<typeof readOffers>) => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE}#website`,
      url: SITE,
      name: 'Sortelba',
      inLanguage: 'de',
      publisher: { '@id': `${SITE}#business` },
    },
    {
      '@type': 'SportsActivityLocation',
      '@id': `${SITE}#business`,
      name: 'Sortelba',
      alternateName: 'Sortelba Skateschule Karlsruhe',
      description: 'Skateschule in Karlsruhe: Skateboard-Kurse für Kinder ab 5 Jahren, Jugendliche und Erwachsene, vom Einstieg bis zum Profi-Coaching.',
      url: SITE,
      email: 'sortelba@online.de',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Gaußstr. 8',
        postalCode: '76131',
        addressLocality: 'Karlsruhe',
        addressCountry: 'DE',
      },
      areaServed: { '@type': 'City', name: 'Karlsruhe' },
      founder: { '@type': 'Person', name: 'Steffen Ortelbach', jobTitle: 'Skateboard-Coach' },
      image: `${IMAGES}/steffen-ortelbach.jpg`,
      logo: `${IMAGES}/sortelba-logo.png`,
      sameAs: [
        'https://www.tiktok.com/@sortelba',
        'https://www.instagram.com/sortelba',
        'https://www.youtube.com/@sortelba',
      ],
      ...(offers.length && { makesOffer: offers }),
    },
  ],
})

async function renderHome(config: ResolvedConfig): Promise<string> {
  const server = await createServer({
    root: config.root,
    configFile: false,
    // Eigener Zwischenspeicher, damit in node_modules nichts verändert wird.
    cacheDir: path.join(os.tmpdir(), 'sortelba-prerender'),
    appType: 'custom',
    logLevel: 'error',
    define: config.define,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [react()],
  })
  try {
    const { default: App } = await server.ssrLoadModule('/src/App.tsx')
    return renderToString(createElement(App))
  } finally {
    await server.close()
  }
}

export function seo(): Plugin {
  let config: ResolvedConfig
  return {
    name: 'sortelba-seo',
    apply: 'build',
    configResolved(resolved) { config = resolved },
    transformIndexHtml: {
      order: 'post',
      async handler(html) {
        let offers: ReturnType<typeof readOffers> = []
        try {
          offers = readOffers(config.root)
        } catch (error) {
          config.logger.warn(`Strukturierte Daten ohne Preise: ${error}`)
        }
        let home = ''
        try {
          home = await renderHome(config)
        } catch (error) {
          config.logger.warn(`Startseite nicht vorab erzeugt: ${error}`)
        }
        return {
          html: html.replace('<div id="root"></div>', () => `<div id="root">${home}</div>`),
          tags: [{
            tag: 'script',
            attrs: { type: 'application/ld+json' },
            children: JSON.stringify(structuredData(offers)).replace(/</g, '\\u003c'),
            injectTo: 'head',
          }],
        }
      },
    },
  }
}
