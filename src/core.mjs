const LIMIT=384;
const PRESETS={
  blur:{kernel:[1,1,1,1,1,1,1,1,1],divisor:9,mode:'clip'},
  sobel:{kernel:[-1,0,1,-2,0,2,-1,0,1],divisor:1,mode:'abs'},
  sharpen:{kernel:[0,-1,0,-1,5,-1,0,-1,0],divisor:1,mode:'clip'},
  identity:{kernel:[0,0,0,0,1,0,0,0,0],divisor:1,mode:'clip'},
};

function extent(n) {
  return Number.isInteger(n)&&n>=1&&n<=LIMIT;
}
export function config(kernel,divisor,mode,border) {
  if(!Array.isArray(kernel)||kernel.length!==9||kernel.some(x=>!Number.isInteger(x)||x< -32||x>32)){
    throw new Error('Isi sembilan bobot dengan bilangan bulat −32 sampai 32.');
  }
  if(!Number.isInteger(divisor)||divisor<1||divisor>256)throw new Error('Pembagi harus bilangan bulat 1–256.');
  if(!['clip','abs'].includes(mode)||!['edge','zero'].includes(border))throw new Error('Pilih mode output dan tepi yang tersedia.');
  return {kernel:[...kernel],divisor,mode,border};
}
export function gray(rgba,width,height) {
  if(!extent(width)||!extent(height)||rgba.length!==width*height*4)throw new Error('Dimensi citra kerja tidak valid.');
  const out=new Uint8Array(width*height);
  for(let i=0;i<out.length;i++){
    const p=i*4;
    out[i]=Math.round((299*rgba[p]+587*rgba[p+1]+114*rgba[p+2])/1000);
  }
  return out;
}
function validity(pixels,width,height) {
  if(!(pixels instanceof Uint8Array)||!extent(width)||!extent(height)||pixels.length!==width*height) {
    throw new Error('Dimensi citra kerja tidak valid.');
  }
}
function at(data,w,h,x,y,border){
  if(x>=0&&x<w&&y>=0&&y<h)return data[y*w+x];
  if(border==='zero')return 0;
  return data[Math.max(0,Math.min(h-1,y))*w+Math.max(0,Math.min(w-1,x))];
}
function channel(sum,{divisor,mode}) {
  const scaled=sum/divisor;
  const adjusted=mode==='abs'?Math.abs(scaled):scaled;
  return Math.min(255,Math.max(0,Math.round(adjusted)));
}
function compute(data,w,h,x,y,options,values){
  let sum=0,index=0;
  for(let dy=-1;dy<=1;dy++){
    for(let dx=-1;dx<=1;dx++){
      const pixel=at(data,w,h,x+dx,y+dy,options.border);
      const weight=options.kernel[index++];
      if(values)values.push({pixel,weight,product:pixel*weight});
      sum+=pixel*weight;
    }
  }
  return sum;
}
export function transform(pixels,w,h,options){
  validity(pixels,w,h);
  const result=new Uint8Array(pixels.length);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      result[y*w+x]=channel(compute(pixels,w,h,x,y,options),options);
    }
  }
  return result;
}
export function explain(pixels,w,h,x,y,options){
  validity(pixels,w,h);
  if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=w||y<0||y>=h)throw new Error('Koordinat berada di luar citra.');
  const values=[];
  const sum=compute(pixels,w,h,x,y,options,values);
  return {values,sum,scaled:sum/options.divisor,output:channel(sum,options)};
}
