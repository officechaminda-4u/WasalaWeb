import fs from 'node:fs'
import sharp from 'sharp'
import {randomUUID} from 'node:crypto'

// Astro development server only. Never expose the editor in the production build.
export default function galleryReview(){
 return {name:'local-gallery-review',apply:'serve',configureServer(server){
  const source='src/guest-photos.json'
  const archive='Photos/Existing Website/'
  const legacy=fs.existsSync(archive)?fs.readdirSync(archive).filter(f=>/^WhatsApp-Image-.*-\d+x\d+\.jpeg$/.test(f)): []
  server.middlewares.use('/gallery-review',async(req,res)=>{
   const send=(code,type,body)=>{res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','X-Frame-Options':'DENY'});res.end(body)}
   const host=req.headers.host
   if(!/^(localhost|127\.0\.0\.1):\d+$/.test(host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress))return send(403,'text/plain','Local access only')
   const route=req.url.split('?')[0]
   try{
    if(req.method==='GET'){
     if(route==='/')return send(200,'text/html; charset=utf-8',fs.readFileSync('tools/gallery-review.html'))
     if(route==='/list')return send(200,'application/json',JSON.stringify({count:legacy.length,approved:JSON.parse(fs.readFileSync(source))}))
     const match=route.match(/^\/photo\/(\d+)$/)
     if(match&&legacy[match[1]])return send(200,'image/jpeg',fs.readFileSync(archive+legacy[match[1]]))
     return send(404,'text/plain','Missing photo')
    }
    if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-review']!=='confirmed')return send(403,'text/plain','Local review required')
    const chunks=[]
    let size=0
    for await(const chunk of req){
     size+=chunk.length
     if(size>12*1024*1024)return send(413,'text/plain','Choose a file under 12 MB.')
     chunks.push(chunk)
    }
    const data=Buffer.concat(chunks)
    if(route==='/remove'){
     const id=data.toString()
     const rows=JSON.parse(fs.readFileSync(source))
     if(!/^[a-f0-9-]{36}$/.test(id)||!rows.some(row=>row.id===id))return send(404,'text/plain','Unknown photo')
     fs.writeFileSync(source,JSON.stringify(rows.filter(row=>row.id!==id),null,2))
     for(const w of [540,1440]){
      const path='public/images/gallery/'+id+'-'+w+'.webp'
      if(fs.existsSync(path))fs.unlinkSync(path)
     }
     return send(200,'text/plain','Removed from the local gallery.')
    }
    const caption=decodeURIComponent(req.headers['x-caption']||'').trim()
    if(route!=='/approve'||!caption||caption.length>140)return send(400,'text/plain','Enter a caption of up to 140 characters.')
    const img=sharp(data,{limitInputPixels:40000000}).rotate()
    if(!['jpeg','png','webp'].includes((await img.metadata()).format))return send(400,'text/plain','Use JPEG, PNG or WebP.')
    const id=randomUUID()
    const buffers=await Promise.all([540,1440].map(width=>img.clone().resize({width,withoutEnlargement:true}).webp({quality:82}).toBuffer()))
    const rows=JSON.parse(fs.readFileSync(source))
    buffers.forEach((b,i)=>fs.writeFileSync('public/images/gallery/'+id+'-'+[540,1440][i]+'.webp',b))
    fs.writeFileSync(source,JSON.stringify([...rows,{id,caption}],null,2))
    send(200,'text/plain','Added to the local gallery.')
   }catch{send(400,'text/plain','Unable to process this photo. Check the file and try again.')}
  })
 }}
}
