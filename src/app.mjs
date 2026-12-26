const $=id=>document.getElementById(id);
const integer=new Intl.NumberFormat('id-ID');
const decimals=new Intl.NumberFormat('id-ID',{maximumFractionDigits:3});
let active=null,busy=false,point={x:0,y:0};
const weights=Array.from({length:9},(_,i)=>{
  const input=document.createElement('input');
  input.type='number';input.min='-32';input.max='32';input.step='1';input.required=true;
  input.setAttribute('aria-label',`Bobot baris ${1+Math.floor(i/3)} kolom ${1+i%3}`);
  $('weights').append(input);
  return input;
});

function feedback(message,kind='info'){
  $('notice').textContent=message;
  $('notice').dataset.kind=kind;
}
function controls(){
  for(const id of ['example','open','preset','mode','border'])$(id).disabled=busy;
  for(const id of ['apply','save','point'])$(id).disabled=busy||!active;
  for(const input of [...weights,$('divisor'),$('x'),$('y')])input.readOnly=busy;
  $('kernel-form').setAttribute('aria-busy',String(busy));
}
function selected(){
  return config(weights.map(x=>x.valueAsNumber),$('divisor').valueAsNumber,$('mode').value,$('border').value);
}
function preset(name){
  const preset=PRESETS[name];
  $('preset').value=name;
  for(const [i,input] of weights.entries())input.value=preset.kernel[i];
  $('divisor').value=preset.divisor;
  $('mode').value=preset.mode;
}
function custom(){
  $('preset').value='custom';
  if(active)feedback('Kernel diedit. Terapkan filter untuk memperbarui hasil.');
}
function sample(){
  const width=240,height=150,data=new Uint8Array(width*height);
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      let value=42;
      if(x>=24&&x<216&&y>=20&&y<130)value=x<48?72:x<118?145:x<188?208:240;
      if((x-77)**2+(y-82)**2<=26**2)value=225;
      if(x>149&&x<204&&y>83&&y<115)value=(x+y)%4<2?38:105;
      if(y>130&&x>24&&x<216)value=70+Math.floor((x-25)*0.8);
      data[y*width+x]=value;
    }
  }
  return {width,height,data,name:'Pola sintetis',start:{x:118,y:50}};
}
async function readPicture(file){
  if(file.size>8*1024*1024)throw new Error('Berkas gambar maksimal 8 MiB.');
  const b=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const png=[137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v);
  const jpg=b[0]===255&&b[1]===216&&b[2]===255;
  const webp=[82,73,70,70,87,69,66,80].every((v,i)=>b[i<4?i:i+4]===v);
  if(!png&&!jpg&&!webp)throw new Error('Pilih gambar PNG, JPEG, atau WebP.');
  let bitmap;
  try{bitmap=await createImageBitmap(file)}catch{throw new Error('Gambar tidak terbaca. Periksa format atau kerusakan berkas.')}
  try{
    const scale=Math.min(1,LIMIT/Math.max(bitmap.width,bitmap.height));
    const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);
    ctx.drawImage(bitmap,0,0,width,height);
    const data=gray(ctx.getImageData(0,0,width,height).data,width,height);
    return {width,height,data,name:file.name,start:{x:Math.floor(width/2),y:Math.floor(height/2)}};
  } finally { bitmap.close() }
}
function paint(canvas,pixels,w,h){
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  const image=ctx.createImageData(w,h);
  for(let i=0;i<pixels.length;i++){
    const p=i*4,v=pixels[i];
    image.data[p]=v;image.data[p+1]=v;image.data[p+2]=v;image.data[p+3]=255;
  }
  ctx.putImageData(image,0,0);
}
function inspect(next){
  if(!active)return;
  const {width,height,data,options}=active;
  const result=explain(data,width,height,next.x,next.y,options);
  point=next;
  $('x').value=point.x;$('y').value=point.y;
  for(const mark of document.querySelectorAll('.cursor')){
    mark.style.left=`${100*(point.x+0.5)/width}%`;
    mark.style.top=`${100*(point.y+0.5)/height}%`;
  }
  const rows=[];
  for(let y=0;y<3;y++){
    const row=document.createElement('tr');
    for(let x=0;x<3;x++){
      const {pixel,weight}=result.values[y*3+x];
      const cell=document.createElement('td');
      cell.textContent=`${pixel} × ${weight}`;
      if(y===1&&x===1)cell.setAttribute('data-center','');
      row.append(cell);
    }
    rows.push(row);
  }
  $('terms').replaceChildren(...rows);
  const mode=options.mode==='abs'?'Absolut dan potong':'Potong';
  $('equation').textContent=`Jumlah ${integer.format(result.sum)} ÷ ${options.divisor} = ${decimals.format(result.scaled)}. ${mode} ke 0–255 → ${result.output}.`;
}
function render(picture,options,output,next){
  const {width,height,data,name}=picture;
  active={...picture,options};
  $('meta').textContent=`${name} · ${width} × ${height} piksel kerja`;
  $('empty').hidden=true;$('work').hidden=false;
  $('x').max=width-1;$('y').max=height-1;
  for(const box of document.querySelectorAll('.imagebox'))box.style.setProperty('--maximg',Math.round(214*width/height)+'px');
  paint($('before'),data,width,height);
  paint($('after'),output,width,height);
  inspect(next);
}
async function apply(loader,keepPoint=false){
  if(busy)return;
  const focus=document.activeElement;
  busy=true;controls();
  feedback('Menghitung filter pada citra kerja…');
  await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
  try{
    const options=selected();
    const picture=await loader();
    const output=transform(picture.data,picture.width,picture.height,options);
    render(picture,options,output,keepPoint?point:picture.start);
    feedback('Filter diterapkan. Klik citra untuk memeriksa piksel.');
  }catch(error){
    feedback(error.message+(active?' Hasil PNG sebelumnya tetap tersedia.':''),'error');
  }finally{
    busy=false;controls();
    if(focus instanceof HTMLElement&&document.activeElement===document.body)focus.focus();
  }
}
$('preset').addEventListener('change',event=>{
  preset(event.target.value);
  if(active)feedback('Preset dipilih. Terapkan filter untuk memperbarui hasil.');
});
for(const node of [...weights,$('divisor'),$('mode')])node.addEventListener('input',custom);
$('border').addEventListener('change',()=>{if(active)feedback('Aturan tepi diedit. Terapkan filter untuk melihat perbedaannya.')});
$('example').addEventListener('click',()=>{preset('sobel');$('border').value='edge';void apply(sample)});
$('open').addEventListener('click',()=>$('file').click());
$('file').addEventListener('change',()=>{
  const [file]=$('file').files;
  $('file').value='';
  if(file)void apply(()=>readPicture(file));
});
$('kernel-form').addEventListener('submit',event=>{
  event.preventDefault();if(active)void apply(()=>active,true);
});
$('point-form').addEventListener('submit',event=>{
  event.preventDefault();if(!busy)inspect({x:$('x').valueAsNumber,y:$('y').valueAsNumber});
});
for(const canvas of [$('before'),$('after')])canvas.addEventListener('click',event=>{
  if(busy||!active)return;
  const rect=canvas.getBoundingClientRect();
  const x=Math.max(0,Math.min(active.width-1,Math.floor((event.clientX-rect.left)*active.width/rect.width)));
  const y=Math.max(0,Math.min(active.height-1,Math.floor((event.clientY-rect.top)*active.height/rect.height)));
  inspect({x,y});
});
$('save').addEventListener('click',()=>{
  if(busy||!active)return;
  $('after').toBlob(blob=>{
    if(!blob){feedback('PNG tidak dapat dibuat.','error');return}
    const url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='kisicitra-hasil.png';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
    feedback('PNG dari filter terakhir diunduh.');
  },'image/png');
});
preset('sobel');controls();
