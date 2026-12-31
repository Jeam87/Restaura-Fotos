"use client";
import { useEffect, useRef, useState } from "react";

const initial = { brightness:100, contrast:100, saturation:100, warmth:0, tint:0, highlights:0, shadows:0, sharpness:0, vignette:0, grain:0 };
const tabs = [
  ["Luz","Ajustes de luz"],["Color","Balance de blancos"],["Detalles","Nitidez y contraste"],["Filtros","Estilos"],["Recortar","Encuadre"],["Retoque","Corrector"],["Texto","Texto y firma"],["Marco","Bordes"]
];
const filters = [
  ["Normal","normal"],["Blanco y negro","bw"],["Vintage","vintage"],["Cálido","warm"],["Frío","cool"],["Dramático","drama"],["Desvanecido","fade"],["Sepia","sepia"]
];
const ranges = {
  Luz:[["brightness","Brillo",0,200],["contrast","Contraste",0,200],["highlights","Iluminaciones",-100,100],["shadows","Sombras",-100,100]],
  Color:[["saturation","Saturación",0,200],["warmth","Temperatura",-100,100],["tint","Matiz",-100,100]],
  Detalles:[["sharpness","Nitidez",0,100],["grain","Grano",0,60],["vignette","Viñeta",0,100]]
};

