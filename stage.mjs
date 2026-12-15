import {mkdirSync,cpSync,readdirSync} from 'node:fs'
mkdirSync('public',{recursive:true})
for(const name of readdirSync('src'))if(/^(index\.html|app\.js|samples\.js|core\.js|style\.css|ocr|.*-license\.txt|.*\.(webp|woff))$/.test(name))cpSync('src/'+name,'public/'+name,{recursive:true})
