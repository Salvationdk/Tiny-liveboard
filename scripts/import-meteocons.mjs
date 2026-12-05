import {mkdtempSync,mkdirSync,copyFileSync,rmSync,existsSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const version=process.argv[2];
if(!/^\d+\.\d+\.\d+$/.test(version||""))throw Error("Usage: node scripts/import-meteocons.mjs VERSION");
const target=fileURLToPath(new URL("../custom_components/tiny_liveboard/frontend/meteocons/",import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),"tiny-meteocons-"));
const styles=["fill","flat","line","monochrome"];
const icons=["clear-day","clear-night","partly-cloudy-day","partly-cloudy-night","overcast","rain","snow","sleet","fog","thunderstorms","thunderstorms-rain","hail","wind"];
try{
 execFileSync(process.platform==="win32"?"npm.cmd":"npm",["install","--prefix",tmp,"--ignore-scripts","--no-audit","--no-fund","@meteocons/svg@"+version,"@meteocons/svg-static@"+version],{stdio:"inherit",shell:process.platform==="win32"});
 const jobs=[];
 for(const format of ["svg","svg-static"])for(const style of styles)for(const icon of icons){
  const source=join(tmp,"node_modules","@meteocons",format,style,icon+".svg");
  if(!existsSync(source))throw Error("Missing upstream asset: "+source);
  jobs.push([source,join(target,format,style),icon+".svg"]);
 }
 for(const [source,dir,name] of jobs){mkdirSync(dir,{recursive:true});copyFileSync(source,join(dir,name))}
 console.log("Imported "+jobs.length+" Meteocons assets, version "+version);
}finally{rmSync(tmp,{recursive:true,force:true})}