export default function Home() {
  const canvasRef = useRef(null);
  const retouchRef = useRef(null);
  const imageRef = useRef(null);
  const [file,setFile] = useState(null);
  const [originalUrl,setOriginalUrl] = useState(null);
  const [image,setImage] = useState(null);
  const [tab,setTab] = useState("Luz");
  const [values,setValues] = useState(initial);
  const [filter,setFilter] = useState("normal");
  const [rotation,setRotation] = useState(0);
  const [flip,setFlip] = useState(false);
  const [ratio,setRatio] = useState("original");
  const [caption,setCaption] = useState("");
  const [frame,setFrame] = useState("none");
  const [before,setBefore] = useState(false);
  const [chooseSource,setChooseSource] = useState(false);
  const [source,setSource] = useState(null);
  const [strokeStart,setStrokeStart] = useState(null);
  const [error,setError] = useState("");
  const [restoring,setRestoring] = useState(false);

  function loadFile(f) {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setError(""); setSource(null); setChooseSource(false);
    const url = URL.createObjectURL(f);
    setOriginalUrl(url);
    const img = new Image();
    img.onload = () => { imageRef.current = img; setImage(img); };
    img.onerror = () => setError("No se pudo abrir esta fotografía.");
    img.src = url;
  }
  function change(key,value){ setValues(v=>({...v,[key]:Number(value)})); }

  useEffect(() => {
    const canvas=canvasRef.current, img=imageRef.current;
    if(!canvas || !img) return;
    const max=1800, scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
    let sw=img.naturalWidth, sh=img.naturalHeight, sx=0, sy=0;
    if(ratio!=="original"){
      const [rw,rh]=ratio.split(":").map(Number), target=rw/rh, current=sw/sh;
      if(current>target){ const nw=sh*target; sx=(sw-nw)/2; sw=nw; }
      else { const nh=sw/target; sy=(sh-nh)/2; sh=nh; }
    }
    const w=Math.max(1,Math.round(sw*scale)), h=Math.max(1,Math.round(sh*scale));
    const rot=((rotation%360)+360)%360, swap=rot===90||rot===270;
    canvas.width=swap?h:w; canvas.height=swap?w:h;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    ctx.save(); ctx.translate(canvas.width/2,canvas.height/2); ctx.rotate(rot*Math.PI/180); ctx.scale(flip?-1:1,1);
    let sepia=0,gray=0,bright=values.brightness,contrast=values.contrast,sat=values.saturation;
    if(filter==="bw") gray=1;
    if(filter==="vintage"){sepia=.42;sat*=.78;contrast*=.94;}
    if(filter==="warm"){sepia=.18;bright+=4;}
    if(filter==="cool"){sat*=.9;}
    if(filter==="drama"){contrast*=1.35;sat*=1.12;}
    if(filter==="fade"){contrast*=.78;bright+=8;sat*=.78;}
    if(filter==="sepia"){sepia=.8;sat*=.7;}
    ctx.filter=`brightness(${bright}%) contrast(${contrast}%) saturate(${sat}%) grayscale(${gray}) sepia(${sepia})`;
    ctx.drawImage(img,sx,sy,sw,sh,-w/2,-h/2,w,h);
    ctx.restore(); ctx.filter="none";
    const data=ctx.getImageData(0,0,canvas.width,canvas.height), d=data.data;
    const warm=values.warmth/100, tint=values.tint/100, shad=values.shadows/100, high=values.highlights/100;
    for(let i=0;i<d.length;i+=4){
      const lum=(d[i]+d[i+1]+d[i+2])/765;
      const shadow=(1-lum)*(1-lum)*shad*65, highlight=lum*lum*high*65;
      d[i]=Math.max(0,Math.min(255,d[i]+warm*34+tint*8+shadow+highlight));
      d[i+1]=Math.max(0,Math.min(255,d[i+1]+tint*22+shadow+highlight));
      d[i+2]=Math.max(0,Math.min(255,d[i+2]-warm*34-tint*8+shadow+highlight));
    }
    ctx.putImageData(data,0,0);
    if(values.vignette>0){
      const g=ctx.createRadialGradient(canvas.width/2,canvas.height/2,Math.min(canvas.width,canvas.height)*.18,canvas.width/2,canvas.height/2,Math.max(canvas.width,canvas.height)*.72);
      g.addColorStop(0,"rgba(0,0,0,0)");g.addColorStop(1,`rgba(0,0,0,${values.vignette/125})`);
      ctx.fillStyle=g;ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    if(values.grain>0){
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height), p=pixels.data, amount=values.grain;
      for(let i=0;i<p.length;i+=4){const n=(Math.random()-.5)*amount;p[i]+=n;p[i+1]+=n;p[i+2]+=n;}
      ctx.putImageData(pixels,0,0);
    }
    if(values.sharpness>0){
      ctx.save();ctx.globalAlpha=values.sharpness/500;ctx.filter="contrast(180%)";ctx.drawImage(canvas,0,0);ctx.restore();ctx.filter="none";
    }
    if(caption.trim()){
      ctx.save();ctx.font=`bold ${Math.max(20,canvas.width*.035)}px system-ui`;ctx.textAlign="center";ctx.lineWidth=3;ctx.strokeStyle="rgba(0,0,0,.7)";ctx.fillStyle="#fff";
      ctx.strokeText(caption,canvas.width/2,canvas.height*.92,canvas.width*.9);ctx.fillText(caption,canvas.width/2,canvas.height*.92,canvas.width*.9);ctx.restore();
    }
    if(frame!=="none"){
      ctx.save();ctx.strokeStyle=frame==="white"?"#fff":frame==="black"?"#111":"#c7a56a";ctx.lineWidth=Math.max(8,canvas.width*.025);ctx.strokeRect(0,0,canvas.width,canvas.height);ctx.restore();
    }
    const overlay=retouchRef.current;
    if(overlay && (overlay.width!==canvas.width || overlay.height!==canvas.height)){overlay.width=canvas.width;overlay.height=canvas.height;}
  },[image,values,filter,rotation,flip,ratio,caption,frame]);

  function coords(e){
    const r=canvasRef.current.getBoundingClientRect();
    return {x:(e.clientX-r.left)/r.width*canvasRef.current.width,y:(e.clientY-r.top)/r.height*canvasRef.current.height};
  }
  function pointerDown(e){
    if(tab!=="Retoque" || !image) return;
    const p=coords(e);
    if(chooseSource){setSource(p);setChooseSource(false);return;}
    if(!source){setError("Primero pulsa «Elegir origen» y toca una zona limpia de la foto.");return;}
    setStrokeStart(p); e.currentTarget.setPointerCapture(e.pointerId); stamp(p,p);
  }
  function pointerMove(e){
    if(!strokeStart || !source) return;
    const p=coords(e); stamp(p,{x:source.x+(p.x-strokeStart.x),y:source.y+(p.y-strokeStart.y)});
  }
  function stamp(dest,src){
    const base=canvasRef.current, over=retouchRef.current, c=over?.getContext("2d");
    if(!c||!base)return;
    const radius=Math.max(10,Math.min(base.width,base.height)*.018);
    c.save();c.beginPath();c.arc(dest.x,dest.y,radius,0,Math.PI*2);c.clip();
    c.drawImage(base,src.x-radius,src.y-radius,radius*2,radius*2,dest.x-radius,dest.y-radius,radius*2,radius*2);c.restore();
  }
  function reset(){setValues(initial);setFilter("normal");setRotation(0);setFlip(false);setRatio("original");setCaption("");setFrame("none");setSource(null);if(retouchRef.current)retouchRef.current.getContext("2d").clearRect(0,0,retouchRef.current.width,retouchRef.current.height);}
  function download(){
    const base=canvasRef.current, out=document.createElement("canvas"), over=retouchRef.current;
    out.width=base.width;out.height=base.height;const c=out.getContext("2d");c.drawImage(base,0,0);if(over)c.drawImage(over,0,0);
    out.toBlob(blob=>{if(!blob)return;const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="foto-editada.png";a.click();URL.revokeObjectURL(a.href);},"image/png");
  }
  async function restore(){
    setRestoring(true);setError("La restauración automática con IA no está conectada todavía. Esta versión incluye edición manual local; no se enviará tu foto a un servicio de pago.");setRestoring(false);
  }

  const panel={background:"#171a21",border:"1px solid #303744",borderRadius:14,padding:14};
  const btn=(active=false)=>({background:active?"#d9f99d":"#262d38",color:active?"#17210d":"#f3f4f6",border:"1px solid #3b4655",borderRadius:10,padding:"10px 13px",fontWeight:650,cursor:"pointer"});
  return <main style={{minHeight:"100vh",background:"#0b0e13",color:"#f4f6f8",fontFamily:"system-ui",padding:"18px 14px 40px",maxWidth:1100,margin:"auto"}}>
    <header style={{textAlign:"center",marginBottom:18}}><div style={{fontSize:12,letterSpacing:3,color:"#b8d98b",fontWeight:800}}>RESTAURADOR DE FOTOS</div><h1 style={{fontSize:"clamp(24px,5vw,36px)",margin:"6px 0"}}>Editor fotográfico</h1><p style={{color:"#aab3c0",margin:0}}>Herramientas gratuitas de edición · Procesamiento en tu dispositivo</p></header>
    <section style={{...panel,display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center",alignItems:"center",marginBottom:14}}>
      <label style={btn()}>📷 Abrir fotografía<input type="file" accept="image/*" hidden onChange={e=>loadFile(e.target.files?.[0])}/></label>
      <button style={btn()} onClick={reset} disabled={!image}>Restablecer</button>
      <button style={btn()} onClick={()=>setBefore(v=>!v)} disabled={!image}>{before?"Ver edición":"Ver original"}</button>
      <button style={{...btn(true),opacity:image?1:.45}} onClick={download} disabled={!image}>⬇ Guardar PNG</button>
    </section>
    <section style={{...panel,marginBottom:14,minHeight:260}}>
      {image?<div style={{position:"relative",maxWidth:"100%",margin:"auto",width:"fit-content"}}>
        <canvas ref={canvasRef} style={{display:before?"none":"block",maxWidth:"100%",maxHeight:"62vh",width:"auto",height:"auto",objectFit:"contain",touchAction:"none"}}/>
        <canvas ref={retouchRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>setStrokeStart(null)} onPointerCancel={()=>setStrokeStart(null)} style={{display:before||tab!=="Retoque"?"none":"block",position:"absolute",inset:0,width:"100%",height:"100%",touchAction:"none",cursor:"crosshair"}}/>
        {before&&<img src={originalUrl} alt="Fotografía original" style={{display:"block",maxWidth:"100%",maxHeight:"62vh",objectFit:"contain"}}/>}
      </div>:<div style={{minHeight:260,display:"grid",placeItems:"center",color:"#9aa4b2",textAlign:"center"}}><div><div style={{fontSize:42}}>🖼️</div><b>Abre una fotografía para comenzar</b><p style={{fontSize:13}}>JPG, PNG o WebP. La edición manual se realiza localmente.</p></div></div>}
    </section>
    {image&&<>
      <nav style={{display:"flex",gap:7,overflowX:"auto",paddingBottom:10,marginBottom:8}}>
        {tabs.map(([name])=><button key={name} style={{...btn(tab===name),whiteSpace:"nowrap"}} onClick={()=>setTab(name)}>{name}</button>)}
      </nav>
      <section style={panel}>
        {ranges[tab]?.map(([key,label,min,max])=><div key={key} style={{marginBottom:17}}>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:14}}><label htmlFor={key}>{label}</label><b>{values[key]}</b></div>
          <input id={key} type="range" min={min} max={max} value={values[key]} onChange={e=>change(key,e.target.value)} style={{width:"100%",accentColor:"#c6ee8d"}}/>
        </div>)}
        {tab==="Filtros"&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(115px,1fr))",gap:9}}>{filters.map(([label,id])=><button key={id} style={btn(filter===id)} onClick={()=>setFilter(id)}>{label}</button>)}</div>}
        {tab==="Recortar"&&<div style={{display:"flex",gap:9,flexWrap:"wrap"}}>
          <label style={{width:"100%",color:"#cbd5e1"}}>Proporción de recorte</label>
          {["original","1:1","4:5","5:4","16:9","9:16"].map(v=><button key={v} style={btn(ratio===v)} onClick={()=>setRatio(v)}>{v==="original"?"Original":v}</button>)}
          <button style={btn()} onClick={()=>setRotation(v=>(v+90)%360)}>↻ Girar 90°</button><button style={btn()} onClick={()=>setFlip(v=>!v)}>⇋ Voltear horizontal</button>
        </div>}
        {tab==="Retoque"&&<div style={{display:"grid",gap:12}}>
          <p style={{margin:0,color:"#cbd5e1"}}>Corrector por clonación: selecciona una zona limpia y pinta sobre una mancha o rayón. Funciona mejor con daños pequeños y fondos uniformes.</p>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button style={btn(chooseSource)} onClick={()=>{setChooseSource(true);setSource(null);}}>1. Elegir origen</button><button style={btn()} onClick={()=>setSource(null)}>Cambiar origen</button><button style={btn()} onClick={()=>{const c=retouchRef.current;c?.getContext("2d").clearRect(0,0,c.width,c.height);}}>Borrar retoques</button></div>
          <p style={{fontSize:13,color:chooseSource?"#d9f99d":"#9aa4b2",margin:0}}>{chooseSource?"Toca ahora una parte limpia de la fotografía.":"Después pinta con el dedo sobre la zona que quieres reparar."}</p>
        </div>}
        {tab==="Texto"&&<div><label htmlFor="caption">Texto o firma sobre la fotografía</label><input id="caption" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Escribe aquí..." style={{display:"block",width:"100%",padding:12,marginTop:8,borderRadius:9,background:"#0b0e13",border:"1px solid #455064",color:"white"}}/></div>}
        {tab==="Marco"&&<div style={{display:"flex",gap:9,flexWrap:"wrap"}}>{[["none","Sin marco"],["white","Blanco"],["black","Negro"],["gold","Dorado"]].map(([id,label])=><button key={id} style={btn(frame===id)} onClick={()=>setFrame(id)}>{label}</button>)}</div>}
        <div style={{borderTop:"1px solid #303744",marginTop:14,paddingTop:12,color:"#93a0b0",fontSize:12}}>Los cambios se aplican a la vista previa. Puedes volver a ajustar cualquier herramienta antes de guardar.</div>
      </section>
      <button onClick={restore} disabled={restoring} style={{...btn(),width:"100%",marginTop:14,background:"#263b2d",borderColor:"#4a7654"}}>✨ Restauración automática con IA (próxima integración)</button>
    </>}
    {error&&<p role="status" style={{color:"#fca5a5",background:"#351d22",padding:12,borderRadius:10,marginTop:12}}>{error}</p>}
    <footer style={{textAlign:"center",color:"#778292",fontSize:12,marginTop:22}}>Edición manual gratuita · Sin créditos · Sin marcas de agua · Tus fotos no se suben a un servidor para editarse</footer>
  </main>;
}
