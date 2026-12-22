import fs from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

// Only enable indexing after the official domain is connected.
const live = process.env.VERCEL_ENV === 'production' && process.env.WAASALA_LIVE === 'true'
const pages = fs.readdirSync('dist', {recursive:true}).filter(p=>p.endsWith('.html'))
const urls = pages.map(page=>{
  const path=join('dist',page)
  let html=fs.readFileSync(path,'utf8')
  const url=html.match(/rel="canonical" href="([^"]+)"/)?.[1]
  assert.equal(url,'https://waasalaecoluxury.com/'+page.replaceAll('\\','/').replace(/index\.html$/,''))
  if(!live) html=html.replace('</head>','<meta name="robots" content="noindex, nofollow"></head>')
  if(page==='index.html'){
    html=html.replace(/<div class="amount"[^>]*>[\s\S]*?<\/div>/g,'').replace('Sample counts · Enquire via WhatsApp','Enquire via WhatsApp for current availability')
    assert(!/Sample counts|class="amount"/.test(html))
  }
  fs.writeFileSync(path,html)
  return url
})
assert(urls.length && new Set(urls).size===urls.length)
fs.writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>')
fs.writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\n'+(live?'Sitemap: https://waasalaecoluxury.com/sitemap.xml\n':''))
console.log(pages.length,'pages prepared for Vercel. Indexing enabled:',live)
