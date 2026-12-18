import {rmSync,mkdirSync,cpSync,readdirSync} from 'node:fs'
// Only remove generated output, never an arbitrary caller's public directory.
process.chdir(import.meta.dirname)
rmSync('public',{recursive:true,force:true})
mkdirSync('public',{recursive:true})
for(const name of readdirSync('src'))if(/^(index\.html|coffee\.html|coffee\.js|app\.js|monitor\.js|samples\.js|core\.js|style\.css|ocr|.*-license\.txt|.*\.(webp|woff))$/.test(name))cpSync('src/'+name,'public/'+name,{recursive:true})
