"use client";
import { useEffect, useRef, useState } from "react";
import Designer from "./Designer";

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
  const [mode,setMode] = useState("photo");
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
  const [undoStack,setUndoStack] = useState([]);
  const [redoStack,setRedoStack] = useState([]);
  const historySnapshotRef = useRef(null);
  const historyTimerRef = useRef(null);
  const skipHistoryRef = useRef(false);

  function loadFile(f) {
    if (!f || !f.type.startsWith("image/")) return;
    setFile(f); setError(""); setSource(null); setChooseSource(false);
    setUndoStack([]); setRedoStack([]); historySnapshotRef.current=null;
    const url = URL.createObjectURL(f);
    setOriginalUrl(url);
    const img = new Image();
    img.onload = () => { imageRef.current = img; setImage(img); };
    img.onerror = () => setError("No se pudo abrir esta fotografía.");
    img.src = url;
  }
  function change(key,value){ setValues(v=>({...v,[key]:Number(value)})); }

  const editSnapshot = { values, filter, rotation, flip, ratio, caption, frame };
  useEffect(() => {
    const next = { values, filter, rotation, flip, ratio, caption, frame };
    if (!historySnapshotRef.current) { historySnapshotRef.current = next; return; }
    if (skipHistoryRef.current) { skipHistoryRef.current = false; historySnapshotRef.current = next; return; }
    const previous = historySnapshotRef.current;
    if (JSON.stringify(previous) === JSON.stringify(next)) return;
    clearTimeout(historyTimerRef.current);
    historyTimerRef.current = setTimeout(() => {
      setUndoStack(stack => [...stack, previous].slice(-40));
      setRedoStack([]);
      historySnapshotRef.current = next;
    }, 300);
    return () => clearTimeout(historyTimerRef.current);
  }, [image, values, filter, rotation, flip, ratio, caption, frame]);

  function applySnapshot(snapshot) {
    skipHistoryRef.current = true;
    setValues(snapshot.values); setFilter(snapshot.filter); setRotation(snapshot.rotation);
    setFlip(snapshot.flip); setRatio(snapshot.ratio); setCaption(snapshot.caption); setFrame(snapshot.frame);
    historySnapshotRef.current = snapshot;
  }
  function undo() {
    if (!undoStack.length) return;
    clearTimeout(historyTimerRef.current);
    const previous = undoStack[undoStack.length - 1];
    setRedoStack(stack => [...stack, editSnapshot].slice(-40));
    setUndoStack(stack => stack.slice(0, -1));
    applySnapshot(previous);
  }
  function redo() {
    if (!redoStack.length) return;
    clearTimeout(historyTimerRef.current);
    const next = redoStack[redoStack.length - 1];
    setUndoStack(stack => [...stack, editSnapshot].slice(-40));
    setRedoStack(stack => stack.slice(0, -1));
    applySnapshot(next);
  }

  useEffect(() => {
    const canvas=canvasRef.current, img=imageRef.current;
    if(!canvas || !img) return;
    const renderFrame = requestAnimationFrame(() => {
    const max=1100, scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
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
    const warm=values.warmth/100, tint=values.tint/100, shad=values.shadows/100, high=values.highlights/100;
    if(warm || tint || shad || high){
    const data=ctx.getImageData(0,0,canvas.width,canvas.height), d=data.data;
    for(let i=0;i<d.length;i+=4){
      const lum=(d[i]+d[i+1]+d[i+2])/765;
      const shadow=(1-lum)*(1-lum)*shad*65, highlight=lum*lum*high*65;
      d[i]=Math.max(0,Math.min(255,d[i]+warm*34+tint*8+shadow+highlight));
      d[i+1]=Math.max(0,Math.min(255,d[i+1]+tint*22+shadow+highlight));
      d[i+2]=Math.max(0,Math.min(255,d[i+2]-warm*34-tint*8+shadow+highlight));
    }
    ctx.putImageData(data,0,0);
    }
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
    });
    return () => cancelAnimationFrame(renderFrame);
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

  const panel={background:"#171a21",border:"1px solid #303744",borderRadius:18,padding:16};
  const btn=(active=false)=>({background:active?"#d9f99d":"#252c37",color:active?"#17210d":"#f4f6f8",border:active?"1px solid #d9f99d":"1px solid #3b4655",borderRadius:12,padding:"12px 15px",fontWeight:700,cursor:"pointer",fontSize:14,minHeight:46});
  const tabDetails = {
    Luz:["☀️","Iluminación"],Color:["🎨","Tonos y color"],Detalles:["✨","Nitidez y textura"],Filtros:["🌈","Estilos listos"],Recortar:["📐","Tamaño y giro"],Retoque:["🖌️","Reparar detalles"],Texto:["✍️","Texto y firma"],Marco:["🖼️","Bordes"]
  };
  return <main style={{minHeight:"100vh",background:"#0b0e13",color:"#f4f6f8",fontFamily:"system-ui",padding:"clamp(12px,3vw,26px) 12px 40px",maxWidth:1120,margin:"auto"}}>
    <header style={{textAlign:"center",marginBottom:20,padding:"8px 4px"}}>
      <div style={{fontSize:12,letterSpacing:3,color:"#c6ee8d",fontWeight:850}}>RESTAURADOR DE FOTOS</div>
      <h1 style={{fontSize:"clamp(25px,5vw,38px)",lineHeight:1.15,margin:"8px 0"}}>{image?"Tu espacio de edición":"Recupera tus recuerdos"}</h1>
      <p style={{color:"#aab3c0",margin:"0 auto",maxWidth:560,lineHeight:1.55,fontSize:14}}>{image?"Ajusta tu fotografía a tu gusto. Los cambios se aplican en la vista previa.":"Mejora, transforma y prepara tus fotografías con herramientas fáciles de usar."}</p>
    </header>

    <nav style={{display:"flex",justifyContent:"center",gap:10,marginBottom:18}}><button style={btn(mode==="photo")} onClick={()=>setMode("photo")}>📷 Editar fotos</button><button style={btn(mode==="design")} onClick={()=>setMode("design")}>🎨 Diseñar</button></nav>
    <div style={{display:mode==="design"?"block":"none"}}><Designer/></div>
    <div style={{display:mode==="photo"?"block":"none"}}>{!image ? <section style={{...panel,maxWidth:720,margin:"0 auto",padding:"clamp(18px,5vw,34px)",textAlign:"center"}}>
      <div style={{fontSize:"clamp(48px,12vw,76px)",marginBottom:8}}>📷</div>
      <h2 style={{fontSize:22,margin:"4px 0 8px"}}>Comienza con una fotografía</h2>
      <p style={{color:"#aab3c0",fontSize:14,lineHeight:1.6,maxWidth:440,margin:"0 auto 20px"}}>Elige una imagen de tu celular o computadora. Después podrás corregir la luz, mejorar los colores, recortar, retocar y añadir detalles.</p>
      <label style={{...btn(true),display:"inline-flex",alignItems:"center",justifyContent:"center",gap:9,padding:"14px 24px",fontSize:16,cursor:"pointer"}}>
        <span>＋</span> Abrir una fotografía
        <input type="file" accept="image/*" hidden onChange={e=>loadFile(e.target.files?.[0])}/>
      </label>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:10,marginTop:26,textAlign:"left"}}>
        {[["✨","Mejorar","Ajusta luz y color"],["🖌️","Retocar","Corrige pequeños daños"],["🖼️","Personalizar","Añade texto y marcos"]].map(([emoji,title,desc])=><div key={title} style={{background:"#202631",borderRadius:13,padding:13}}><div style={{fontSize:23}}>{emoji}</div><b style={{display:"block",marginTop:5}}>{title}</b><span style={{fontSize:12,color:"#aab3c0"}}>{desc}</span></div>)}
      </div>
      <p style={{fontSize:12,color:"#8793a3",margin:"22px 0 0"}}>Gratis · Sin créditos · Sin marcas de agua · La edición se realiza en tu dispositivo</p>
    </section> : <>
      <section style={{...panel,marginBottom:12,padding:12}}>
        <div style={{display:"flex",gap:9,flexWrap:"wrap",alignItems:"center",justifyContent:"space-between"}}>
          <label style={{...btn(true),display:"inline-flex",alignItems:"center",gap:8,cursor:"pointer"}}>📷 Cambiar foto<input type="file" accept="image/*" hidden onChange={e=>loadFile(e.target.files?.[0])}/></label>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
            <button style={{...btn(),opacity:undoStack.length?1:.45}} onClick={undo} disabled={!undoStack.length} title="Deshacer último ajuste">↶ Deshacer</button>
            <button style={{...btn(),opacity:redoStack.length?1:.45}} onClick={redo} disabled={!redoStack.length} title="Rehacer ajuste">↷ Rehacer</button>
            <button style={btn()} onClick={()=>setBefore(v=>!v)}>{before?"Ver edición":"Ver original"}</button>
            <button style={btn()} onClick={reset}>↺ Restablecer</button>
            <button style={btn(true)} onClick={download}>⬇ Guardar foto</button>
          </div>
        </div>
      </section>
      <div className="editor-layout">
      <section className="preview-sticky" style={{...panel,marginBottom:12,minHeight:180,padding:10}}>
        <div style={{textAlign:"center",fontSize:12,color:"#9aa4b2",padding:"3px 0 10px"}}>{before?"Fotografía original":"Vista previa de tu edición"} · La foto permanece visible</div>
        <div style={{position:"relative",maxWidth:"100%",margin:"auto",width:"fit-content"}}>
          <canvas ref={canvasRef} style={{display:before?"none":"block",maxWidth:"100%",maxHeight:"38vh",width:"auto",height:"auto",objectFit:"contain",touchAction:"none"}}/>
          <canvas ref={retouchRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>setStrokeStart(null)} onPointerCancel={()=>setStrokeStart(null)} style={{display:before||tab!=="Retoque"?"none":"block",position:"absolute",inset:0,width:"100%",height:"100%",touchAction:"none",cursor:"crosshair"}}/>
          {before&&<img src={originalUrl} alt="Fotografía original" style={{display:"block",maxWidth:"100%",maxHeight:"38vh",objectFit:"contain"}}/>}
        </div>
      </section>
      <div className="editor-tools">
      <section style={{...panel,marginBottom:12}}>
        <div style={{fontWeight:800,fontSize:16,marginBottom:4}}>¿Qué quieres hacer?</div>
        <p style={{fontSize:12,color:"#9aa4b2",margin:"0 0 12px"}}>Elige una categoría para ver sus herramientas.</p>
        <nav aria-label="Categorías de edición" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(125px,1fr))",gap:8}}>
          {tabs.map(([name])=><button key={name} style={{...btn(tab===name),display:"flex",alignItems:"center",justifyContent:"flex-start",gap:9,textAlign:"left",padding:"10px 11px"}} onClick={()=>setTab(name)}><span style={{fontSize:20}}>{tabDetails[name][0]}</span><span><span style={{display:"block"}}>{name}</span><span style={{display:"block",fontSize:10,fontWeight:500,opacity:.75}}>{tabDetails[name][1]}</span></span></button>)}
        </nav>
      </section>
      <section style={panel}>
        <div style={{display:"flex",alignItems:"center",gap:9,marginBottom:16}}>
          <span style={{fontSize:23}}>{tabDetails[tab][0]}</span>
          <div><h2 style={{fontSize:18,margin:0}}>{tab}</h2><div style={{fontSize:12,color:"#9aa4b2"}}>{tabDetails[tab][1]}</div></div>
        </div>
        {ranges[tab]?.map(([key,label,min,max])=><div key={key} style={{marginBottom:19}}>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:14,marginBottom:5}}><label htmlFor={key}>{label}</label><b>{values[key]}</b></div>
          <input id={key} type="range" min={min} max={max} value={values[key]} onChange={e=>change(key,e.target.value)} style={{width:"100%",accentColor:"#c6ee8d",minHeight:28}}/>
        </div>)}
        {tab==="Filtros"&&<div><p style={{fontSize:13,color:"#aab3c0"}}>Toca una miniatura para probar el estilo en tu fotografía.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(105px,1fr))",gap:9}}>{filters.map(([label,id])=><button key={id} aria-pressed={filter===id} style={{...btn(filter===id),padding:6,overflow:"hidden"}} onClick={()=>setFilter(id)}><img src={originalUrl} alt="" style={{width:"100%",height:76,objectFit:"cover",borderRadius:7,display:"block",marginBottom:5,filter:({normal:"none",bw:"grayscale(1)",vintage:"sepia(.42) saturate(.78) contrast(.94)",warm:"sepia(.18) brightness(1.04)",cool:"saturate(.9)",drama:"contrast(1.35) saturate(1.12)",fade:"contrast(.78) brightness(1.08) saturate(.78)",sepia:"sepia(.8) saturate(.7)"})[id]}}/>{label}</button>)}</div></div>}
        {tab==="Recortar"&&<div style={{display:"flex",gap:9,flexWrap:"wrap"}}>
          <label style={{width:"100%",color:"#cbd5e1"}}>Proporción de recorte</label>
          {["original","1:1","4:5","5:4","16:9","9:16"].map(v=><button key={v} style={btn(ratio===v)} onClick={()=>setRatio(v)}>{v==="original"?"Original":v}</button>)}
          <button style={btn()} onClick={()=>setRotation(v=>(v+90)%360)}>↻ Girar 90°</button><button style={btn()} onClick={()=>setFlip(v=>!v)}>⇋ Voltear horizontal</button>
        </div>}
        {tab==="Retoque"&&<div style={{display:"grid",gap:12}}>
          <p style={{margin:0,color:"#cbd5e1",lineHeight:1.55}}>Selecciona una zona limpia y después pinta sobre una mancha o rayón. Funciona mejor con daños pequeños y fondos uniformes.</p>
          <div style={{display:"flex",gap:8,flexWrap:"wrap"}}><button style={btn(chooseSource)} onClick={()=>{setChooseSource(true);setSource(null);}}>1. Elegir zona limpia</button><button style={btn()} onClick={()=>setSource(null)}>Cambiar zona</button><button style={btn()} onClick={()=>{const c=retouchRef.current;c?.getContext("2d").clearRect(0,0,c.width,c.height);}}>Borrar retoques</button></div>
          <p style={{fontSize:13,color:chooseSource?"#d9f99d":"#9aa4b2",margin:0}}>{chooseSource?"Toca ahora una parte limpia de la fotografía.":"Después pinta con el dedo sobre la zona que quieres reparar."}</p>
        </div>}
        {tab==="Texto"&&<div><label htmlFor="caption">Texto o firma sobre la fotografía</label><input id="caption" value={caption} onChange={e=>setCaption(e.target.value)} placeholder="Escribe aquí..." style={{display:"block",width:"100%",boxSizing:"border-box",padding:13,marginTop:8,borderRadius:10,background:"#0b0e13",border:"1px solid #455064",color:"white",fontSize:16}}/></div>}
        {tab==="Marco"&&<div style={{display:"flex",gap:9,flexWrap:"wrap"}}>{[["none","Sin marco"],["white","Blanco"],["black","Negro"],["gold","Dorado"]].map(([id,label])=><button key={id} style={btn(frame===id)} onClick={()=>setFrame(id)}>{label}</button>)}</div>}
        <div style={{borderTop:"1px solid #303744",marginTop:17,paddingTop:12,color:"#93a0b0",fontSize:12,lineHeight:1.5}}>Puedes cambiar de categoría y seguir ajustando tu foto. Guarda el resultado cuando estés satisfecho.</div>
      </section>
      <button onClick={restore} disabled={restoring} style={{...btn(),width:"100%",marginTop:12,background:"#263b2d",borderColor:"#4a7654"}}>✨ Restauración automática con IA · Próximamente</button>
      </div>
      </div>
    </>}</div>
    <style jsx>{`
      .editor-layout { display:grid; grid-template-columns:minmax(0,1.05fr) minmax(320px,.95fr); gap:12px; align-items:start; }
      .preview-sticky { position:sticky; top:12px; z-index:5; }
      .editor-tools { min-width:0; }
      @media (max-width:700px) {
        .editor-layout { display:flex; flex-direction:column; gap:0; }
        .preview-sticky { position:sticky; top:6px; width:100%; box-sizing:border-box; z-index:10; }
        .preview-sticky canvas, .preview-sticky img { max-height:38vh !important; }
        .editor-tools { width:100%; }
      }
    `}</style>
    {error&&<p role="status" style={{color:"#fecaca",background:"#351d22",padding:13,borderRadius:11,marginTop:12,lineHeight:1.5}}>{error}</p>}
    <footer style={{textAlign:"center",color:"#778292",fontSize:12,lineHeight:1.6,marginTop:22}}>Edición manual gratuita · Sin créditos · Sin marcas de agua<br/>Tus fotografías se editan en tu dispositivo.</footer>
  </main>;
}
