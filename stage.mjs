import {readFileSync,writeFileSync,rmSync,mkdirSync,cpSync,readdirSync} from 'node:fs'
// Only remove generated output, never an arbitrary caller's public directory.
process.chdir(import.meta.dirname)
rmSync('public',{recursive:true,force:true})
mkdirSync('public',{recursive:true})
for(const name of readdirSync('src'))if(/^(index\.html|coffee\.html|coffee\.js|app\.js|impact\.js|report\.js|history\.js|workspace\.js|monitor\.js|samples\.js|core\.js|style\.css|ocr|intake\.js|documents\.js|.*-license\.txt|.*\.(webp|woff))$/.test(name))cpSync('src/'+name,'public/'+name,{recursive:true})

// Serve the reader and its worker from this origin. No invoice leaves the browser.
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])
  cpSync('node_modules/pdfjs-dist/legacy/build/'+file,'public/'+file)
cpSync('node_modules/pdfjs-dist/LICENSE','public/pdf-license.txt')

// Test accounts and checkout remain confined to previews.
if(process.env.VERCEL_ENV==='production'){
 const page=readFileSync('public/index.html','utf8')
 const app=readFileSync('public/app.js','utf8')
 writeFileSync('public/index.html',page.replace(/<details id="owner"[\s\S]*?<\/details>/,''))
 writeFileSync('public/app.js',app.replace(/^ownerTools\(\)$/m,''))
}
