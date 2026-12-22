import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import assert from 'node:assert/strict'

const files=fs.readdirSync('dist',{recursive:true}).filter(f=>fs.statSync(join('dist',f)).isFile())
const pages=files.filter(f=>f.endsWith('.html'))
const urls=pages.map(page=>{
 const html=fs.readFileSync(join('dist',page),'utf8')
 const url=html.match(/rel="canonical" href="([^"]+)"/)?.[1]
 assert.equal(url,'https://waasalaecoluxury.com/'+page.replaceAll('\\','/').replace(/index\.html$/,''))
 for(const [,ref] of html.matchAll(/(?:href|src|data-photo)="(\/[^"#?]*)/g)){
  assert(fs.existsSync(join('dist',ref,ref.endsWith('/')?'index.html':'')),page+' '+ref)
 }
 return url
})
assert.equal(new Set(urls).size,pages.length)
const config=`DirectoryIndex index.html
<IfModule mod_rewrite.c>
RewriteEngine On
RewriteRule ^home/?$ / [R=301,L]
RewriteRule ^about/?$ /about-us/ [R=301,L]
RewriteRule ^contact/?$ /contact-us/ [R=301,L]
RewriteRule ^wp-sitemap(-posts-page-1)?\\.xml$ /sitemap.xml [R=301,L]
</IfModule>
`
for(const mode of ['Preview','Live']){
 const preview=mode==='Preview'
 const folder=fs.mkdtempSync(join(tmpdir(),'waasala-'))
 fs.cpSync('dist',folder,{recursive:true})
 const write=(name,value)=>fs.writeFileSync(join(folder,name),value)
 write('.htaccess',config)
 write('robots.txt','User-agent: *\nAllow: /\n'+(preview?'':'Sitemap: https://waasalaecoluxury.com/sitemap.xml\n'))
 write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(url=>'<url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>')
 for(const page of pages){
  let html=fs.readFileSync(join(folder,page),'utf8')
  if(preview){
   html=html.replace('</head>','<meta name="robots" content="noindex, nofollow"></head>')
   assert(html.includes('noindex'))
  }else if(page==='index.html'){
   html=html.replace(/<div class="amount"[^>]*>[\s\S]*?<\/div>/g,'').replace('Sample counts · Enquire via WhatsApp','Enquire via WhatsApp for current availability')
   assert(!/Sample counts|class="amount"/.test(html))
  }
  write(page,html)
 }
 const file='Waasala-Hostinger-'+mode+'.zip'
 const tar=process.platform==='win32'?'tar.exe':'bsdtar'
 execFileSync(tar,['-acf',file,'-C',folder,...fs.readdirSync(folder)])
 const entries=execFileSync(tar,['-tf',file],{encoding:'utf8'}).split(/\r?\n/)
 for(const f of [...files,'.htaccess','sitemap.xml','robots.txt'])assert(entries.includes(f.replaceAll('\\','/')),f)
 console.log(file,pages.length,'pages',fs.statSync(file).size,'bytes')
}
