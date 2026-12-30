import {catalogue} from './catalogue.mjs'
import {commercial} from './server/release.mjs'
import {readFileSync,writeFileSync,rmSync,mkdirSync,cpSync,readdirSync} from 'node:fs'
// Only remove generated output, never an arbitrary caller's public directory.
process.chdir(import.meta.dirname)
rmSync('public',{recursive:true,force:true})
mkdirSync('public',{recursive:true})
for(const name of readdirSync('src'))if(/^(index\.html|coffee\.html|coffee\.js|app\.js|impact\.js|report\.js|history\.js|pro-summary\.js|studio\.js|suite\.js|workspace\.js|monitor\.js|samples\.js|core\.js|style\.css|ocr|intake\.js|documents\.js|.*-license\.txt|.*\.(webp|woff))$/.test(name))cpSync('src/'+name,'public/'+name,{recursive:true})

// Serve the reader and its worker from this origin. No invoice leaves the browser.
for(const file of ['pdf.min.mjs','pdf.worker.min.mjs'])
  cpSync('node_modules/pdfjs-dist/legacy/build/'+file,'public/'+file)
cpSync('node_modules/pdfjs-dist/LICENSE','public/pdf-license.txt')

// Hide accounts unless the complete release configuration is available.
if(commercial()){
 const page=readFileSync('public/index.html','utf8')
 writeFileSync('public/index.html',page.replace('optional test account','optional account').replace('Use a verified test account','Use a verified account').replace('Only use synthetic data during testing.','Review the subscription terms and recurring payment amount at checkout.').replace('Stripe test checkout','Review subscription').replace('Planned options · Pro for recurring checks, Teams for multiple venues and Partners for advisers. These plans are unavailable today.','Optional subscription · Cloud backups for verified accounts.'))
 writeFileSync('public/app.js',readFileSync('public/app.js','utf8').replace('Test plan · ','Subscription · '))
}else if(process.env.VERCEL_ENV==='production'){
 const page=readFileSync('public/index.html','utf8')
 const app=readFileSync('public/app.js','utf8')
 writeFileSync('public/index.html',page.replace(/<details id="owner"[\s\S]*?<\/details>/,''))
 writeFileSync('public/app.js',app.replace(/^ownerTools\(\)$/m,''))
}

catalogue(commercial()||process.env.VERCEL_ENV!=='production')

// Product typefaces are self-hosted with their redistribution licences.
for(const family of ['bodoni-moda', 'dm-sans', 'geist-mono', 'ibm-plex-mono', 'instrument-sans', 'manrope']){
 const base='node_modules/@fontsource/'+family
 cpSync(base+'/LICENSE','public/'+family+'-license.txt')
 for(const weight of [400,700]){
   const name=family+'-latin-'+weight+'-normal.woff2'
   cpSync(base+'/files/'+name,'public/'+name)
 }
}

for(const f of ['tour.css','tour.js'])cpSync('src/'+f,'public/'+f)
if(process.env.VERCEL_ENV==='preview'||process.env.PRO_STUDIO==='1'){
 const path='public/index.html'
 writeFileSync(path,readFileSync(path,'utf8').replace('<body>','<body data-studio="1">'))
}

// The Lite legal notice uses the same URL in both distribution formats.
const notices = ['src/dm-sans-license.txt','src/fraunces-license.txt','src/ocr/LICENSE',
 ...readdirSync('public').filter(name=>name.endsWith('-license.txt')).map(name=>'public/'+name)]
writeFileSync('public/licences.txt', [...new Set(notices.map(path=>readFileSync(path,'utf8')))].join('\n\n'))

// Add the same optional guidance to generated tours and standalone pages.
for(const file of ['walk.js','walk.css','models.js','decisions.js'])cpSync('src/'+file,'public/'+file)
for(const name of ['index','coffee','products','lite','pro','teams','partners','coffee-compare','rescue']){
 const path='public/'+name+'.html'
 const html=readFileSync(path,'utf8')
 writeFileSync(path,html.replace('</head>','<link rel="stylesheet" href="walk.css"><script type="module" src="walk.js"></script></head>'))
}

// Keep shared venues out of production until hosted account tests pass.
if(process.env.VERCEL_ENV==='preview'||(!process.env.VERCEL_ENV&&process.env.MR_TEAM_PREVIEW==='1')){
 for(const ext of ['js','html'])cpSync('src/shared.'+ext,'public/shared.'+ext)
 const file='public/suite.js'
 writeFileSync(file,readFileSync(file,'utf8').replace('<!--team-preview-->','${page==="teams"&&!example?\'<a href="/shared.html">Shared venues ↗</a>\':""}'))
}
