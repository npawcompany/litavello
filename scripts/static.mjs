import {cpSync,rmSync,existsSync} from 'node:fs'
if(!existsSync('.output/public/index.html'))throw Error('No static output')
rmSync('dist',{recursive:true,force:true})
cpSync('.output/public','dist',{recursive:true})
